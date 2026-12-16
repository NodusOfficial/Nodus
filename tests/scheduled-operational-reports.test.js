import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("scheduled reporting migration creates tenant-scoped daily and weekly reports", async () => {
  const sql = await read("../supabase/migrations/20261216000004_scheduled_operational_reporting.sql");
  for (const fragment of [
    "create table if not exists public.operational_reports",
    "private.is_org_member(organization_id)",
    "unique (organization_id, report_type, period_start)",
    "nodus-daily-operational-briefings",
    "nodus-weekly-business-insights",
    "private.refresh_operational_assets(r.id, v_cycle_id, null, null)",
    "interpretation_limits",
    "Open pipeline value is recorded opportunity value, not a revenue forecast."
  ]) assert.ok(sql.includes(fragment), "Missing migration contract: " + fragment);
});

test("customer workspace exposes generated reports", async () => {
  const ui = await read("../workspace.js");
  const html = await read("../workspace.html");
  const build = await read("../scripts/build-worker.mjs");
  assert.ok(ui.includes("async function reportsPage()"));
  assert.ok(ui.includes('from("operational_reports")'));
  assert.ok(ui.includes('path==="/reports"'));
  assert.ok(html.includes('data-route="/reports"'));
  assert.ok(build.includes('"/reports":"workspace.html"'));
});
