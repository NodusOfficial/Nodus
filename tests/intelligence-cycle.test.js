import test from "node:test";
import assert from "node:assert/strict";
import { runIntelligenceCycle } from "../engine/intelligence-cycle.js";

const base = {
  workspace_id: "workspace-a",
  objective: "Resolve overdue customer commitments",
  now: "2026-12-21T12:00:00.000Z",
  evidence: [{ ref: "mail:1", source: "operator_import", observed_at: "2026-12-20T09:00:00.000Z", value: "Customer requested an update." }],
  commitments: [{ id: "c-1", title: "Send customer update", due_at: "2026-12-19T12:00:00.000Z", status: "open", impact: 0.9, confidence: 0.95, evidence_refs: ["mail:1"] }]
};

test("shared intelligence selects only evidence-grounded overdue commitments", async () => {
  const result = await runIntelligenceCycle(base);
  assert.equal(result.mode, "model_free");
  assert.equal(result.status, "work_selected");
  assert.equal(result.decision.selected.length, 1);
  assert.deepEqual(result.decision.selected[0].evidence_refs, ["mail:1"]);
  assert.equal(result.work[0].status, "no_specialist");
});

test("missing evidence cannot create a candidate", async () => {
  const result = await runIntelligenceCycle({
    ...base,
    commitments: [{ ...base.commitments[0], evidence_refs: ["missing:1"] }]
  });
  assert.equal(result.status, "no_action_warranted");
  assert.equal(result.decision.candidate_count, 0);
});

test("execution is not complete until specialist verification succeeds", async () => {
  const specialist = {
    capability: "commitment_review",
    async run() { return { checked: true }; },
    async verify() { return { verified: false, reason: "No authoritative postcondition." }; }
  };
  const result = await runIntelligenceCycle({ ...base, execute: true }, { specialists: [specialist] });
  assert.equal(result.work[0].status, "failed_verification");
  const permitted = await runIntelligenceCycle({
    ...base, execute: true, policy: { autonomy_tier: "L3", allow_actions: ["commitment.review"], max_actions: 1 }
  }, { specialists: [specialist] });
  assert.notEqual(permitted.work[0].status, "verified");
});

test("invalid objective and workspace scope are rejected", async () => {
  await assert.rejects(() => runIntelligenceCycle({ ...base, workspace_id: "" }), /workspace_id/);
  await assert.rejects(() => runIntelligenceCycle({ ...base, objective: "" }), /objective/);
});

test("mathematical assessment uses only verified outcomes to update Bayesian reliability", async () => {
  const result = await runIntelligenceCycle({
    ...base,
    outcome_history: [
      { action_type: "commitment.review", verified: true, success: true },
      { action_type: "commitment.review", verified: true, success: true },
      { action_type: "commitment.review", verified: true, success: false },
      { action_type: "commitment.review", verified: false, success: false }
    ],
    hypotheses: [
      { id: "payment_delay", prior: 0.5 },
      { id: "customer_dispute", prior: 0.5 }
    ],
    hypothesis_observations: [
      { likelihoods: { payment_delay: 0.8, customer_dispute: 0.2 } }
    ]
  });
  const math = result.decision.mathematical_assessment;
  assert.equal(math.method, "bayesian_outcome_estimation_plus_constrained_portfolio_optimisation");
  assert.equal(math.ranked_options[0].posterior.verified_successes, 2);
  assert.equal(math.ranked_options[0].posterior.verified_failures, 1);
  assert.equal(math.ranked_options[0].posterior.effective_sample_size, 3);
  assert.equal(math.optimisation_benchmark.quantum_hardware_used, false);
  assert.equal(math.optimisation_benchmark.simulated_annealing_method, "classical_simulated_annealing");
  assert.ok(math.hypotheses.information_gain_bits > 0);
});

test("mathematical assessment does not let unverified outcomes influence reliability", async () => {
  const result = await runIntelligenceCycle({
    ...base,
    outcome_history: [
      { action_type: "commitment.review", verified: false, success: true, weight: 1 }
    ]
  });
  assert.equal(result.decision.mathematical_assessment.ranked_options[0].posterior.effective_sample_size, 0);
});
