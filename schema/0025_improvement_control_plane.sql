-- Evidence-gated improvement proposals. These records describe changes for review;
-- they never grant the scheduled Worker permission to edit or deploy production code.
CREATE TABLE IF NOT EXISTS customer_improvement_signals (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  signal_type TEXT NOT NULL CHECK(signal_type IN ('worker_failure','verification_failure','ai_analysis_failure')),
  fingerprint TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  evidence_json TEXT NOT NULL DEFAULT '{}',
  occurrence_count INTEGER NOT NULL DEFAULT 1 CHECK(occurrence_count > 0),
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'observing' CHECK(status IN ('observing','proposal_created','resolved','ignored')),
  UNIQUE(workspace_id,fingerprint),
  UNIQUE(workspace_id,id)
);
CREATE INDEX IF NOT EXISTS customer_improvement_signals_recent_idx
  ON customer_improvement_signals(workspace_id,status,last_seen_at DESC);

CREATE TABLE IF NOT EXISTS customer_improvement_proposals (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  signal_id TEXT NOT NULL,
  proposal_key TEXT NOT NULL,
  title TEXT NOT NULL,
  hypothesis TEXT NOT NULL,
  proposed_change_json TEXT NOT NULL,
  validation_plan_json TEXT NOT NULL,
  risk_level TEXT NOT NULL CHECK(risk_level IN ('low','medium','high')),
  approval_status TEXT NOT NULL DEFAULT 'proposed'
    CHECK(approval_status IN ('proposed','approved','rejected','testing','validated','failed','rolled_back')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reviewed_at TEXT NOT NULL DEFAULT '',
  UNIQUE(workspace_id,proposal_key),
  UNIQUE(workspace_id,id),
  FOREIGN KEY(workspace_id,signal_id) REFERENCES customer_improvement_signals(workspace_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS customer_improvement_proposals_review_idx
  ON customer_improvement_proposals(workspace_id,approval_status,created_at DESC);

CREATE TABLE IF NOT EXISTS customer_improvement_evaluations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  proposal_id TEXT NOT NULL,
  evaluation_version TEXT NOT NULL,
  sample_size INTEGER NOT NULL DEFAULT 0 CHECK(sample_size >= 0),
  baseline_json TEXT NOT NULL DEFAULT '{}',
  candidate_json TEXT NOT NULL DEFAULT '{}',
  result TEXT NOT NULL CHECK(result IN ('passed','failed','inconclusive')),
  notes TEXT NOT NULL DEFAULT '',
  evaluated_at TEXT NOT NULL,
  UNIQUE(workspace_id,proposal_id,evaluation_version),
  FOREIGN KEY(workspace_id,proposal_id) REFERENCES customer_improvement_proposals(workspace_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS customer_improvement_evaluations_recent_idx
  ON customer_improvement_evaluations(workspace_id,evaluated_at DESC);
