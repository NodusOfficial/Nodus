CREATE TABLE IF NOT EXISTS nodus_analysis_queue (
 workspace_id TEXT PRIMARY KEY REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 requested_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','running','idle')),
 lease_token TEXT NOT NULL DEFAULT '',
 lease_until TEXT NOT NULL DEFAULT '',
 attempts INTEGER NOT NULL DEFAULT 0,
 last_error TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_analysis_queue_status_idx ON nodus_analysis_queue(status,requested_at);
