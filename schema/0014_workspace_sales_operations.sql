-- coffee break: keep this schema separate until its API layer ships.
-- NODUS workspace sales operations — customer-scoped pipeline, tasks, communications,
-- business memory, agent runs, recommendations and agent settings.
-- Apply after schema/0013_customer_sales_agent.sql. Every table is scoped by workspace_id; tenant
-- identity is always derived from the authenticated customer session on the server.
CREATE TABLE IF NOT EXISTS workspace_leads (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  company TEXT NOT NULL,
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'new' CHECK(stage IN ('new','qualified','contacted','pilot','proposal','negotiation','won','lost')),
  deal_value REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  next_follow_up_at TEXT NOT NULL DEFAULT '',
  next_action TEXT NOT NULL DEFAULT '',
  last_contacted_at TEXT NOT NULL DEFAULT '',
  lost_reason TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_leads_workspace_idx ON workspace_leads(workspace_id, stage, updated_at);
CREATE INDEX IF NOT EXISTS workspace_leads_follow_up_idx ON workspace_leads(workspace_id, next_follow_up_at);

CREATE TABLE IF NOT EXISTS workspace_tasks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  lead_id TEXT REFERENCES workspace_leads(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','waiting','done','cancelled')),
  due_at TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL DEFAULT 'member' CHECK(origin IN ('member','agent')),
  created_by TEXT NOT NULL DEFAULT 'customer',
  idempotency_key TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_tasks_workspace_idx ON workspace_tasks(workspace_id, status, due_at);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_tasks_idempotency_idx ON workspace_tasks(workspace_id, idempotency_key) WHERE idempotency_key <> '';

CREATE TABLE IF NOT EXISTS workspace_events (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  lead_id TEXT REFERENCES workspace_leads(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK(event_type IN ('note','call','email','meeting','stage_change','system')),
  subject TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_events_workspace_idx ON workspace_events(workspace_id, created_at);
CREATE INDEX IF NOT EXISTS workspace_events_lead_idx ON workspace_events(lead_id, created_at);

CREATE TABLE IF NOT EXISTS workspace_memory (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('fact','assumption','forecast','practice')),
  subject TEXT NOT NULL,
  content TEXT NOT NULL,
  source_ref TEXT NOT NULL DEFAULT '',
  confidence REAL NOT NULL DEFAULT 0.5,
  valid_until TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_memory_workspace_idx ON workspace_memory(workspace_id, status, created_at);

CREATE TABLE IF NOT EXISTS workspace_agent_runs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  triggered_by TEXT NOT NULL DEFAULT 'customer',
  status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed','failed')),
  engine TEXT NOT NULL DEFAULT 'deterministic',
  leads_reviewed INTEGER NOT NULL DEFAULT 0,
  proposals_created INTEGER NOT NULL DEFAULT 0,
  proposals_superseded INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_agent_runs_workspace_idx ON workspace_agent_runs(workspace_id, created_at);

CREATE TABLE IF NOT EXISTS workspace_recommendations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  run_id TEXT REFERENCES workspace_agent_runs(id) ON DELETE SET NULL,
  lead_id TEXT,
  idempotency_key TEXT NOT NULL,
  type TEXT NOT NULL,
  reason TEXT NOT NULL,
  priority_score INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  suggested_message TEXT,
  evidence_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'proposed' CHECK(status IN ('proposed','approved','dismissed','superseded')),
  decided_at TEXT NOT NULL DEFAULT '',
  decided_by TEXT NOT NULL DEFAULT '',
  task_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_recommendations_workspace_idx ON workspace_recommendations(workspace_id, status, priority_score);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_recommendations_idempotency_idx ON workspace_recommendations(workspace_id, idempotency_key);

CREATE TABLE IF NOT EXISTS workspace_settings (
  workspace_id TEXT PRIMARY KEY REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  agent_enabled INTEGER NOT NULL DEFAULT 1 CHECK(agent_enabled IN (0,1)),
  stale_after_days INTEGER NOT NULL DEFAULT 7 CHECK(stale_after_days >= 3 AND stale_after_days <= 60),
  auto_create_tasks INTEGER NOT NULL DEFAULT 0 CHECK(auto_create_tasks IN (0,1)),
  updated_at TEXT NOT NULL
);
