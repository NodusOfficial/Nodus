-- Capture the business category selected in the public operating brief.
ALTER TABLE leads ADD COLUMN business_type TEXT NOT NULL DEFAULT '';
