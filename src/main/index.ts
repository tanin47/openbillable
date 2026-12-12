import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Notification, powerMonitor, shell } from 'electron'
import { createApi } from './api'
import { openDatabase } from './database'
import { renderInvoicePdf } from './invoicePdf'
import { createMonitor, type Handlers, type MonitorHost } from './monitor'

declare const MAIN_WINDOW_WEBPACK_ENTRY: string
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string

const POLL_INTERVAL_MS = 15 * 1000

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
  return win
}

const focusWindow = () => {
  const win = BrowserWindow.getAllWindows()[0] ?? createWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.whenReady().then(() => {
  const dbArg = process.argv.find((arg) => arg.startsWith('--db='))
  const dbPath = dbArg ? dbArg.slice('--db='.length) : path.join(app.getPath('userData'), 'openbillable.sqlite')
  const testing = dbPath === ':memory:'
  const db = openDatabase(dbPath)
  const api = createApi(db)
  const notifications: { title: string; body: string }[] = []

  const host: MonitorHost = {
    setBadge: (text) => app.dock?.setBadge(text),
    notify: (title, body) => {
      if (testing) {
        notifications.push({ title, body })
        return
      }
      if (!Notification.isSupported()) return
      const notification = new Notification({ title, body })
      notification.on('click', focusWindow)
      notification.show()
    },
    sendAway: (prompt) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('away', prompt)),
    isFocused: () => BrowserWindow.getFocusedWindow() !== null,
  }
  const monitor = createMonitor(api, host)
  const testPdf = { path: '' }

  const exportInvoicePdf = async (invoiceId: string) => {
    const { invoice, items } = api.getInvoice(invoiceId)
    const pdf = await renderInvoicePdf(invoice, items)
    let file = testPdf.path
    if (!testing) {
      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const options = {
        defaultPath: path.join(app.getPath('downloads'), `${invoice.number.replace(/[/\\:*?"<>|]/g, '-')}.pdf`),
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      }
      const result = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
      if (result.canceled || !result.filePath) return null
      file = result.filePath
    }
    await fs.writeFile(file, pdf)
    if (!testing) void shell.openPath(file)
    return file
  }

  const handlers: Handlers = {
    ...api,
    getAway: () => monitor.getAway(),
    resolveAway: monitor.resolveAway,
    exportInvoicePdf,
  }

  ipcMain.handle('api', (_event, method: string, args: unknown[]) => {
    if (!Object.hasOwn(handlers, method)) throw new Error(`Unknown API method: ${method}`)
    const result = (handlers[method as keyof typeof handlers] as (...a: unknown[]) => unknown)(...args)
    monitor.tick()
    return result
  })

  if (testing) {
    Object.assign(globalThis, {
      openbillableTest: {
        api,
        monitor,
        notifications,
        pdf: testPdf,
        reset: () => {
          db.exec('DELETE FROM invoice_items; DELETE FROM invoices; DELETE FROM time_entries; DELETE FROM tasks; DELETE FROM projects;')
          notifications.length = 0
          monitor.reset()
        },
      },
    })
  } else {
    setInterval(() => {
      monitor.checkIdle(powerMonitor.getSystemIdleTime())
      monitor.tick()
    }, POLL_INTERVAL_MS)
    if (app.dock) setInterval(() => monitor.updateBadge(), 1000)
    powerMonitor.on('suspend', () => monitor.markAway(Date.now(), 'asleep'))
    powerMonitor.on('lock-screen', () => monitor.markAway(Date.now(), 'locked'))
    powerMonitor.on('resume', () => monitor.markBack())
    powerMonitor.on('unlock-screen', () => monitor.markBack())
  }

  app.on('will-quit', () => db.close())

  createWindow()
  monitor.tick()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})
