import test from "node:test";
import assert from "node:assert/strict";
import {
  proposeControlAdjustment,
  evaluateControlOutcome
} from "../engine/cybernetics.js";

test("proposes a proportional adjustment toward the target", () => {
  const result = proposeControlAdjustment({
    target: 100, observed: 60, gain: 0.5, maxStep: 30
  });
  assert.equal(result.error, 40);
  assert.equal(result.adjustment, 20);
  assert.equal(result.proposed_value, 80);
  assert.equal(result.execution, "proposal_only");
});

test("limits the proposed adjustment", () => {
  const result = proposeControlAdjustment({
    target: 100, observed: 0, gain: 0.8, maxStep: 25
  });
  assert.equal(result.adjustment, 25);
  assert.equal(result.saturated, true);
});

test("deadband prevents adjustment for small errors", () => {
  const result = proposeControlAdjustment({
    target: 100, observed: 98, gain: 0.5, maxStep: 10, deadband: 3
  });
  assert.equal(result.adjustment, 0);
  assert.equal(result.within_deadband, true);
});

test("evaluates observed movement without claiming causality", () => {
  const result = evaluateControlOutcome({
    target: 100, baseline: 60, observed: 90, tolerance: 12
  });
  assert.equal(result.improved, true);
  assert.equal(result.within_tolerance, true);
  assert.equal(result.error_reduction, 30);
  assert.equal(result.causal_attribution, "not_established");
});

test("rejects invalid controller parameters", () => {
  assert.throws(() => proposeControlAdjustment({
    target: 10, observed: 2, gain: 1.2, maxStep: 2
  }), /gain/);
  assert.throws(() => proposeControlAdjustment({
    target: 10, observed: 2, maxStep: 0
  }), /maxStep/);
});
