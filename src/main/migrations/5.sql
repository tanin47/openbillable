# --- !Ups

ALTER TABLE invoice_items ADD COLUMN unit_price_micros INTEGER NOT NULL DEFAULT 0;
UPDATE invoice_items SET unit_price_micros = unit_price_cents * 10000;
ALTER TABLE invoice_items DROP COLUMN unit_price_cents;

# --- !Downs

ALTER TABLE invoice_items ADD COLUMN unit_price_cents INTEGER NOT NULL DEFAULT 0;
UPDATE invoice_items SET unit_price_cents = unit_price_micros / 10000;
ALTER TABLE invoice_items DROP COLUMN unit_price_micros;
