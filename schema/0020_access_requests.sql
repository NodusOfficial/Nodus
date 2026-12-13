CREATE TABLE IF NOT EXISTS nodus_access_requests (
 id TEXT PRIMARY KEY,name TEXT NOT NULL,company TEXT NOT NULL,email TEXT NOT NULL,
 website TEXT NOT NULL DEFAULT '',industry TEXT NOT NULL DEFAULT '',business_type TEXT NOT NULL DEFAULT '',
 team_size TEXT NOT NULL DEFAULT '',tools TEXT NOT NULL DEFAULT '',current_process TEXT NOT NULL DEFAULT '',
 challenge TEXT NOT NULL,audit_json TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined')),
 created_at TEXT NOT NULL,updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_access_requests_status_idx ON nodus_access_requests(status,created_at);
CREATE INDEX IF NOT EXISTS nodus_access_requests_email_idx ON nodus_access_requests(email,created_at);
