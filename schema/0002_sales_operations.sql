-- Apply after schema/leads.sql.
ALTER TABLE leads ADD COLUMN sales_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leads_company_idx ON leads(company);
