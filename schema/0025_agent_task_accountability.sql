PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS nodus_agent_tasks (
  id TEXT PRIMARY KEY,
  orchestration_id TEXT NOT NULL REFERENCES nodus_orchestration_runs(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  agent_id TEXT NOT NULL,
  agent_version TEXT NOT NULL,
  objective TEXT NOT NULL,
  input_types_json TEXT NOT NULL DEFAULT '[]',
  input_counts_json TEXT NOT NULL DEFAULT '{}',
  input_snapshot_hash TEXT NOT NULL,
  output_snapshot_hash TEXT NOT NULL DEFAULT '',
  execution_status TEXT NOT NULL CHECK(execution_status IN ('completed','failed')),
  verification_status TEXT NOT NULL CHECK(verification_status IN ('completed','failed','not-run')),
  cross_check_status TEXT NOT NULL CHECK(cross_check_status IN ('completed','failed','not-run')),
  delivery_status TEXT NOT NULL CHECK(delivery_status IN ('approved','held')),
  findings_generated INTEGER NOT NULL DEFAULT 0,
  findings_verified INTEGER NOT NULL DEFAULT 0,
  findings_rejected INTEGER NOT NULL DEFAULT 0,
  execution_json TEXT NOT NULL DEFAULT '{}',
  assigned_at TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_agent_tasks_workspace_idx
  ON nodus_agent_tasks(workspace_id, assigned_at DESC);
CREATE INDEX IF NOT EXISTS nodus_agent_tasks_orchestration_idx
  ON nodus_agent_tasks(orchestration_id, agent_id);
