import test from "node:test";
import assert from "node:assert/strict";
import { buildResearchGapReport, RESEARCH_AGENDA } from "../engine/research-planner.js";

test("research gap report distinguishes verified evidence from unimplemented domains", () => {
  const report = buildResearchGapReport({ results: [
    { experiment: "representation-scaling", verified: true, created_at: "2026-12-22T10:00:00.000Z" },
    { experiment: "temporal-context-prediction", verified: false, created_at: "2026-12-22T10:01:00.000Z" }
  ]});
  const representation = report.domains.find(item => item.id === "representation");
  const temporal = report.domains.find(item => item.id === "temporal-modeling");
  const memory = report.domains.find(item => item.id === "memory-retrieval");
  assert.equal(representation.status, "evidence_recorded");
  assert.equal(temporal.status, "requires_investigation");
  assert.equal(memory.status, "untested");
  assert.equal(memory.executable, true);
  assert.ok(report.blocked_gap_count > 0);
  assert.equal(report.policy, "Only registered experiments execute. Missing infrastructure is reported, never simulated.");
});

test("research agenda never marks a missing benchmark as executable", () => {
  const report = buildResearchGapReport();
  assert.equal(report.domains.length, RESEARCH_AGENDA.length);
  assert.ok(report.domains.filter(item => !item.executable).every(item => item.status === "not_implemented"));
});

test("gap report rejects malformed input and invalid timestamps", () => {
  assert.throws(() => buildResearchGapReport({ results: {} }), /results must be an array/);
  assert.throws(() => buildResearchGapReport({ now: "not-a-date" }), /valid date/);
});
