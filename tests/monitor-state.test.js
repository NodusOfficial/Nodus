import test from "node:test";
import assert from "node:assert/strict";
import { compareMonitorRuns, createMonitorBriefing } from "../engine/monitor-state.js";

const op = (id, summary = "Review invoice") => ({
  id, finding_title: "Overdue invoice " + id, finding_summary: summary,
  category: "overdue_receivable", priority_score: 70, severity: "high",
  proposed_resolution: "Review the source records", inputs: [{ record_type: "invoice", record_id: id }]
});

test("detects new, changed and no-longer-detected operations without claiming resolution", () => {
  const events = compareMonitorRuns([op("a"), op("b")], [op("b", "Updated evidence"), op("c")]);
  assert.deepEqual(events.map(item => item.type), ["new_operation", "operation_changed", "no_longer_detected"]);
  const missing = events.find(item => item.type === "no_longer_detected");
  assert.match(missing.note, /not been independently verified/);
});

test("identical snapshots produce no events", () => {
  assert.deepEqual(compareMonitorRuns([op("a")], [op("a")]), []);
});

test("rejects non-array snapshots", () => {
  assert.throws(() => compareMonitorRuns({}, []), /arrays/);
});

test("briefing separates active operations from verified outcomes", () => {
  const report = {
    workspace_id: "test",
    operations: [op("a"), { ...op("b"), severity: "critical" }],
    business_state: { source_counts: { invoices: 2, payments: 0, contracts: 0, commitments: 0 } },
    execution_boundary: { external_actions_executed: false, financial_records_mutated: false }
  };
  const briefing = createMonitorBriefing(report, [{ type: "new_operation" }], "2026-12-20T12:00:00.000Z");
  assert.equal(briefing.active_operation_count, 2);
  assert.equal(briefing.by_severity.high, 1);
  assert.equal(briefing.by_severity.critical, 1);
  assert.equal(briefing.new_operations, 1);
  assert.equal(briefing.business_outcomes_verified, 0);
});
