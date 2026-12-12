-- NODUS Official initial schema. Safe to apply more than once.
CREATE TABLE IF NOT EXISTS leads (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, company TEXT NOT NULL DEFAULT '',
 role TEXT NOT NULL DEFAULT '', need TEXT NOT NULL, created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','qualified','contacted','pilot','won','lost')),
 sales_notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads(created_at);
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads(status);
CREATE INDEX IF NOT EXISTS leads_company_idx ON leads(company);
CREATE TABLE IF NOT EXISTS lead_activities (
 id TEXT PRIMARY KEY, lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
 activity_type TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lead_activities_lead_idx ON lead_activities(lead_id, created_at);
CREATE TABLE IF NOT EXISTS agent_runs (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, run_type TEXT NOT NULL,
 status TEXT NOT NULL CHECK (status IN ('queued','running','waiting_approval','succeeded','failed','cancelled')),
 input_json TEXT NOT NULL, output_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_runs_tenant_idx ON agent_runs(tenant_id, created_at);
