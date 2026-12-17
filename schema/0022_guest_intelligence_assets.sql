-- Short-lived, isolated anonymous intelligence sessions.
-- Guest records never share customer workspace tables and expire after two hours.
CREATE TABLE IF NOT EXISTS guest_intelligence_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  ip_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','expired','revoked')),
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS guest_intelligence_sessions_expiry_idx
  ON guest_intelligence_sessions(status, expires_at);

CREATE TABLE IF NOT EXISTS guest_operational_assets (
  id TEXT PRIMARY KEY,
  guest_session_id TEXT NOT NULL REFERENCES guest_intelligence_sessions(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK(asset_type IN ('customer_renewal_management','proposal_follow_through','delivery_commitment_management','operational_process','business_work_assessment')),
  purpose TEXT NOT NULL,
  reported_objective TEXT NOT NULL,
  reported_context TEXT NOT NULL DEFAULT '',
  customer_id TEXT,
  contract_id TEXT,
  renewal_date TEXT,
  contract_value REAL,
  commitments_json TEXT NOT NULL DEFAULT '[]',
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  risk_ids_json TEXT NOT NULL DEFAULT '[]',
  action_ids_json TEXT NOT NULL DEFAULT '[]',
  approval_ids_json TEXT NOT NULL DEFAULT '[]',
  outcome_ids_json TEXT NOT NULL DEFAULT '[]',
  relationships_json TEXT NOT NULL DEFAULT '{}',
  operations_json TEXT NOT NULL DEFAULT '[]',
  history_json TEXT NOT NULL DEFAULT '[]',
  outcomes_json TEXT NOT NULL DEFAULT '[]',
  interpretation_json TEXT NOT NULL DEFAULT '{}',
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified','partially_verified','verified','conflicted')),
  maintenance_policy_id TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS guest_operational_assets_session_idx
  ON guest_operational_assets(guest_session_id, updated_at);
CREATE INDEX IF NOT EXISTS guest_operational_assets_expiry_idx
  ON guest_operational_assets(expires_at);
