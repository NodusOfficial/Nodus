PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS nodus_recommendation_feedback (
 id TEXT PRIMARY KEY,
 workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
 recommendation_id TEXT NOT NULL REFERENCES nodus_recommendations(id) ON DELETE CASCADE,
 fingerprint TEXT NOT NULL,
 category TEXT NOT NULL,
 feedback_type TEXT NOT NULL CHECK(feedback_type IN ('completed','not_relevant','incorrect')),
 note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS nodus_recommendation_feedback_workspace_idx
 ON nodus_recommendation_feedback(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS nodus_recommendation_feedback_category_idx
 ON nodus_recommendation_feedback(workspace_id,category,feedback_type,created_at DESC);
