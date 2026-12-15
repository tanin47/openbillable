import { DatabaseSync } from 'node:sqlite'

const migrations = [
  `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    client TEXT NOT NULL DEFAULT '',
    hourly_rate_cents INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );

  CREATE TABLE tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES projects(id),
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    done_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX tasks_project_id ON tasks(project_id);

  CREATE TABLE time_entries (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id),
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER,
    CHECK (ended_at IS NULL OR ended_at >= started_at)
  );
  CREATE INDEX time_entries_task_id ON time_entries(task_id, started_at);
  CREATE UNIQUE INDEX time_entries_one_running ON time_entries((ended_at IS NULL))
    WHERE ended_at IS NULL AND deleted_at IS NULL;
  `,
  `
  ALTER TABLE tasks ADD COLUMN start_date TEXT;
  ALTER TABLE tasks ADD COLUMN due_date TEXT;
  `,
  `
  CREATE TABLE invoices (
    id TEXT PRIMARY KEY,
    number TEXT NOT NULL,
    client TEXT NOT NULL DEFAULT '',
    issue_date TEXT NOT NULL,
    due_date TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );

  CREATE TABLE invoice_items (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL REFERENCES invoices(id),
    task_id TEXT REFERENCES tasks(id),
    description TEXT NOT NULL DEFAULT '',
    quantity REAL NOT NULL DEFAULT 0,
    unit_price_cents INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX invoice_items_invoice_id ON invoice_items(invoice_id, position);
  CREATE UNIQUE INDEX invoice_items_one_per_task ON invoice_items(task_id)
    WHERE task_id IS NOT NULL AND deleted_at IS NULL;
  `,
  `
  DROP INDEX invoice_items_one_per_task;
  CREATE INDEX invoice_items_task_id ON invoice_items(task_id);
  `,
  `
  ALTER TABLE invoice_items ADD COLUMN unit_price_micros INTEGER NOT NULL DEFAULT 0;
  UPDATE invoice_items SET unit_price_micros = unit_price_cents * 10000;
  ALTER TABLE invoice_items DROP COLUMN unit_price_cents;
  `,
  `
  ALTER TABLE invoices RENAME COLUMN client TO to_name;
  ALTER TABLE invoices ADD COLUMN to_email TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN to_address TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN to_phone TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN from_name TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN from_email TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN from_address TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN from_phone TEXT NOT NULL DEFAULT '';
  ALTER TABLE invoices ADD COLUMN po_number TEXT NOT NULL DEFAULT '';
  `,
  `
  ALTER TABLE invoices ADD COLUMN from_logo TEXT NOT NULL DEFAULT '';
  `,
  `
  CREATE TABLE invoice_sends (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL REFERENCES invoices(id),
    provider TEXT NOT NULL,
    external_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX invoice_sends_invoice_id ON invoice_sends(invoice_id);
  `,
  `
  ALTER TABLE tasks ADD COLUMN repeat_rule TEXT;
  ALTER TABLE tasks ADD COLUMN series_id TEXT;
  `,
  `
  CREATE TABLE attachments (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id),
    name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX attachments_task_id ON attachments(task_id, created_at);
  `,
  `
  ALTER TABLE tasks ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;
  `,
  `
  CREATE TABLE subtasks (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id),
    title TEXT NOT NULL,
    done_at INTEGER,
    position REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX subtasks_task_id ON subtasks(task_id, position);
  `,
  `
  CREATE TABLE checklist_items (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id),
    kind TEXT NOT NULL CHECK (kind IN ('subtask', 'blocker')),
    text TEXT NOT NULL,
    done_at INTEGER,
    position REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX checklist_items_task_id ON checklist_items(task_id, kind, position);
  INSERT INTO checklist_items (id, task_id, kind, text, done_at, position, created_at, updated_at, deleted_at)
    SELECT id, task_id, 'subtask', title, done_at, position, created_at, updated_at, deleted_at FROM subtasks;
  DROP TABLE subtasks;
  `,
]

export const SCHEMA_VERSION = migrations.length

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

export function openDatabase(path: string, upTo: number = migrations.length): DatabaseSync {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let v = version; v < upTo; v++) {
    transaction(db, () => {
      db.exec(migrations[v])
      db.exec(`PRAGMA user_version = ${v + 1}`)
    })
  }
  return db
}
