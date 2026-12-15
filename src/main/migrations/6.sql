# --- !Ups

ALTER TABLE invoices RENAME COLUMN client TO to_name;
ALTER TABLE invoices ADD COLUMN to_email TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN to_address TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN to_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN from_name TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN from_email TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN from_address TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN from_phone TEXT NOT NULL DEFAULT '';
ALTER TABLE invoices ADD COLUMN po_number TEXT NOT NULL DEFAULT '';

# --- !Downs

ALTER TABLE invoices DROP COLUMN po_number;
ALTER TABLE invoices DROP COLUMN from_phone;
ALTER TABLE invoices DROP COLUMN from_address;
ALTER TABLE invoices DROP COLUMN from_email;
ALTER TABLE invoices DROP COLUMN from_name;
ALTER TABLE invoices DROP COLUMN to_phone;
ALTER TABLE invoices DROP COLUMN to_address;
ALTER TABLE invoices DROP COLUMN to_email;
ALTER TABLE invoices RENAME COLUMN to_name TO client;
