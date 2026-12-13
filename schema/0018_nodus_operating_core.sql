PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS nodus_clients (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','prospect','inactive')),
 last_contacted_at TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_clients_workspace_idx ON nodus_clients(workspace_id,status,updated_at);
CREATE TABLE IF NOT EXISTS nodus_projects (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES nodus_clients(id) ON DELETE SET NULL, name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('planned','active','blocked','completed','cancelled')),
 due_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_projects_workspace_idx ON nodus_projects(workspace_id,status,updated_at);
CREATE TABLE IF NOT EXISTS nodus_tasks (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES nodus_clients(id) ON DELETE SET NULL, project_id TEXT REFERENCES nodus_projects(id) ON DELETE SET NULL,
 title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','blocked','completed','cancelled')),
 priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
 due_at TEXT NOT NULL DEFAULT '', owner_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_tasks_workspace_idx ON nodus_tasks(workspace_id,status,due_at);
CREATE TABLE IF NOT EXISTS nodus_opportunities (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES nodus_clients(id) ON DELETE SET NULL, title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '', stage TEXT NOT NULL DEFAULT 'new' CHECK(stage IN ('new','qualified','proposal','negotiation','won','lost')),
 value_amount REAL, currency TEXT NOT NULL DEFAULT 'USD', next_step TEXT NOT NULL DEFAULT '',
 last_activity_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_opportunities_workspace_idx ON nodus_opportunities(workspace_id,stage,updated_at);
CREATE TABLE IF NOT EXISTS nodus_recommendations (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 fingerprint TEXT NOT NULL, category TEXT NOT NULL, source_type TEXT NOT NULL, source_id TEXT NOT NULL,
 title TEXT NOT NULL, rationale TEXT NOT NULL, next_action TEXT NOT NULL,
 priority_score INTEGER NOT NULL CHECK(priority_score BETWEEN 0 AND 100),
 verification_status TEXT NOT NULL CHECK(verification_status IN ('verified','rejected')),
 evidence_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','completed','dismissed')),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(workspace_id,fingerprint)
);
CREATE INDEX IF NOT EXISTS nodus_recommendations_workspace_idx ON nodus_recommendations(workspace_id,status,priority_score);
CREATE TABLE IF NOT EXISTS nodus_activity_log (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 actor_account_id TEXT REFERENCES customer_accounts(id) ON DELETE SET NULL, entity_type TEXT NOT NULL,
 entity_id TEXT NOT NULL, action TEXT NOT NULL, detail_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_activity_workspace_idx ON nodus_activity_log(workspace_id,created_at);
