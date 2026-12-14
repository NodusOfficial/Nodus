-- Distinguish NODUS-resolved internal tasks from operator-completed work.
ALTER TABLE customer_sales_tasks ADD COLUMN auto_resolved_at TEXT NOT NULL DEFAULT '';
ALTER TABLE customer_sales_tasks ADD COLUMN auto_resolution_reason TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS customer_sales_tasks_automation_idx
  ON customer_sales_tasks(workspace_id,status,auto_resolved_at);
