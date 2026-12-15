import { DatabaseSync } from 'node:sqlite'
import { migrate, parseMigrateScripts } from 'node-jmigrate'
import m1 from './migrations/1.sql'
import m2 from './migrations/2.sql'
import m3 from './migrations/3.sql'
import m4 from './migrations/4.sql'
import m5 from './migrations/5.sql'
import m6 from './migrations/6.sql'
import m7 from './migrations/7.sql'
import m8 from './migrations/8.sql'
import m9 from './migrations/9.sql'
import m10 from './migrations/10.sql'
import m11 from './migrations/11.sql'
import m12 from './migrations/12.sql'
import m13 from './migrations/13.sql'

const scripts = [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13]

export const SCHEMA_VERSION = scripts.length

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

// Databases created before JMigrate tracked their migrations in PRAGMA user_version.
function adoptUserVersion(db: DatabaseSync) {
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  const adopted = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'jmigrate_already_migrated_script'").get()
  if (version === 0 || adopted) return
  transaction(db, () => {
    db.exec(`
      CREATE TABLE jmigrate_already_migrated_script
      (
          id          INT       NOT NULL PRIMARY KEY,
          up_script   TEXT      NOT NULL,
          down_script TEXT      NOT NULL,
          applied_at  TIMESTAMP NOT NULL
      )`)
    const insert = db.prepare('INSERT INTO jmigrate_already_migrated_script (id, up_script, down_script, applied_at) VALUES (?, ?, ?, ?)')
    for (const script of parseMigrateScripts(scripts).slice(0, version)) insert.run(script.id, script.up, script.down, Date.now())
  })
}

export const isJMigrateTable = (name: string) => name.startsWith('jmigrate_')

export function schemaVersion(db: DatabaseSync): number {
  return (db.prepare('SELECT COUNT(*) AS count FROM jmigrate_already_migrated_script').get() as { count: number }).count
}

export async function openDatabase(path: string, allowExecutingDownScripts: boolean, upTo: number = scripts.length): Promise<DatabaseSync> {
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
    adoptUserVersion(db)
    await migrate({ database: db, scripts: scripts.slice(0, upTo), allowExecutingDownScripts })
    return db
  } catch (e) {
    db.close()
    throw e
  }
}
