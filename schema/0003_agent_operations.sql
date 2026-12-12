-- Apply after schema/0001_initial.sql.
-- The initial schema already defines agent_runs. This migration adds the
-- founder-owned persistent memory store used by the planning endpoint.
CREATE TABLE IF NOT EXISTS business_memory (
  id TEXT PRIMARY KEY,
  memory_key TEXT NOT NULL,
  memory_value TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'founder',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS business_memory_key_idx ON business_memory(memory_key);
CREATE INDEX IF NOT EXISTS business_memory_updated_idx ON business_memory(updated_at);
