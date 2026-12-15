# --- !Ups

ALTER TABLE invoices ADD COLUMN from_logo TEXT NOT NULL DEFAULT '';

# --- !Downs

ALTER TABLE invoices DROP COLUMN from_logo;
