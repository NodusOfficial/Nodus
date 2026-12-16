-- Durable, provenance-bound memory extracted from observed public sources.
-- These are source assertions, not independently verified facts.
CREATE TABLE IF NOT EXISTS customer_intelligence_memory (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES customer_intelligence_sources(id) ON DELETE CASCADE,
  source_observation_id TEXT NOT NULL REFERENCES customer_intelligence_observations(id) ON DELETE CASCADE,
  memory_key TEXT NOT NULL,
  claim TEXT NOT NULL,
  evidence_excerpt TEXT NOT NULL,
  source_url TEXT NOT NULL,
  epistemic_status TEXT NOT NULL DEFAULT 'source_asserted'
    CHECK(epistemic_status IN ('source_asserted','verified','disputed','superseded','stale')),
  confidence REAL NOT NULL DEFAULT 0.5 CHECK(confidence >= 0 AND confidence <= 1),
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  UNIQUE(workspace_id,memory_key)
);
CREATE INDEX IF NOT EXISTS customer_intelligence_memory_recent_idx
  ON customer_intelligence_memory(workspace_id,epistemic_status,last_seen_at DESC);
