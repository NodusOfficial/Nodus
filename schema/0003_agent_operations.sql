-- Apply after schema/leads.sql and schema/0002_sales_operations.sql.
CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY,
  objective TEXT NOT NULL,
  input_context TEXT NOT NULL DEFAULT '',
  output_json TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_runs_created_at_idx ON agent_runs(created_at);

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
