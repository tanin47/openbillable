export interface Project {
  id: string
  name: string
  color: string
  client: string
  hourlyRateCents: number | null
  weekMs: number
}

export interface Task {
  id: string
  projectId: string | null
  title: string
  notes: string
  doneAt: number | null
  startDate: string | null
  dueDate: string | null
  createdAt: number
  trackedMs: number
}

export interface TimeEntry {
  id: string
  taskId: string
  startedAt: number
  endedAt: number | null
}

export interface RunningEntry {
  id: string
  taskId: string
  startedAt: number
}

export interface AppData {
  projects: Project[]
  tasks: Task[]
  running: RunningEntry | null
  weekMs: number
}

export interface ProjectInput {
  name: string
  color: string
  client: string
  hourlyRateCents: number | null
}

export interface TaskPatch {
  title?: string
  notes?: string
  projectId?: string | null
  done?: boolean
  startDate?: string | null
  dueDate?: string | null
}

export type AwayReason = 'idle' | 'asleep' | 'locked'

export interface AwayPrompt {
  entryId: string
  taskTitle: string
  since: number
  until: number
  reason: AwayReason
}

export type AwayAction = 'keep' | 'discard' | 'stop'
