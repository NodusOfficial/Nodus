-- Unified deterministic intelligence engine runtime and idempotent internal execution.
ALTER TABLE agent_tasks ADD COLUMN idempotency_key TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS agent_tasks_idempotency_idx ON agent_tasks(idempotency_key) WHERE idempotency_key <> '';

CREATE TABLE IF NOT EXISTS engine_policies (
  tenant_id TEXT PRIMARY KEY,
  pause_all INTEGER NOT NULL DEFAULT 1 CHECK(pause_all IN (0,1)),
  allowed_l2_json TEXT NOT NULL DEFAULT '[]',
  blocked_json TEXT NOT NULL DEFAULT '[]',
  max_l2_per_day INTEGER NOT NULL DEFAULT 0,
  max_daily_spend_minor INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS engine_decisions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL,
  selected_action_json TEXT NOT NULL,
  evidence_json TEXT NOT NULL,
  policy_result_json TEXT NOT NULL,
  verification_json TEXT NOT NULL DEFAULT '{}',
  trace_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS engine_decisions_tenant_idx ON engine_decisions(tenant_id, created_at);

CREATE TABLE IF NOT EXISTS engine_memory (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('fact','assumption','forecast','recommendation')),
  subject TEXT NOT NULL,
  content TEXT NOT NULL,
  source_kind TEXT NOT NULL CHECK(source_kind IN ('founder','data','deterministic','ai')),
  source_ref TEXT NOT NULL DEFAULT '',
  confidence REAL NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  supersedes_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS engine_memory_subject_idx ON engine_memory(subject, status, created_at);

CREATE TABLE IF NOT EXISTS engine_execution_log (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  action_type TEXT NOT NULL,
  task_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('executed','failed')),
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS engine_execution_status_idx ON engine_execution_log(status, created_at);
