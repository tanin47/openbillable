import type { AwayAction, AwayPrompt, Project, ProjectInput, RunningEntry, Task, TaskPatch } from '../shared/types'
import { api } from './api'
import { startOfWeek } from './format'

export type View = { kind: 'inbox' } | { kind: 'all' } | { kind: 'project'; projectId: string }

export const sameView = (a: View | null, b: View | null): boolean =>
  !!a && !!b && a.kind === b.kind && (a.kind !== 'project' || (b.kind === 'project' && a.projectId === b.projectId))

const TABS_KEY = 'tabs'

function loadTabs(): { tabs: View[]; active: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(TABS_KEY) ?? '')
    if (Array.isArray(saved.tabs) && Number.isInteger(saved.active)) return saved
  } catch {}
  return { tabs: [{ kind: 'inbox' }], active: 0 }
}

export const PROJECT_COLORS = ['#b387fa', '#5fb3f5', '#fd6f9c', '#3ec28f', '#f5c25f', '#f87272', '#7dd3c0', '#9fb9d0']

class AppState {
  projects = $state<Project[]>([])
  tasks = $state<Task[]>([])
  running = $state<RunningEntry | null>(null)
  completedWeekMs = $state(0)
  weekStart = $state(startOfWeek())
  tabs = $state<View[]>(loadTabs().tabs)
  activeTab = $state(loadTabs().active)
  selectedTaskId = $state<string | null>(null)
  now = $state(Date.now())
  version = $state(0)
  error = $state<string | null>(null)
  projectDialog = $state<{ project: Project | null } | null>(null)
  away = $state<AwayPrompt | null>(null)

  constructor() {
    window.openbillable.onAway((prompt) => (this.away = prompt))
    void api.getAway().then((prompt) => (this.away = prompt))
    setInterval(() => {
      this.now = Date.now()
      if (startOfWeek(this.now) !== this.weekStart) void this.refresh()
    }, 1000)
  }

  get view(): View | null {
    return this.tabs[this.activeTab] ?? null
  }

  get selectedTask(): Task | null {
    return this.tasks.find((t) => t.id === this.selectedTaskId) ?? null
  }

  get runningTask(): Task | null {
    return this.tasks.find((t) => t.id === this.running?.taskId) ?? null
  }

  get viewProject(): Project | null {
    const view = this.view
    return view?.kind === 'project' ? this.project(view.projectId) : null
  }

  get viewTasks(): Task[] {
    const view = this.view
    if (!view) return []
    if (view.kind === 'inbox') return this.tasks.filter((t) => !t.projectId)
    if (view.kind === 'project') return this.tasks.filter((t) => t.projectId === view.projectId)
    return this.tasks
  }

  isRunningIn(view: View): boolean {
    const task = this.runningTask
    if (!task) return false
    if (view.kind === 'project') return task.projectId === view.projectId
    if (view.kind === 'inbox') return !task.projectId
    return false
  }

  get inboxCount(): number {
    return this.tasks.filter((t) => !t.projectId && !t.doneAt).length
  }

  get runningMs(): number {
    return this.running ? Math.max(0, this.now - this.running.startedAt) : 0
  }

  get weekMs(): number {
    return this.completedWeekMs + this.runningWeekMs(null)
  }

  project(id: string | null): Project | null {
    return this.projects.find((p) => p.id === id) ?? null
  }

  taskMs(task: Task): number {
    return task.trackedMs + (this.running?.taskId === task.id ? this.runningMs : 0)
  }

  projectWeekMs(project: Project): number {
    return project.weekMs + this.runningWeekMs(project.id)
  }

  viewWeekMs(): number {
    const project = this.viewProject
    if (project) return this.projectWeekMs(project)
    return this.weekMs
  }

  private runningWeekMs(projectId: string | null): number {
    if (!this.running || this.running.startedAt < this.weekStart) return 0
    if (projectId !== null && this.runningTask?.projectId !== projectId) return 0
    return this.runningMs
  }

