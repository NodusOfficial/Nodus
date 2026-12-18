-- Guest evidence is retained as explicitly reported source material.
-- It is never treated as verified merely because it was attached.
ALTER TABLE guest_operational_assets
  ADD COLUMN evidence_json TEXT NOT NULL DEFAULT '[]';
