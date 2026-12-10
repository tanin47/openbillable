import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import type { AppData, Project, ProjectInput, RunningEntry, Task, TaskPatch, TimeEntry } from '../shared/types'
import { transaction } from './database'
import { uuidv7 } from './uuid'

export type Api = ReturnType<typeof createApi>

export function createApi(db: DatabaseSync) {
  const all = <T>(sql: string, ...params: SQLInputValue[]): T[] =>
    db.prepare(sql).all(...params).map((row) => ({ ...row }) as T)
  const get = <T>(sql: string, ...params: SQLInputValue[]): T | null => {
    const row = db.prepare(sql).get(...params)
    return row ? ({ ...row } as T) : null
  }
  const run = (sql: string, ...params: SQLInputValue[]) => db.prepare(sql).run(...params)

  const requireText = (value: string, field: string) => {
    const text = value.trim()
    if (!text) throw new Error(`${field} can't be empty`)
    return text
  }

  const requireTask = (id: string) => {
    if (!get('SELECT id FROM tasks WHERE id = ? AND deleted_at IS NULL', id)) throw new Error('Task not found')
  }

  const requireProject = (id: string) => {
    if (!get('SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL', id)) throw new Error('Project not found')
  }

  const stopRunning = (at: number) =>
    run(
      'UPDATE time_entries SET ended_at = MAX(started_at, ?), updated_at = ? WHERE ended_at IS NULL AND deleted_at IS NULL',
      at,
      at,
    )

  const validateProject = (input: ProjectInput) => {
    if (input.hourlyRateCents !== null && (!Number.isInteger(input.hourlyRateCents) || input.hourlyRateCents < 0)) {
      throw new Error('Hourly rate must be a positive amount')
    }
    return { ...input, name: requireText(input.name, 'Project name'), client: input.client.trim() }
  }

  const validateDate = (value: string | null, field: string) => {
    if (value === null) return null
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    const date = match && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]))
    if (!date || date.toISOString().slice(0, 10) !== value) throw new Error(`${field} must be a valid date`)
    return value
  }

  const validateRange = (startedAt: number, endedAt: number) => {
    if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) throw new Error('Invalid time')
    if (endedAt <= startedAt) throw new Error('End must be after start')
  }

  return {
    getData(weekStart: number): AppData {
      const projects = all<Project>(
        `SELECT p.id, p.name, p.color, p.client, p.hourly_rate_cents AS hourlyRateCents,
           COALESCE((
             SELECT SUM(e.ended_at - e.started_at) FROM time_entries e JOIN tasks t ON t.id = e.task_id
             WHERE t.project_id = p.id AND t.deleted_at IS NULL AND e.deleted_at IS NULL
               AND e.ended_at IS NOT NULL AND e.started_at >= ?
           ), 0) AS weekMs
         FROM projects p WHERE p.deleted_at IS NULL ORDER BY p.name COLLATE NOCASE`,
        weekStart,
      )
      const tasks = all<Task>(
        `SELECT t.id, t.project_id AS projectId, t.title, t.notes, t.done_at AS doneAt, t.start_date AS startDate, t.due_date AS dueDate, t.created_at AS createdAt,
           COALESCE((
             SELECT SUM(e.ended_at - e.started_at) FROM time_entries e
             WHERE e.task_id = t.id AND e.deleted_at IS NULL AND e.ended_at IS NOT NULL
           ), 0) AS trackedMs
         FROM tasks t WHERE t.deleted_at IS NULL ORDER BY t.created_at DESC, t.id DESC`,
      )
      const running = get<RunningEntry>(
        'SELECT id, task_id AS taskId, started_at AS startedAt FROM time_entries WHERE ended_at IS NULL AND deleted_at IS NULL',
      )
      const week = get<{ ms: number }>(
        `SELECT COALESCE(SUM(e.ended_at - e.started_at), 0) AS ms FROM time_entries e JOIN tasks t ON t.id = e.task_id
         WHERE t.deleted_at IS NULL AND e.deleted_at IS NULL AND e.ended_at IS NOT NULL AND e.started_at >= ?`,
        weekStart,
      )
      return { projects, tasks, running, weekMs: week?.ms ?? 0 }
    },

    createProject(input: ProjectInput): string {
      const p = validateProject(input)
      const id = uuidv7()
      const now = Date.now()
      run(
        `INSERT INTO projects (id, name, color, client, hourly_rate_cents, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        id, p.name, p.color, p.client, p.hourlyRateCents, now, now,
      )
      return id
    },

    updateProject(id: string, input: ProjectInput): void {
      requireProject(id)
      const p = validateProject(input)
      run(
        'UPDATE projects SET name = ?, color = ?, client = ?, hourly_rate_cents = ?, updated_at = ? WHERE id = ?',
        p.name, p.color, p.client, p.hourlyRateCents, Date.now(), id,
      )
    },

    deleteProject(id: string): void {
      const now = Date.now()
      transaction(db, () => {
        run('UPDATE tasks SET project_id = NULL, updated_at = ? WHERE project_id = ?', now, id)
        run('UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id)
      })
    },

    createTask(title: string, projectId: string | null): string {
      const text = requireText(title, 'Task title')
      if (projectId) requireProject(projectId)
      const id = uuidv7()
      const now = Date.now()
      run(
        'INSERT INTO tasks (id, project_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        id, projectId, text, now, now,
      )
      return id
    },

    updateTask(id: string, patch: TaskPatch): void {
      requireTask(id)
      const now = Date.now()
      const sets: string[] = []
      const params: SQLInputValue[] = []
      if (patch.title !== undefined) {
        sets.push('title = ?')
        params.push(requireText(patch.title, 'Task title'))
      }
      if (patch.notes !== undefined) {
        sets.push('notes = ?')
        params.push(patch.notes)
      }
      if (patch.projectId !== undefined) {
        if (patch.projectId) requireProject(patch.projectId)
        sets.push('project_id = ?')
        params.push(patch.projectId)
      }
      if (patch.done !== undefined) {
        sets.push('done_at = ?')
        params.push(patch.done ? now : null)
      }
      if (patch.startDate !== undefined || patch.dueDate !== undefined) {
        const current = get<{ startDate: string | null; dueDate: string | null }>(
          'SELECT start_date AS startDate, due_date AS dueDate FROM tasks WHERE id = ?',
          id,
        )!
        let startDate = patch.startDate !== undefined ? validateDate(patch.startDate, 'Start date') : current.startDate
        let dueDate = patch.dueDate !== undefined ? validateDate(patch.dueDate, 'Due date') : current.dueDate
        if (startDate !== null && dueDate === null) {
          if (patch.dueDate === null) [startDate, dueDate] = [null, startDate]
          else throw new Error('Set a due date before the start date')
        }
        if (startDate !== null && dueDate !== null && startDate > dueDate) throw new Error("Start date can't be after the due date")
        sets.push('start_date = ?', 'due_date = ?')
        params.push(startDate, dueDate)
      }
      if (sets.length === 0) return
      transaction(db, () => {
        if (patch.done) {
          run(
            'UPDATE time_entries SET ended_at = MAX(started_at, ?), updated_at = ? WHERE task_id = ? AND ended_at IS NULL AND deleted_at IS NULL',
            now, now, id,
          )
        }
        run(`UPDATE tasks SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, ...params, now, id)
      })
    },

    deleteTask(id: string): void {
      const now = Date.now()
      transaction(db, () => {
        run(
          'UPDATE time_entries SET ended_at = COALESCE(ended_at, MAX(started_at, ?)), deleted_at = ?, updated_at = ? WHERE task_id = ? AND deleted_at IS NULL',
          now, now, now, id,
        )
        run('UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id)
      })
    },

    startTimer(taskId: string): string {
      requireTask(taskId)
      const now = Date.now()
      const id = uuidv7(now)
      transaction(db, () => {
        stopRunning(now)
        run(
          'INSERT INTO time_entries (id, task_id, started_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          id, taskId, now, now, now,
        )
      })
      return id
    },

    stopTimer(): void {
      stopRunning(Date.now())
    },

    listEntries(taskId: string): TimeEntry[] {
      return all<TimeEntry>(
        `SELECT id, task_id AS taskId, started_at AS startedAt, ended_at AS endedAt FROM time_entries
         WHERE task_id = ? AND deleted_at IS NULL ORDER BY started_at DESC`,
        taskId,
      )
    },

    addEntry(taskId: string, startedAt: number, endedAt: number): string {
      requireTask(taskId)
      validateRange(startedAt, endedAt)
      const now = Date.now()
      const id = uuidv7(now)
      run(
        'INSERT INTO time_entries (id, task_id, started_at, ended_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        id, taskId, startedAt, endedAt, now, now,
      )
      return id
    },

    updateEntry(id: string, startedAt: number, endedAt: number | null): void {
      const entry = get<{ endedAt: number | null }>(
        'SELECT ended_at AS endedAt FROM time_entries WHERE id = ? AND deleted_at IS NULL',
        id,
      )
      if (!entry) throw new Error('Time entry not found')
      const now = Date.now()
      if (endedAt === null) {
        if (entry.endedAt !== null) throw new Error('Only the running entry can have no end')
        if (!Number.isFinite(startedAt) || startedAt > now) throw new Error("Start can't be in the future")
      } else {
        validateRange(startedAt, endedAt)
      }
      run('UPDATE time_entries SET started_at = ?, ended_at = ?, updated_at = ? WHERE id = ?', startedAt, endedAt, now, id)
    },

    getRunning(): (RunningEntry & { title: string }) | null {
      return get<RunningEntry & { title: string }>(
        `SELECT e.id, e.task_id AS taskId, e.started_at AS startedAt, t.title FROM time_entries e
         JOIN tasks t ON t.id = e.task_id WHERE e.ended_at IS NULL AND e.deleted_at IS NULL`,
      )
    },

    stopEntryAt(id: string, at: number): void {
      const now = Date.now()
      const changed = run(
        `UPDATE time_entries SET ended_at = MIN(MAX(started_at, ?), ?), updated_at = ?
         WHERE id = ? AND ended_at IS NULL AND deleted_at IS NULL`,
        at, now, now, id,
      )
      if (changed.changes === 0) throw new Error('That timer is no longer running')
    },

    splitEntry(id: string, at: number): void {
      const entry = get<{ taskId: string }>(
        'SELECT task_id AS taskId FROM time_entries WHERE id = ? AND ended_at IS NULL AND deleted_at IS NULL',
        id,
      )
      if (!entry) throw new Error('That timer is no longer running')
      const now = Date.now()
      transaction(db, () => {
        run('UPDATE time_entries SET ended_at = MIN(MAX(started_at, ?), ?), updated_at = ? WHERE id = ?', at, now, now, id)
        run(
          'INSERT INTO time_entries (id, task_id, started_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          uuidv7(now), entry.taskId, now, now, now,
        )
      })
    },

    deleteEntry(id: string): void {
      const now = Date.now()
      run(
        'UPDATE time_entries SET ended_at = COALESCE(ended_at, MAX(started_at, ?)), deleted_at = ?, updated_at = ? WHERE id = ?',
        now, now, now, id,
      )
    },
  }
}
