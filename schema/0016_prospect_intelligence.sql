-- Structured prospect qualification data captured before a commercial engagement.
-- Existing lead records remain valid; all added fields are optional for legacy rows.
ALTER TABLE leads ADD COLUMN company_website TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN industry TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN current_crm TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN monthly_lead_volume TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN monthly_revenue_range TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN revenue_model TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN products_services TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN lead_sources TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN sales_process TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN average_deal_value TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leads_industry_idx ON leads(industry);
