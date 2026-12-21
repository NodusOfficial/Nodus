import test from "node:test";
import assert from "node:assert/strict";
import { proposeSafeAdaptation } from "../engine/adaptation.js";

function rows(n, success, score) {
  return Array.from({ length: n }, (_, i) => ({
    verified: true, attribution: "direct", success,
    priority_score: score, evidence_ref: "evidence:" + success + ":" + i
  }));
}

test("adaptation refuses small or unverified histories", () => {
  const result = proposeSafeAdaptation({
    current_policy: { version: "3", priority_threshold: 0.5 },
    outcome_history: rows(3, true, 0.8),
    holdout_history: rows(20, true, 0.8),
    min_samples: 10
  });
  assert.equal(result.status, "insufficient_evidence");
  assert.equal(result.live_policy_changed, false);
});

test("candidate is evaluated on holdout and never changes live policy", () => {
  const training = [...rows(20, true, 0.9), ...rows(20, false, 0.2)];
  const holdout = [...rows(20, true, 0.9), ...rows(20, false, 0.2)];
  const result = proposeSafeAdaptation({
    current_policy: { version: "3", priority_threshold: 0.95 },
    outcome_history: training,
    holdout_history: holdout,
    min_samples: 10,
    max_step: 0.2,
    required_holdout_gain: 0.01
  });
  assert.equal(result.status, "candidate_passed_holdout");
  assert.equal(result.live_policy_changed, false);
  assert.notEqual(result.candidate_policy.priority_threshold, 0.95);
});

test("unverified or non-attributable outcomes are excluded", () => {
  const bad = [...rows(20, true, 0.9), ...rows(20, false, 0.2)].map(row => ({ ...row, verified: false }));
  const result = proposeSafeAdaptation({
    current_policy: { priority_threshold: 0.5 },
    outcome_history: bad,
    holdout_history: bad,
    min_samples: 10
  });
  assert.equal(result.training_samples, 0);
  assert.equal(result.status, "insufficient_evidence");
});
