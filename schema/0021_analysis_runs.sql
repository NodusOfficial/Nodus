CREATE TABLE IF NOT EXISTS nodus_analysis_runs (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES nodus_organizations(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('completed','failed')),
  records_analysed INTEGER NOT NULL DEFAULT 0,
  findings_refreshed INTEGER NOT NULL DEFAULT 0,
  error_message TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_analysis_runs_org_idx ON nodus_analysis_runs(organization_id, completed_at);
