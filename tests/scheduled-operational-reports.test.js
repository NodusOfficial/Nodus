import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("scheduled reporting migration creates tenant-scoped daily and weekly reports", async () => {
  const sql = await read("../supabase/migrations/20261216000004_scheduled_operational_reporting.sql");
  assert.match(sql, /create table if not exists public\\.operational_reports/);
  assert.match(sql, /private\\.is_org_member\\(organization_id\\)/);
  assert.match(sql, /unique \\(organization_id, report_type, period_start\\)/);
  assert.match(sql, /nodus-daily-operational-briefings/);
  assert.match(sql, /nodus-weekly-business-insights/);
  assert.match(sql, /'10 4 \\* \\* \\*'/);
  assert.match(sql, /'20 4 \\* \\* 1'/);
  assert.match(sql, /private\\.refresh_operational_assets/);
  assert.match(sql, /interpretation_limits/);
  assert.match(sql, /Open pipeline value is recorded opportunity value, not a revenue forecast\\./);
});

test("customer workspace exposes generated reports", async () => {
  const ui = await read("../workspace.js");
  const html = await read("../workspace.html");
  const build = await read("../scripts/build-worker.mjs");
  assert.match(ui, /async function reportsPage\\(\\)/);
  assert.match(ui, /from\\("operational_reports"\\)/);
  assert.match(ui, /path===\\"\\/reports\\"/);
  assert.match(html, /data-route=\\"\\/reports\\"/);
  assert.match(build, /\\"\\/reports\\":\\"workspace.html\\"/);
});
