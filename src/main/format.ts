const monthDay = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const full = (d: Date) => `${monthDay(d)}, ${d.getFullYear()}`

export function formatDateSpan(start: number, end: number): string {
  const a = new Date(start)
  const b = new Date(end)
  if (a.getFullYear() !== b.getFullYear()) return `${full(a)} – ${full(b)}`
  if (a.getMonth() !== b.getMonth()) return `${monthDay(a)} – ${monthDay(b)}, ${b.getFullYear()}`
  if (a.getDate() !== b.getDate()) return `${monthDay(a)} – ${b.getDate()}, ${b.getFullYear()}`
  return full(a)
}
