# --- !Ups

ALTER TABLE tasks ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;

# --- !Downs

ALTER TABLE tasks DROP COLUMN priority;
