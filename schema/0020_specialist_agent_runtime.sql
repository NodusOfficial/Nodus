-- NODUS specialist-agent orchestration and durable business deliverables.
CREATE TABLE IF NOT EXISTS customer_agent_jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('queued','running','completed','partial_failure','failed')),
  model TEXT NOT NULL,
  input_count INTEGER NOT NULL DEFAULT 0,
  output_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  completed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_agent_jobs_workspace_idx
  ON customer_agent_jobs(workspace_id,created_at DESC);
CREATE TABLE IF NOT EXISTS customer_agent_steps (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  agent_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('completed','failed')),
  model TEXT NOT NULL,
  output_json TEXT NOT NULL DEFAULT '{}',
  error_text TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  FOREIGN KEY(job_id) REFERENCES customer_agent_jobs(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS customer_agent_steps_job_idx
  ON customer_agent_steps(workspace_id,job_id,agent_key);
CREATE TABLE IF NOT EXISTS customer_agent_assets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  agent_key TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  title TEXT NOT NULL,
  lead_id TEXT NOT NULL DEFAULT '',
  content_markdown TEXT NOT NULL,
  provenance_json TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'draft' CHECK(review_status IN ('draft','accepted','rejected')),
  created_at TEXT NOT NULL,
  FOREIGN KEY(job_id) REFERENCES customer_agent_jobs(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS customer_agent_assets_workspace_idx
  ON customer_agent_assets(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS customer_agent_assets_job_idx
  ON customer_agent_assets(workspace_id,job_id);
