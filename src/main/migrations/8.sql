# --- !Ups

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

# --- !Downs

DROP TABLE invoice_sends;
