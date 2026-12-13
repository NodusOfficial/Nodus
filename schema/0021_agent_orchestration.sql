PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS nodus_orchestration_runs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('completed','partial','failed')),
  agents_total INTEGER NOT NULL DEFAULT 0,
  agents_completed INTEGER NOT NULL DEFAULT 0,
  agents_failed INTEGER NOT NULL DEFAULT 0,
  candidates_generated INTEGER NOT NULL DEFAULT 0,
  findings_verified INTEGER NOT NULL DEFAULT 0,
  findings_rejected INTEGER NOT NULL DEFAULT 0,
  execution_json TEXT NOT NULL DEFAULT '[]',
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_orchestration_workspace_idx
  ON nodus_orchestration_runs(workspace_id, started_at DESC);

CREATE TABLE IF NOT EXISTS nodus_agent_runs (
  id TEXT PRIMARY KEY,
  orchestration_id TEXT NOT NULL REFERENCES nodus_orchestration_runs(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  agent_id TEXT NOT NULL,
  agent_version TEXT NOT NULL,
  domain TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('completed','failed')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  findings_generated INTEGER NOT NULL DEFAULT 0,
  metrics_json TEXT NOT NULL DEFAULT '{}',
  error_message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_agent_runs_workspace_idx
  ON nodus_agent_runs(workspace_id, created_at DESC);
