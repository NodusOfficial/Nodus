-- Public-source observations are evidence, not instructions. URLs originate from
-- customer business profiles and are fetched only over bounded HTTPS requests.
CREATE TABLE IF NOT EXISTS customer_intelligence_sources (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK(source_type IN ('business_website','customer_approved_public_source')),
  source_url TEXT NOT NULL,
  hostname TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  last_checked_at TEXT NOT NULL DEFAULT '',
  last_content_hash TEXT NOT NULL DEFAULT '',
  etag TEXT NOT NULL DEFAULT '',
  last_modified TEXT NOT NULL DEFAULT '',
  last_status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(workspace_id,source_url)
);
CREATE INDEX IF NOT EXISTS customer_intelligence_sources_due_idx
  ON customer_intelligence_sources(workspace_id,enabled,last_checked_at);
CREATE TABLE IF NOT EXISTS customer_intelligence_observations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES customer_intelligence_sources(id) ON DELETE CASCADE,
  observed_at TEXT NOT NULL,
  observation_type TEXT NOT NULL CHECK(observation_type IN ('baseline','content_changed')),
  content_hash TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL,
  content_length INTEGER NOT NULL DEFAULT 0,
  http_status INTEGER NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  analysis_status TEXT NOT NULL DEFAULT 'pending' CHECK(analysis_status IN ('pending','completed','failed')),
  analysed_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS customer_intelligence_observations_recent_idx
  ON customer_intelligence_observations(workspace_id,observed_at DESC);
CREATE INDEX IF NOT EXISTS customer_intelligence_observations_source_idx
  ON customer_intelligence_observations(workspace_id,source_id,observed_at DESC);
