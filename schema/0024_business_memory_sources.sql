PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS nodus_interactions (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES nodus_clients(id) ON DELETE SET NULL,
 opportunity_id TEXT REFERENCES nodus_opportunities(id) ON DELETE SET NULL,
 title TEXT NOT NULL,
 channel TEXT NOT NULL DEFAULT 'other' CHECK(channel IN ('email','call','meeting','whatsapp','other')),
 direction TEXT NOT NULL DEFAULT 'internal' CHECK(direction IN ('inbound','outbound','internal')),
 occurred_at TEXT NOT NULL DEFAULT '',
 summary TEXT NOT NULL,
 outcome TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_interactions_workspace_idx ON nodus_interactions(workspace_id,occurred_at DESC);
CREATE INDEX IF NOT EXISTS nodus_interactions_client_idx ON nodus_interactions(workspace_id,client_id,occurred_at DESC);
CREATE TABLE IF NOT EXISTS nodus_documents (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 client_id TEXT REFERENCES nodus_clients(id) ON DELETE SET NULL,
 project_id TEXT REFERENCES nodus_projects(id) ON DELETE SET NULL,
 title TEXT NOT NULL,
 document_type TEXT NOT NULL DEFAULT 'note',
 content_text TEXT NOT NULL,
 source_name TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_documents_workspace_idx ON nodus_documents(workspace_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS nodus_documents_client_idx ON nodus_documents(workspace_id,client_id,updated_at DESC);
