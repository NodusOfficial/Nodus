import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("briefing reports retain historical external output but do not generate or depend on it", async () => {
  const ui = await read("../workspace.js");
  const worker = await read("../_worker.js");
  const migration = await read("../supabase/migrations/20261217190000_operational_briefing_ai_analysis.sql");
  assert.ok(ui.includes('from("operational_briefing_analyses")'));
  assert.ok(ui.includes("HISTORICAL EXTERNAL OUTPUT"));
  assert.ok(!ui.includes("data-analyse-briefing="));
  assert.ok(!ui.includes('fetch("/api/briefings/analyse"'));
  assert.ok(worker.includes('path==="/api/briefings/analyse"'));
  assert.ok(worker.includes("Third-party model interpretation is retired"));
  assert.ok(!worker.includes("env.AI"));
  assert.ok(!worker.includes("AI.run"));
  assert.ok(migration.includes("enable row level security"));
  assert.ok(migration.includes("private.is_org_member(organization_id)"));
  assert.ok(migration.includes("created_by = (select auth.uid())"));
});
