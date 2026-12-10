import * as path from 'node:path'
import { app, BrowserWindow, ipcMain } from 'electron'
import { createApi } from './api'
import { openDatabase } from './database'

declare const MAIN_WINDOW_WEBPACK_ENTRY: string
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 760,
    minHeight: 480,
    show: false,
    backgroundColor: '#121c22',
    ...(process.platform === 'darwin' && { titleBarStyle: 'hiddenInset' as const }),
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
    },
  })

  win.once('ready-to-show', () => win.show())
  win.loadURL(MAIN_WINDOW_WEBPACK_ENTRY)
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.whenReady().then(() => {
  const dbArg = process.argv.find((arg) => arg.startsWith('--db='))
  const dbPath = dbArg ? dbArg.slice('--db='.length) : path.join(app.getPath('userData'), 'openbillable.sqlite')
  const db = openDatabase(dbPath)
  const api = createApi(db)

  if (dbPath === ':memory:') {
    Object.assign(globalThis, {
      resetDatabase: () => db.exec('DELETE FROM time_entries; DELETE FROM tasks; DELETE FROM projects;'),
    })
  }

  ipcMain.handle('api', (_event, method: string, args: unknown[]) => {
    if (!Object.hasOwn(api, method)) throw new Error(`Unknown API method: ${method}`)
    return (api[method as keyof typeof api] as (...a: unknown[]) => unknown)(...args)
  })

  app.on('will-quit', () => db.close())

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
