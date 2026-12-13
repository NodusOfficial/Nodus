-- Privacy/account lifecycle audit. No customer email or other direct identifier is retained here.
CREATE TABLE IF NOT EXISTS customer_account_events (
  id TEXT PRIMARY KEY,
  workspace_ref TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK(event_type IN ('account_deleted','workspace_suspended','workspace_closed')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_account_events_created_idx ON customer_account_events(created_at);
