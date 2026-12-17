-- Durable, tenant-scoped learning snapshots. Snapshots contain derived statistics,
-- not raw customer content. The Worker writes them after each completed review.
CREATE TABLE IF NOT EXISTS customer_sales_learning_snapshots (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  learning_version TEXT NOT NULL,
  sample_count INTEGER NOT NULL DEFAULT 0 CHECK(sample_count >= 0),
  snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_sales_learning_snapshots_workspace_idx
  ON customer_sales_learning_snapshots(workspace_id, created_at DESC);
