-- Shared edge rate-limit buckets. Keys are SHA-256 hashes; raw client IPs are not stored.
CREATE TABLE IF NOT EXISTS request_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_started_at INTEGER NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS request_rate_limits_updated_idx ON request_rate_limits(updated_at);
