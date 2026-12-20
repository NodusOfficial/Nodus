-- Preserve the distinction between finishing a task and resolving the underlying business condition.
-- Operator-reported outcomes are not treated as independently verified business facts.
ALTER TABLE customer_sales_tasks ADD COLUMN completion_result TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_sales_tasks ADD COLUMN completion_note TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_sales_tasks ADD COLUMN completed_at TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_sales_tasks ADD COLUMN completion_source TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS customer_sales_tasks_completion_idx
  ON customer_sales_tasks(workspace_id, status, completed_at);
