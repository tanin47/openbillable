import type { RepeatRule } from '../shared/types'

export interface StoredRepeatRule extends RepeatRule {
  day: number
}

const freqs = ['daily', 'weekdays', 'weekly', 'monthly', 'yearly']

const parse = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
const format = (d: Date) => d.toISOString().slice(0, 10)
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

export const addDays = (date: string, days: number) => {
  const d = parse(date)
  d.setUTCDate(d.getUTCDate() + days)
  return format(d)
}

export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000)

export const localDate = (at: number) => {
  const d = new Date(at)
  return format(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())))
}

const addMonths = (date: string, months: number, day: number) => {
  const d = parse(date)
  const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + months
  const year = Math.floor(total / 12)
  const month = total % 12
  return format(new Date(Date.UTC(year, month, Math.min(day, daysInMonth(year, month)))))
}

export function validateRepeat(rule: RepeatRule): RepeatRule {
  if (!freqs.includes(rule.freq)) throw new Error('Unknown repeat frequency')
  if (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 999) {
    throw new Error('Repeat interval must be a whole number from 1 to 999')
  }
  if (rule.from !== 'due' && rule.from !== 'completion') throw new Error('Repeat must be from the due date or completion')
  return { freq: rule.freq, interval: rule.freq === 'weekdays' ? 1 : rule.interval, from: rule.from }
}

export function storeRepeat(rule: RepeatRule, dueDate: string): StoredRepeatRule {
  return { ...validateRepeat(rule), day: parse(dueDate).getUTCDate() }
}

export function nextOccurrence(rule: StoredRepeatRule, base: string): string {
  const day = rule.from === 'due' ? rule.day : parse(base).getUTCDate()
  switch (rule.freq) {
    case 'daily':
      return addDays(base, rule.interval)
    case 'weekly':
      return addDays(base, 7 * rule.interval)
    case 'weekdays': {
      let next = addDays(base, 1)
      while ([0, 6].includes(parse(next).getUTCDay())) next = addDays(next, 1)
      return next
    }
    case 'monthly':
      return addMonths(base, rule.interval, day)
    case 'yearly':
      return addMonths(base, 12 * rule.interval, day)
  }
}

export function parseRepeat(json: string | null): RepeatRule | null {
  if (!json) return null
  const { freq, interval, from } = JSON.parse(json) as StoredRepeatRule
  return { freq, interval, from }
}
