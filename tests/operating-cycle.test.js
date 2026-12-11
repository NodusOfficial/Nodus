import test from "node:test";
import assert from "node:assert/strict";
import { buildDemoReport } from "../operating-cycle.js";

test("operating cycle runs the production sales engine against a transparent sample", () => {
  const now = new Date("2026-12-11T12:00:00.000Z");
  const report = buildDemoReport(now);
  assert.equal(report.summary.active_leads_reviewed, 4);
  assert.equal(report.summary.proposals, 3);
  assert.equal(report.summary.overdue_follow_ups, 1);
  assert.equal(report.summary.stale_deals, 2);
  assert.equal(report.summary.missing_next_steps, 1);
  assert.deepEqual(report.value_under_review_by_currency, { USD: 85000 });
  assert.equal(report.autonomy.performed_external_actions, false);
  assert.ok(report.proposals.every(item => item.requires_human_approval && item.execution === "internal_task_only"));
});
