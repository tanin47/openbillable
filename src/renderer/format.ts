const pad = (n: number) => String(n).padStart(2, '0')

export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

export function formatHours(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 3600)}h ${pad(Math.floor((s % 3600) / 60))}m ${pad(s % 60)}s`
}

export function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function formatDay(ms: number, now: number = Date.now()): string {
  const day = new Date(ms)
  const today = new Date(now)
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diff = Math.round((startOf(today) - startOf(day)) / 86400000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff > 1 && diff < 7) return day.toLocaleDateString([], { weekday: 'short' })
  return day.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function formatRate(cents: number): string {
  return `$${(cents / 100).toLocaleString([], { maximumFractionDigits: 2 })}/h`
}

export function toLocalInput(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function fromLocalInput(value: string): number {
  return value ? new Date(value).getTime() : NaN
}

export function startOfWeek(now: number = Date.now()): number {
  const d = new Date(now)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start.getTime()
}
