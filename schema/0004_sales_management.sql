-- NODUS sales management v1. Apply after 0001 and 0003.
ALTER TABLE leads ADD COLUMN deal_value REAL NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE leads ADD COLUMN next_follow_up_at TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN last_contacted_at TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN lead_source TEXT NOT NULL DEFAULT 'website';
ALTER TABLE leads ADD COLUMN lost_reason TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leads_follow_up_idx ON leads(next_follow_up_at, status);
CREATE TABLE IF NOT EXISTS sales_events (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  from_status TEXT NOT NULL DEFAULT '',
  to_status TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sales_events_lead_idx ON sales_events(lead_id, created_at);
CREATE TABLE IF NOT EXISTS agent_tasks (
  id TEXT PRIMARY KEY,
  lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','waiting','done','cancelled')),
  due_at TEXT NOT NULL DEFAULT '',
  requires_approval INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL DEFAULT 'agent',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_tasks_due_idx ON agent_tasks(status, due_at);
