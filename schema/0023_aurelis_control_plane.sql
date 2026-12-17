-- Aurelis control plane: tenant-scoped policy state, action assessments and audit evidence.
-- Governance records only; this migration does not enable external execution.
CREATE TABLE IF NOT EXISTS aurelis_control_policies (
 workspace_id TEXT PRIMARY KEY REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 pause_all INTEGER NOT NULL DEFAULT 1 CHECK(pause_all IN (0,1)),
 allowed_l2_json TEXT NOT NULL DEFAULT '[]',
 blocked_json TEXT NOT NULL DEFAULT '[]',
 max_l2_per_day INTEGER NOT NULL DEFAULT 0 CHECK(max_l2_per_day BETWEEN 0 AND 100),
 updated_by TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS aurelis_action_proposals (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 action_type TEXT NOT NULL,title TEXT NOT NULL,rationale TEXT NOT NULL DEFAULT '',
 action_payload_json TEXT NOT NULL DEFAULT '{}',evidence_refs_json TEXT NOT NULL DEFAULT '[]',
 policy_decision TEXT NOT NULL CHECK(policy_decision IN ('execute','approval_required','blocked')),
 policy_reason TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('proposed','waiting_approval','blocked')),
 idempotency_key TEXT NOT NULL,created_by TEXT NOT NULL,created_at TEXT NOT NULL,
 UNIQUE(workspace_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS aurelis_action_proposals_workspace_created_idx ON aurelis_action_proposals(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS aurelis_action_proposals_workspace_status_idx ON aurelis_action_proposals(workspace_id,status,created_at DESC);
CREATE TABLE IF NOT EXISTS aurelis_control_events (
 id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 actor_account_id TEXT NOT NULL DEFAULT '',event_type TEXT NOT NULL,entity_type TEXT NOT NULL,entity_id TEXT NOT NULL,
 details_json TEXT NOT NULL DEFAULT '{}',created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS aurelis_control_events_workspace_created_idx ON aurelis_control_events(workspace_id,created_at DESC);
