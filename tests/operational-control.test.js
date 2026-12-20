import test from "node:test";
import assert from "node:assert/strict";
import { evaluateOperationalControls } from "../engine/operational-control.js";

test("ranks out-of-tolerance signals using impact, confidence, deviation and effort", () => {
  const result = evaluateOperationalControls({ metrics: [
    { id: "late-payments", target: 100, observed: 60, direction: "at_least", impact: 2, confidence: 0.9, effort: 1, gain: 0.5, max_step: 30 },
    { id: "stock", target: 50, observed: 45, direction: "at_least", impact: 1, confidence: 1, effort: 1 }
  ] });
  assert.equal(result.signals_with_deviation, 2);
  assert.equal(result.proposals[0].metric_id, "late-payments");
  assert.equal(result.proposals[0].proposed_correction, 20);
  assert.equal(result.execution_boundary.external_actions, false);
});

test("respects tolerance and at-most direction", () => {
  const result = evaluateOperationalControls({ metrics: [
    { id: "within-band", target: 100, observed: 98, tolerance: 3 },
    { id: "overdue-count", target: 10, observed: 18, direction: "at_most", tolerance: 2, gain: 0.5, max_step: 5 }
  ] });
  assert.equal(result.proposals.find(p => p.metric_id === "within-band").status, "within_tolerance");
  assert.equal(result.proposals.find(p => p.metric_id === "overdue-count").proposed_correction, 3);
});

test("rejects malformed or unsafe control parameters", () => {
  assert.throws(() => evaluateOperationalControls({ metrics: [{ id: "x", target: 2, observed: 1, confidence: 2 }] }), /confidence/);
  assert.throws(() => evaluateOperationalControls({ metrics: [{ target: 2, observed: 1 }] }), /id is required/);
});

test("applies proposal limit without losing total signal counts", () => {
  const result = evaluateOperationalControls({ max_proposals: 1, metrics: [
    { id: "a", target: 10, observed: 0 },
    { id: "b", target: 10, observed: 1 }
  ] });
  assert.equal(result.proposals.length, 1);
  assert.equal(result.omitted_proposals, 1);
  assert.equal(result.signals_received, 2);
});
