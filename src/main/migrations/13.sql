# --- !Ups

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

# --- !Downs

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
INSERT INTO subtasks (id, task_id, title, done_at, position, created_at, updated_at, deleted_at)
  SELECT id, task_id, text, done_at, position, created_at, updated_at, deleted_at FROM checklist_items WHERE kind = 'subtask';
DROP TABLE checklist_items;
