# --- !Ups

DROP INDEX invoice_items_one_per_task;
CREATE INDEX invoice_items_task_id ON invoice_items(task_id);

# --- !Downs

DROP INDEX invoice_items_task_id;
CREATE UNIQUE INDEX invoice_items_one_per_task ON invoice_items(task_id)
  WHERE task_id IS NOT NULL AND deleted_at IS NULL;
