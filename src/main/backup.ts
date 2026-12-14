import * as fs from 'node:fs'
import * as path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { app } from 'electron'
import type { BackupFile, BackupStatus } from '../shared/types'
import { openDatabase, SCHEMA_VERSION, transaction } from './database'
import type { SettingsStore } from './integrations'

export const BACKUP_INTERVAL_MS = 30 * 60 * 1000
export const BACKUPS_KEPT = 100

const BACKUP_NAME = /^(?:opentasklog|openbillable)-backup-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})\.(\d{3})Z\.sqlite$/

const backupName = (date: Date) => `opentasklog-backup-${date.toISOString().replaceAll(':', '-')}.sqlite`

function backupTime(name: string): number | null {
  const m = BACKUP_NAME.exec(name)
  return m ? Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) : null
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

function removeDatabaseFiles(file: string) {
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true })
}

export interface BackupOptions {
  pickFolder(): Promise<{ folder: string; bookmark?: string } | null>
  pickFile(defaultPath: string | undefined): Promise<string | null>
  openFolder(folder: string): Promise<string>
  tempDir: string
  beforeRestorePath: string | null
  attachments: { backUpTo(dir: string): void; restoreFrom(dir: string): void }
  onRestored(): void
}

export type Backups = ReturnType<typeof createBackups>
export type BackupHandlers = Backups['handlers']

