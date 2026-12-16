import test from "node:test";
import assert from "node:assert/strict";
import { buildExperienceLearning } from "../engine/experience-learning.js";

const leads = [
  { id: "a1", source: "Partner" }, { id: "a2", source: "Partner" },
  { id: "a3", source: "Partner" }, { id: "a4", source: "Partner" },
  { id: "a5", source: "Partner" }, { id: "b1", source: "Cold outbound" },
  { id: "b2", source: "Cold outbound" }, { id: "b3", source: "Cold outbound" },
  { id: "b4", source: "Cold outbound" }, { id: "b5", source: "Cold outbound" }
];
const verified = [
  ...["won", "won", "won", "won", "won"].map((outcome_type, i) => ({
    lead_id: "a" + (i + 1), outcome_type, verification_status: "source_verified"
  })),
  ...["lost", "lost", "lost", "lost", "lost"].map((outcome_type, i) => ({
    lead_id: "b" + (i + 1), outcome_type, verification_status: "source_verified"
  }))
];

test("learns only from source-verified outcomes and identifies separated cohort signals", () => {
  const result = buildExperienceLearning({
    leads,
    outcomes: [...verified,
      { lead_id: "a1", outcome_type: "lost", verification_status: "operator_recorded" },
      { lead_id: "a2", outcome_type: "won", verification_status: "disputed" }
    ],
    now: new Date("2026-12-16T12:00:00.000Z")
  });
  assert.equal(result.overall.verified_outcomes, 10);
  assert.equal(result.feedback_quality.operator_recorded_excluded, 1);
  assert.equal(result.feedback_quality.disputed_excluded, 1);
  assert.equal(result.learned_insights.length, 2);
  assert.equal(result.learned_insights[0].source, "cold outbound");
  assert.equal(result.guardrails.automatic_strategy_mutation, false);
});

test("does not turn small samples into confident recommendations", () => {
  const result = buildExperienceLearning({
    leads: [{ id: "x", source: "referral" }],
    outcomes: [{ lead_id: "x", outcome_type: "won", verification_status: "source_verified" }]
  });
  assert.equal(result.learned_insights.length, 0);
  assert.equal(result.source_patterns[0].evidence_status, "insufficient_sample");
  assert.equal(result.source_patterns[0].comparison_to_workspace, "insufficient_evidence");
});

test("operator-reported and disputed outcomes never alter learned rates", () => {
  const base = buildExperienceLearning({ leads, outcomes: verified });
  const noisy = buildExperienceLearning({
    leads,
    outcomes: [...verified,
      ...Array.from({ length: 30 }, () => ({ lead_id: "a1", outcome_type: "won", verification_status: "operator_recorded" })),
      ...Array.from({ length: 30 }, () => ({ lead_id: "b1", outcome_type: "won", verification_status: "disputed" }))
    ]
  });
  assert.deepEqual(noisy.overall, base.overall);
  assert.deepEqual(noisy.source_patterns, base.source_patterns);
  assert.equal(noisy.feedback_quality.operator_recorded_excluded, 30);
  assert.equal(noisy.feedback_quality.disputed_excluded, 30);
});

test("rejects malformed inputs and timestamps", () => {
  assert.throws(() => buildExperienceLearning({ leads: {}, outcomes: [] }), /arrays/);
  assert.throws(() => buildExperienceLearning({ leads: [], outcomes: [], now: "not-a-date" }), /timestamp/);
});
