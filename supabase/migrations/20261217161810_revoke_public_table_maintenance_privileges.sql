-- Remove maintenance-level privileges from browser-facing roles.
-- RLS governs row access; it does not protect TRUNCATE.
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON ALL TABLES IN SCHEMA public
FROM PUBLIC, anon, authenticated;

-- Keep future tables created by the application's migration role least-privileged.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON TABLES
FROM PUBLIC, anon, authenticated;
