-- Append-only operational event ledger. Apply after schema/0021_commitment_ledger.sql.
-- Tenant identity is always derived by the authenticated server adapter.
CREATE TABLE IF NOT EXISTS customer_operational_events (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  valid_from TEXT NOT NULL,
  valid_to TEXT,
  supersedes_event_id TEXT,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  created_at TEXT NOT NULL,
  CHECK(valid_to IS NULL OR valid_to > valid_from),
  CHECK(supersedes_event_id IS NULL OR supersedes_event_id <> id),
  UNIQUE(workspace_id, idempotency_key),
  UNIQUE(workspace_id, id),
  FOREIGN KEY(workspace_id, supersedes_event_id) REFERENCES customer_operational_events(workspace_id, id)
);
CREATE INDEX IF NOT EXISTS customer_operational_events_entity_time_idx ON customer_operational_events(workspace_id, entity_type, entity_id, valid_from, recorded_at);
CREATE INDEX IF NOT EXISTS customer_operational_events_source_idx ON customer_operational_events(workspace_id, source_type, source_ref, recorded_at);
