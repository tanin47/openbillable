import * as fs from 'node:fs'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { isJMigrateTable, openDatabase, schemaVersion, transaction } from './database'

export const DATA_FORMAT = 'opentasklog'

type Value = string | number | null
type Row = Record<string, Value>

export interface DataFile {
  format: typeof DATA_FORMAT
  schemaVersion: number
  appVersion?: string
  exportedAt: string
  tables: Record<string, Row[]>
  attachmentFiles?: Record<string, string>
}

export class InvalidDataFile extends Error {}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const tableNames = (db: DatabaseSync) =>
  (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[])
    .map((t) => t.name)
    .filter((name) => !isJMigrateTable(name))

const columnNames = (db: DatabaseSync, table: string) =>
  (db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map((c) => c.name)

export function readTables(db: DatabaseSync): Record<string, Row[]> {
  return Object.fromEntries(tableNames(db).map((name) => [name, db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all().map((row) => ({ ...row }) as Row)]))
}

export function writeDataFile(file: string, db: DatabaseSync, appVersion: string, attachmentFiles: { sha256: string; path: string }[] = []) {
  const data: DataFile = { format: DATA_FORMAT, schemaVersion: schemaVersion(db), appVersion, exportedAt: new Date().toISOString(), tables: readTables(db) }
  const json = JSON.stringify(data, null, 2)
  const fd = fs.openSync(file, 'w')
  try {
    if (attachmentFiles.length === 0) {
      fs.writeSync(fd, `${json}\n`)
      return
    }
    // Appends attachmentFiles to the JSON one file at a time so all attachments aren't held in memory at once.
    fs.writeSync(fd, `${json.slice(0, -2)},\n  "attachmentFiles": {`)
    attachmentFiles.forEach((f, i) => fs.writeSync(fd, `${i ? ',' : ''}\n    "${f.sha256}": "${fs.readFileSync(f.path).toString('base64')}"`))
    fs.writeSync(fd, '\n  }\n}\n')
  } finally {
    fs.closeSync(fd)
  }
}

export function readDataFile(file: string): DataFile {
  let data: unknown
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    throw new InvalidDataFile()
  }
  if (!isObject(data) || data.format !== DATA_FORMAT) throw new InvalidDataFile()
  const { schemaVersion, tables, attachmentFiles } = data
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) throw new InvalidDataFile('"schemaVersion" is invalid')
  if (!isObject(tables)) throw new InvalidDataFile('"tables" is missing')
  for (const [name, rows] of Object.entries(tables)) {
    if (!Array.isArray(rows)) throw new InvalidDataFile(`"tables.${name}" isn't a list`)
    for (const row of rows) {
      if (!isObject(row)) throw new InvalidDataFile(`"tables.${name}" has a row that isn't an object`)
      for (const [column, value] of Object.entries(row)) {
        if (value !== null && typeof value !== 'string' && typeof value !== 'number') throw new InvalidDataFile(`"tables.${name}" has an invalid value in "${column}"`)
      }
    }
  }
  if (attachmentFiles !== undefined && (!isObject(attachmentFiles) || Object.values(attachmentFiles).some((v) => typeof v !== 'string'))) {
    throw new InvalidDataFile('"attachmentFiles" is invalid')
  }
  return data as unknown as DataFile
}

export async function buildDatabase(data: DataFile, file: string) {
  const db = await openDatabase(file, false, data.schemaVersion)
  try {
    db.exec('PRAGMA foreign_keys = OFF')
    const known = new Set(tableNames(db))
    const statements = new Map<string, ReturnType<DatabaseSync['prepare']>>()
    transaction(db, () => {
      for (const [table, rows] of Object.entries(data.tables)) {
        if (!known.has(table)) throw new InvalidDataFile(`there's no table "${table}" in schema version ${data.schemaVersion}`)
        const columns = new Set(columnNames(db, table))
        for (const row of rows) {
          const names = Object.keys(row)
          const unknown = names.find((name) => !columns.has(name))
          if (unknown) throw new InvalidDataFile(`there's no column "${unknown}" in "${table}"`)
          const sql = `INSERT INTO "${table}" (${names.map((n) => `"${n}"`).join(', ')}) VALUES (${names.map(() => '?').join(', ')})`
          try {
            let statement = statements.get(sql)
            if (!statement) statements.set(sql, (statement = db.prepare(sql)))
            statement.run(...(Object.values(row) as SQLInputValue[]))
          } catch (e) {
            throw new InvalidDataFile(`a row in "${table}" can't be added: ${e instanceof Error ? e.message : String(e)}`)
          }
        }
      }
    })
  } finally {
    db.close()
  }
  const migrated = await openDatabase(file, false)
  migrated.close()
}
