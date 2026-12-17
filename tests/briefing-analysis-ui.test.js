import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("daily and weekly reports offer persisted AI interpretation with source citations", async () => {
  const ui = await read("../workspace.js");
  const worker = await read("../_worker.js");
  const migration = await read("../supabase/migrations/20261217190000_operational_briefing_ai_analysis.sql");
  assert.ok(ui.includes('from("operational_briefing_analyses")'));
  assert.ok(ui.includes('data-analyse-briefing='));
  assert.ok(ui.includes('fetch("/api/briefings/analyse"'));
  assert.ok(ui.includes('state.session.access_token'));
  assert.ok(ui.includes("HUMAN REVIEW REQUIRED"));
  assert.ok(worker.includes('path==="/api/briefings/analyse"'));
  assert.ok(worker.includes('validateBriefingAnalysis'));
  assert.ok(worker.includes('Authorization: "Bearer " + token'));
  assert.ok(migration.includes("enable row level security"));
  assert.ok(migration.includes("private.is_org_member(organization_id)"));
  assert.ok(migration.includes("created_by = (select auth.uid())"));
});
