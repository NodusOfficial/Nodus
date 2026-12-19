CREATE TABLE IF NOT EXISTS guest_asset_tasks (
  id TEXT PRIMARY KEY,
  guest_session_id TEXT NOT NULL REFERENCES guest_intelligence_sessions(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES guest_operational_assets(id) ON DELETE CASCADE,
  operation_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner TEXT,
  due_at TEXT,
  source_refs_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','completed','cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  UNIQUE(asset_id, operation_id)
);
CREATE INDEX IF NOT EXISTS idx_guest_asset_tasks_session_status
  ON guest_asset_tasks(guest_session_id, status, updated_at);
CREATE INDEX IF NOT EXISTS idx_guest_asset_tasks_asset
  ON guest_asset_tasks(asset_id, created_at);
