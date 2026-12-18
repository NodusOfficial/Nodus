-- Durable NODUS orchestration checkpoints and lease-based recovery.
-- Apply after schema/0022_guest_intelligence_assets.sql.
CREATE TABLE IF NOT EXISTS customer_agent_job_state (
  job_id TEXT PRIMARY KEY REFERENCES customer_agent_jobs(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  snapshot_json TEXT NOT NULL,
  plan_json TEXT NOT NULL DEFAULT '[]',
  lease_token TEXT NOT NULL,
  heartbeat_at TEXT NOT NULL,
  recovery_count INTEGER NOT NULL DEFAULT 0 CHECK(recovery_count >= 0),
  last_error TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_agent_job_state_heartbeat_idx
  ON customer_agent_job_state(workspace_id,heartbeat_at);

CREATE TABLE IF NOT EXISTS customer_agent_task_checkpoints (
  job_id TEXT NOT NULL REFERENCES customer_agent_jobs(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  agent_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued','running','succeeded','failed','blocked')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  output_json TEXT NOT NULL DEFAULT '{}',
  verification_json TEXT NOT NULL DEFAULT '{}',
  error_text TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL DEFAULT '',
  completed_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY(job_id,task_id)
);
CREATE INDEX IF NOT EXISTS customer_agent_task_checkpoints_workspace_idx
  ON customer_agent_task_checkpoints(workspace_id,job_id,status);
