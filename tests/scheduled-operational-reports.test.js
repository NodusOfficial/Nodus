import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("legacy briefing implementation is retained internally while public routes stay open", async () => {
  const ui = await read("../workspace.js");
  const html = await read("../workspace.html");
  const build = await read("../scripts/build-worker.mjs");
  const worker = await read("../_worker.js");
  assert.ok(ui.includes("async function reportsPage(periodType=null)"));
  assert.ok(ui.includes('from("operational_briefings")'));
  assert.ok(ui.includes('path==="/daily-briefings"'));
  assert.ok(ui.includes('path==="/weekly-reports"'));
  assert.ok(ui.includes('reportsPage("daily")'));
  assert.ok(ui.includes('reportsPage("weekly")'));
  assert.ok(ui.includes('eq("period_type",periodType)'));
  assert.ok(ui.includes("what_changed"));
  assert.ok(ui.includes("outcomes_occurred"));
  assert.ok(ui.includes("Events in period"));
  assert.ok(ui.includes("Commitments in workspace"));
  assert.ok(ui.includes("Tasks in workspace"));
  assert.ok(ui.includes("Opportunities in workspace"));
  assert.ok(!html.includes('data-route="/daily-briefings"'));
  assert.ok(!html.includes('data-route="/weekly-reports"'));
  assert.ok(build.includes('"/daily-briefings":"workspace.html"'));
  assert.ok(build.includes('"/weekly-reports":"workspace.html"'));
  assert.ok(worker.includes('"/daily-briefings":"workspace.html"'));
  assert.ok(worker.includes('"/weekly-reports":"workspace.html"'));
});

test("weekly briefing schedule is independently registered for Monday UTC", async () => {
  const migration = await read("../supabase/migrations/20261217183000_schedule_weekly_operational_briefings.sql");
  assert.match(migration, /cron\.schedule\(/);
  assert.match(migration, /'nodus-weekly-briefing'/);
  assert.match(migration, /'30 2 \* \* 1'/);
  assert.match(migration, /private\.refresh_operational_briefings\(\)/);
});

test("scheduled intelligence cycles refresh all five persistent operational assets", async () => {
  const migration = await read("../supabase/migrations/20261217145800_refresh_assets_after_scheduled_cycles.sql");
  assert.match(migration, /private\.run_nodus_cycle\(r\.id,'scheduled'\)/);
  assert.match(migration, /v_cycle_id := \(v_cycle_result->>'cycle_id'\)::uuid/);
  assert.match(migration, /private\.refresh_operational_assets\(r\.id,v_cycle_id,null,null\)/);
  assert.match(migration, /scheduled_analysis_enabled=true/);
  assert.match(migration, /o\.access_status<>'suspended'/);
});

test("weekly reports compare consecutive full weeks and disclose interpretation limits",async()=>{
 const migration=await read("../supabase/migrations/20261217150300_weekly_briefing_period_comparisons.sql");
 const ui=await read("../workspace.js");
 assert.match(migration,/private\.refresh_weekly_briefing_comparisons/);
 assert.match(migration,/'nodus-weekly-comparison'/);
 assert.match(migration,/'40 2 \* \* 1'/);
 assert.match(migration,/'period_comparison'/);
 assert.match(migration,/'verified_outcomes'/);
 assert.match(migration,/'missed_commitments'/);
 assert.match(migration,/interpretation_limits/);
 assert.match(ui,/Week-over-week comparison/);
 assert.match(ui,/comparisonMarkup/);
 assert.match(ui,/period_comparison/);
});
