CREATE TABLE IF NOT EXISTS nodus_business_memory (
  organization_id TEXT PRIMARY KEY REFERENCES nodus_organizations(id) ON DELETE CASCADE,
  company_summary TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  ideal_customer TEXT NOT NULL DEFAULT '',
  delivery_process TEXT NOT NULL DEFAULT '',
  operating_principles TEXT NOT NULL DEFAULT '',
  success_metrics TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
