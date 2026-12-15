-- NODUS commitment ledger: commitments are durable business objects, not transient tasks.
-- Apply after schema/0020_specialist_agent_runtime.sql.
CREATE TABLE IF NOT EXISTS customer_commitments (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL DEFAULT '',
  project_id TEXT NOT NULL DEFAULT '',
  opportunity_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','critical')),
  value_amount REAL,
  value_currency TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created','observed','assigned','active','blocked','escalated','completed','verified','cancelled')),
  deadline TEXT NOT NULL DEFAULT '',
  confidence REAL NOT NULL DEFAULT 0 CHECK(confidence >= 0 AND confidence <= 1),
  risk_level TEXT NOT NULL DEFAULT 'unknown' CHECK(risk_level IN ('unknown','low','medium','high','critical')),
  source_type TEXT NOT NULL DEFAULT 'operator' CHECK(source_type IN ('operator','email','crm','meeting','calendar','task','document','system')),
  source_ref TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT '',
  verified_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS customer_commitments_workspace_status_idx
  ON customer_commitments(workspace_id,status,priority,deadline);
CREATE INDEX IF NOT EXISTS customer_commitments_workspace_deadline_idx
  ON customer_commitments(workspace_id,deadline,status);
CREATE INDEX IF NOT EXISTS customer_commitments_opportunity_idx
  ON customer_commitments(workspace_id,opportunity_id,status);
CREATE TABLE IF NOT EXISTS customer_commitment_evidence (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  commitment_id TEXT NOT NULL REFERENCES customer_commitments(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL CHECK(evidence_type IN ('source','supporting','contradicting','completion','verification')),
  source_type TEXT NOT NULL DEFAULT 'operator',
  source_ref TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_commitment_evidence_idx
  ON customer_commitment_evidence(workspace_id,commitment_id,observed_at);
CREATE TABLE IF NOT EXISTS customer_commitment_actions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  commitment_id TEXT NOT NULL REFERENCES customer_commitments(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK(status IN ('proposed','approved','executed','verified','rejected','failed')),
  idempotency_key TEXT NOT NULL,
  approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(workspace_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS customer_commitment_actions_idx
  ON customer_commitment_actions(workspace_id,commitment_id,status);
