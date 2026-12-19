import type { NotificationPermission } from './types'

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6 })

export function formatMoney(micros: number): string {
  return money.format(micros / 1e6)
}

export function lineAmountMicros(quantity: number, unitPriceMicros: number): number {
  const cents = (quantity * unitPriceMicros) / 10000
  return Math.sign(cents) * Math.round(Math.abs(cents)) * 10000
}

export function formatQuantity(quantity: number): string {
  return String(Math.round(quantity * 1e6) / 1e6)
}

export function formatCalendarDate(value: string): string {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

export function badgesAllowed(permission: NotificationPermission): boolean {
  return permission.badge === 'enabled' && (permission.authorization === 'authorized' || permission.authorization === 'provisional')
}
