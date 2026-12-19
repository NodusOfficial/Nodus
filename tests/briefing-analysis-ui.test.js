import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("legacy model-based briefing analysis is disabled while persisted briefings remain available", async () => {
  const ui = await read("../workspace.js");
  const worker = await read("../_worker.js");
  const migration = await read("../supabase/migrations/20261217190000_operational_briefing_ai_analysis.sql");
  const wrangler = await read("../wrangler.toml");
  assert.ok(ui.includes('from("operational_briefing_analyses")'));
  assert.ok(ui.includes('button.disabled=true'));
  assert.ok(ui.includes("External model analysis disabled"));
  assert.ok(ui.includes("HUMAN REVIEW REQUIRED"));
  assert.ok(!ui.includes('fetch("/api/briefings/analyse"'));
  assert.ok(worker.includes('"/api/briefings/analyse"'));
  assert.ok(worker.includes("EXTERNAL_MODEL_INFERENCE_RETIRED"));
  assert.ok(!worker.includes("briefingAnalysisPrompt"));
  assert.ok(migration.includes("enable row level security"));
  assert.ok(migration.includes("private.is_org_member(organization_id)"));
  assert.ok(migration.includes("created_by = (select auth.uid())"));
  assert.doesNotMatch(wrangler,/^\[ai\]/m);
});
