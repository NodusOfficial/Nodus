CREATE TABLE IF NOT EXISTS nodus_rate_limits (
  key_hash TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS nodus_rate_limits_window_idx ON nodus_rate_limits(window_started_at);
