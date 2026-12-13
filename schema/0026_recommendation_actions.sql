PRAGMA foreign_keys = ON;

-- A recommendation can create at most one tracked internal action.
CREATE TABLE IF NOT EXISTS nodus_recommendation_actions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  recommendation_id TEXT NOT NULL REFERENCES nodus_recommendations(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES nodus_tasks(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK(action_type IN ('create_task')),
  status TEXT NOT NULL CHECK(status IN ('created','completed','cancelled')),
  created_at TEXT NOT NULL,
  UNIQUE(workspace_id, recommendation_id),
  UNIQUE(task_id)
);
CREATE INDEX IF NOT EXISTS nodus_recommendation_actions_workspace_idx
  ON nodus_recommendation_actions(workspace_id, created_at DESC);
