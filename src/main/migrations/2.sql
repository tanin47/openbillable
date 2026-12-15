# --- !Ups

ALTER TABLE tasks ADD COLUMN start_date TEXT;
ALTER TABLE tasks ADD COLUMN due_date TEXT;

# --- !Downs

ALTER TABLE tasks DROP COLUMN due_date;
ALTER TABLE tasks DROP COLUMN start_date;
