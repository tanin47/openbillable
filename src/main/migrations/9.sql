# --- !Ups

ALTER TABLE tasks ADD COLUMN repeat_rule TEXT;
ALTER TABLE tasks ADD COLUMN series_id TEXT;

# --- !Downs

ALTER TABLE tasks DROP COLUMN series_id;
ALTER TABLE tasks DROP COLUMN repeat_rule;