  async refresh() {
    this.weekStart = startOfWeek()
    const data = await api.getData(this.weekStart)
    this.projects = data.projects
    this.tasks = data.tasks
    this.running = data.running
    this.completedWeekMs = data.weekMs
    const tabs = this.tabs.filter((t) => t.kind !== 'project' || this.project(t.projectId))
    if (tabs.length !== this.tabs.length) {
      const active = this.view
      const index = tabs.findIndex((t) => sameView(t, active))
      this.setTabs(tabs, index >= 0 ? index : Math.min(this.activeTab, tabs.length - 1))
    }
    if (this.selectedTaskId && !this.selectedTask) this.selectedTaskId = null
    this.version++
  }

  private async mutate<T>(fn: () => Promise<T>): Promise<T | undefined> {
    try {
      const result = await fn()
      this.error = null
      return result
    } catch (e) {
      this.error = e instanceof Error ? e.message.replace(/^Error invoking remote method '\w+': (Error: )?/, '') : String(e)
      return undefined
    } finally {
      await this.refresh()
    }
  }

  show(view: View) {
    const index = this.tabs.findIndex((t) => sameView(t, view))
    if (index >= 0) {
      this.activate(index)
      return
    }
    const at = Math.min(this.activeTab + 1, this.tabs.length)
    this.setTabs([...this.tabs.slice(0, at), view, ...this.tabs.slice(at)], at)
    this.selectedTaskId = null
  }

  activate(index: number) {
    if (index === this.activeTab) return
    this.setTabs(this.tabs, index)
    this.selectedTaskId = null
  }

  closeTab(index: number) {
    const tabs = this.tabs.filter((_, i) => i !== index)
    if (index === this.activeTab) {
      this.selectedTaskId = null
      this.setTabs(tabs, Math.min(index, tabs.length - 1))
    } else {
      this.setTabs(tabs, index < this.activeTab ? this.activeTab - 1 : this.activeTab)
    }
  }

  private setTabs(tabs: View[], active: number) {
    this.tabs = tabs
    this.activeTab = Math.max(0, active)
    try {
      localStorage.setItem(TABS_KEY, JSON.stringify({ tabs, active: this.activeTab }))
    } catch {}
  }

  select(task: Task | null) {
    this.selectedTaskId = task?.id ?? null
  }

  async createProject(input: ProjectInput) {
    const id = await this.mutate(() => api.createProject(input))
    if (id) this.show({ kind: 'project', projectId: id })
  }

  updateProject(id: string, input: ProjectInput) {
    return this.mutate(() => api.updateProject(id, input))
  }

  deleteProject(id: string) {
    return this.mutate(() => api.deleteProject(id))
  }

  createTask(title: string) {
    const projectId = this.view?.kind === 'project' ? this.view.projectId : null
    return this.mutate(() => api.createTask(title, projectId))
  }

  updateTask(id: string, patch: TaskPatch) {
    return this.mutate(() => api.updateTask(id, patch))
  }

  deleteTask(id: string) {
    return this.mutate(() => api.deleteTask(id))
  }

  startTimer(taskId: string) {
    return this.mutate(() => api.startTimer(taskId))
  }

  stopTimer() {
    return this.mutate(() => api.stopTimer())
  }

  addEntry(taskId: string, startedAt: number, endedAt: number) {
    return this.mutate(() => api.addEntry(taskId, startedAt, endedAt))
  }

  updateEntry(id: string, startedAt: number, endedAt: number | null) {
    return this.mutate(() => api.updateEntry(id, startedAt, endedAt))
  }

  async resolveAway(action: AwayAction) {
    this.away = null
    await this.mutate(() => api.resolveAway(action))
  }

  deleteEntry(id: string) {
    return this.mutate(() => api.deleteEntry(id))
  }
}

export const app = new AppState()