export function createBackups(db: DatabaseSync, store: SettingsStore, options: BackupOptions) {
  const totalChanges = () => (db.prepare('SELECT total_changes() AS n').get() as { n: number }).n
  let backedUpChanges = totalChanges()
  let error: string | null = null
  let pending: { copy: string; dir: string } | null = null

  const folder = () => store.read().backup?.folder ?? null

  function withAccess<T>(fn: () => T): T {
    const bookmark = store.read().backup?.bookmark
    const stop = process.mas && bookmark ? app.startAccessingSecurityScopedResource(bookmark) : null
    try {
      return fn()
    } finally {
      stop?.()
    }
  }

  const listBackups = (dir: string) =>
    fs
      .readdirSync(dir)
      .filter((name) => BACKUP_NAME.test(name))
      .sort((a, b) => backupTime(a)! - backupTime(b)! || a.localeCompare(b))

  function writeBackup(dir: string) {
    if (!fs.existsSync(dir)) throw new Error(`The backup folder ${dir} can't be found`)
    const file = path.join(dir, backupName(new Date()))
    const temp = path.join(dir, `.${path.basename(file)}.tmp`)
    fs.rmSync(temp, { force: true })
    try {
      db.prepare('VACUUM INTO ?').run(temp)
      options.attachments.backUpTo(dir)
      fs.renameSync(temp, file)
    } finally {
      fs.rmSync(temp, { force: true })
    }
    const names = listBackups(dir)
    for (const name of names.slice(0, Math.max(0, names.length - BACKUPS_KEPT))) fs.rmSync(path.join(dir, name), { force: true })
  }

  function backUp(): BackupStatus {
    const dir = folder()
    if (!dir) throw new Error('Choose a backup folder first')
    const changes = totalChanges()
    try {
      withAccess(() => writeBackup(dir))
      backedUpChanges = changes
      error = null
    } catch (e) {
      error = message(e)
      throw e
    }
    return status()
  }

  function status(): BackupStatus {
    const dir = folder()
    if (!dir) return { folder: null, lastBackupAt: null, count: 0, error: null }
    try {
      const names = withAccess(() => listBackups(dir))
      return { folder: dir, lastBackupAt: names.length ? backupTime(names.at(-1)!) : null, count: names.length, error }
    } catch {
      return { folder: dir, lastBackupAt: null, count: 0, error: error ?? `The backup folder ${dir} can't be found` }
    }
  }

  function discardPending() {
    if (pending) removeDatabaseFiles(pending.copy)
    pending = null
  }

  function readVersion(file: string): number | null {
    let check: DatabaseSync | null = null
    try {
      check = new DatabaseSync(file)
      const ok = (check.prepare('PRAGMA quick_check').get() as { quick_check: string }).quick_check === 'ok'
      const hasProjects = check.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'projects'").get()
      if (!ok || !hasProjects) return null
      return (check.prepare('PRAGMA user_version').get() as { user_version: number }).user_version
    } catch {
      return null
    } finally {
      check?.close()
    }
  }

  function prepareRestore(file: string): string {
    const copy = path.join(options.tempDir, `opentasklog-restore-${Date.now()}.sqlite`)
    fs.copyFileSync(file, copy)
    const version = readVersion(copy)
    if (version === null || version > SCHEMA_VERSION) {
      removeDatabaseFiles(copy)
      throw new Error(
        version === null
          ? `${path.basename(file)} isn't an OpenTasklog backup`
          : 'This backup was made by a newer version of OpenTasklog. Update the app to restore it.',
      )
    }
    openDatabase(copy).close()
    return copy
  }

  function saveCurrentData() {
    if (folder()) {
      backUp()
    } else if (options.beforeRestorePath) {
      fs.rmSync(options.beforeRestorePath, { force: true })
      db.prepare('VACUUM INTO ?').run(options.beforeRestorePath)
    }
  }

  function copyFrom(file: string) {
    db.exec('PRAGMA foreign_keys = OFF')
    db.prepare('ATTACH DATABASE ? AS backup').run(file)
    try {
      transaction(db, () => {
        const tables = db.prepare("SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]
        for (const { name } of tables) {
          const columns = (db.prepare(`PRAGMA main.table_info("${name}")`).all() as { name: string }[]).map((c) => `"${c.name}"`).join(', ')
          db.exec(`DELETE FROM main."${name}"; INSERT INTO main."${name}" (${columns}) SELECT ${columns} FROM backup."${name}";`)
        }
      })
    } finally {
      db.exec('DETACH DATABASE backup')
      db.exec('PRAGMA foreign_keys = ON')
    }
  }

  return {
    tick(): boolean {
      if (!folder() || totalChanges() === backedUpChanges) return false
      try {
        backUp()
        return true
      } catch (e) {
        console.error('Backing up failed', e)
        return false
      }
    },

    handlers: {
      getBackupStatus: status,

      async chooseBackupFolder(): Promise<BackupStatus | null> {
        const picked = await options.pickFolder()
        if (!picked) return null
        store.write({ ...store.read(), backup: picked })
        error = null
        return backUp()
      },

      turnOffBackups(): BackupStatus {
        const { backup: _, ...settings } = store.read()
        store.write(settings)
        error = null
        return status()
      },

      backUpNow: backUp,

      async showBackupFolder(): Promise<void> {
        const dir = folder()
        if (!dir) throw new Error('Choose a backup folder first')
        const failure = await withAccess(() => options.openFolder(dir))
        if (failure) throw new Error(`The backup folder ${dir} can't be opened: ${failure}`)
      },

      async chooseBackupFile(): Promise<BackupFile | null> {
        discardPending()
        const file = await options.pickFile(folder() ?? undefined)
        if (!file) return null
        pending = { copy: prepareRestore(file), dir: path.dirname(file) }
        const name = path.basename(file)
        return { name, createdAt: backupTime(name) ?? fs.statSync(file).mtimeMs }
      },

      restoreBackup(): void {
        if (!pending) throw new Error('Choose a backup to restore first')
        const { copy, dir } = pending
        try {
          saveCurrentData()
          copyFrom(copy)
        } finally {
          discardPending()
        }
        for (const from of new Set([dir, folder()])) {
          if (!from) continue
          try {
            withAccess(() => options.attachments.restoreFrom(from))
          } catch (e) {
            console.error('Restoring attachments failed', e)
          }
        }
        backedUpChanges = totalChanges()
        options.onRestored()
      },
    },
  }
}
