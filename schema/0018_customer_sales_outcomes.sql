-- Tenant-scoped revenue outcome feedback.
-- The production table was provisioned before this migration was added to source control.
-- IF NOT EXISTS makes the migration safe to apply for migration-history reconciliation.
CREATE TABLE IF NOT EXISTS customer_sales_outcomes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES customer_sales_leads(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  outcome_type TEXT NOT NULL CHECK(outcome_type IN ('won','lost','no_decision','renewed','expanded','contracted')),
  recorded_value REAL,
  currency TEXT NOT NULL DEFAULT 'USD' CHECK(length(currency)=3),
  occurred_at TEXT NOT NULL,
  evidence_note TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'operator_recorded' CHECK(verification_status IN ('operator_recorded','source_verified','disputed')),
  created_at TEXT NOT NULL,
  UNIQUE(workspace_id,idempotency_key)
);

CREATE INDEX IF NOT EXISTS customer_sales_outcomes_workspace_idx
  ON customer_sales_outcomes(workspace_id,occurred_at DESC);

CREATE INDEX IF NOT EXISTS customer_sales_outcomes_lead_idx
  ON customer_sales_outcomes(workspace_id,lead_id,occurred_at DESC);
