-- Customer identity, paid workspace access and support workflow.
-- Apply after migrations 0001–0009. Existing founder records remain outside customer workspaces.
CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  workspace_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customer_workspaces (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE REFERENCES customer_accounts(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customer_invitations (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  accepted_at TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'founder',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_invitations_email_idx ON customer_invitations(email,created_at);
CREATE TABLE IF NOT EXISTS customer_sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_sessions_account_idx ON customer_sessions(account_id,expires_at);
CREATE TABLE IF NOT EXISTS customer_requests (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_requests_workspace_idx ON customer_requests(workspace_id,created_at);
CREATE TABLE IF NOT EXISTS customer_updates (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  update_type TEXT NOT NULL DEFAULT 'delivery' CHECK(update_type IN ('delivery','analysis','milestone','message')),
  created_by TEXT NOT NULL DEFAULT 'founder',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_updates_workspace_idx ON customer_updates(workspace_id,created_at);
