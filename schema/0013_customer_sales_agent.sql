-- Customer-owned sales CRM and supervised AI sales operations.
-- Apply after schema/0012_customer_account_lifecycle.sql.
CREATE TABLE IF NOT EXISTS customer_sales_leads (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  need TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'new' CHECK(stage IN ('new','qualified','contacted','pilot','proposal','negotiation','won','lost')),
  deal_value REAL,
  currency TEXT NOT NULL DEFAULT 'USD',
  source TEXT NOT NULL DEFAULT 'manual',
  notes TEXT NOT NULL DEFAULT '',
  next_follow_up_at TEXT NOT NULL DEFAULT '',
  last_contacted_at TEXT NOT NULL DEFAULT '',
  next_action TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_sales_leads_workspace_idx ON customer_sales_leads(workspace_id,stage,updated_at);
CREATE INDEX IF NOT EXISTS customer_sales_leads_followup_idx ON customer_sales_leads(workspace_id,next_follow_up_at,stage);
CREATE TABLE IF NOT EXISTS customer_sales_activities (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES customer_sales_leads(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_sales_activities_lead_idx ON customer_sales_activities(workspace_id,lead_id,created_at);
CREATE TABLE IF NOT EXISTS customer_sales_agent_settings (
  workspace_id TEXT PRIMARY KEY REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  stale_after_days INTEGER NOT NULL DEFAULT 7 CHECK(stale_after_days BETWEEN 1 AND 90),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customer_sales_agent_runs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('completed','failed')),
  model TEXT NOT NULL DEFAULT 'deterministic',
  input_count INTEGER NOT NULL DEFAULT 0,
  output_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_sales_agent_runs_workspace_idx ON customer_sales_agent_runs(workspace_id,created_at);
CREATE TABLE IF NOT EXISTS customer_sales_tasks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  lead_id TEXT REFERENCES customer_sales_leads(id) ON DELETE SET NULL,
  idempotency_key TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','done','dismissed')),
  requires_approval INTEGER NOT NULL DEFAULT 1 CHECK(requires_approval IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(workspace_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS customer_sales_tasks_workspace_idx ON customer_sales_tasks(workspace_id,status,created_at);
