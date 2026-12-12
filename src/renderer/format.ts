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

export function toDateInput(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function dayDiff(value: string, now: number): number {
  const today = new Date(now)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((parseDate(value).getTime() - start.getTime()) / 86400000)
}

function formatPlainDate(value: string, now: number): string {
  const date = parseDate(value)
  const sameYear = date.getFullYear() === new Date(now).getFullYear()
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', ...(!sameYear && { year: 'numeric' }) })
}

export function formatDueDate(value: string, now: number = Date.now()): string {
  const diff = dayDiff(value, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1 && diff < 7) return parseDate(value).toLocaleDateString([], { weekday: 'short' })
  return formatPlainDate(value, now)
}

export function formatDateRange(start: string, due: string, now: number = Date.now()): string {
  const a = parseDate(start)
  const b = parseDate(due)
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) {
    return `${formatPlainDate(start, now)} – ${b.getDate()}`
  }
  return `${formatPlainDate(start, now)} – ${formatPlainDate(due, now)}`
}

export function isOverdue(due: string, now: number = Date.now()): boolean {
  return dayDiff(due, now) < 0
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6 })

export function formatMoney(micros: number): string {
  return money.format(micros / 1e6)
}

export function formatPlainMoney(micros: number): string {
  return (micros / 1e6).toFixed(6).replace(/(\.\d\d\d*?)0+$/, '$1')
}

export function parseMoney(text: string): number {
  const value = text.replace(/[$,\s]/g, '')
  return value === '' ? NaN : Math.round(Number(value) * 1e6)
}

export function lineAmountMicros(quantity: number, unitPriceMicros: number): number {
  return Math.round(quantity * unitPriceMicros)
}

export function formatQuantity(quantity: number): string {
  return String(Math.round(quantity * 1e6) / 1e6)
}

export function formatCalendarDate(value: string): string {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}
