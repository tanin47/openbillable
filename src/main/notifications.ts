import * as path from 'node:path'
import { app } from 'electron'
import type { NotificationPermission } from '../shared/types'

export interface NotificationCenter {
  getSettings(): Promise<NotificationPermission>
  requestAuthorization(): Promise<{ granted: boolean }>
}

export function loadNotificationCenter(): NotificationCenter | null {
  if (process.platform !== 'darwin') return null
  const file = app.isPackaged
    ? path.join(process.resourcesPath, 'notifications.node')
    : path.join(app.getAppPath(), 'native', 'build', 'notifications.node')
  try {
    const module = { exports: {} as NotificationCenter }
    process.dlopen(module, file)
    return module.exports
  } catch (e) {
    console.error('Loading the notifications module failed', e)
    return null
  }
}

export function fakeNotificationCenter() {
  const allowed: NotificationPermission = { authorization: 'authorized', badge: 'enabled', alert: 'enabled' }
  const fake = {
    permission: { ...allowed },
    requests: 0,
    async getSettings() {
      return { ...fake.permission }
    },
    async requestAuthorization() {
      fake.requests++
      if (fake.permission.authorization === 'notDetermined') fake.permission = { ...allowed }
      return { granted: fake.permission.authorization === 'authorized' }
    },
    reset() {
      fake.permission = { ...allowed }
      fake.requests = 0
    },
  }
  return fake
}
