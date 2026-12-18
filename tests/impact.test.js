import test from "node:test";
import assert from "node:assert/strict";
import { assessCommitmentImpact, measureVerifiedImpact } from "../engine/impact.js";

test("commitment impact score exposes its components and does not call exposure a loss", () => {
  const result = assessCommitmentImpact({
    id: "c-1", status: "active", priority: "high", owner: "",
    deadline: "2026-12-01T00:00:00.000Z", value_amount: 12000, value_currency: "INR"
  }, [{ evidence_type: "source" }], new Date("2026-12-18T00:00:00.000Z"));
  assert.equal(result.review_priority_score, 100);
  assert.equal(result.exposure.classification, "recorded_commitment_value_not_realised_loss");
  assert.equal(result.score_components.overdue_days, 17);
  assert.equal(result.evidence.sufficient_for_review, true);
});

test("missing value and currency are not invented", () => {
  const result = assessCommitmentImpact({ id: "c-2" }, [], new Date("2026-12-18T00:00:00.000Z"));
  assert.equal(result.exposure, null);
  assert.equal(result.evidence.sufficient_for_review, false);
});

test("contradicting evidence raises review priority and requires human review", () => {
  const result = assessCommitmentImpact({ id: "c-3", owner: "A", priority: "low" },
    [{ evidence_type: "contradicting" }], new Date("2026-12-18T00:00:00.000Z"));
  assert.equal(result.score_components.contradiction_points, 25);
  assert.equal(result.requires_human_review, true);
  assert.equal(result.recommendation, "resolve_conflicting_evidence");
});

test("unverified before/after data cannot produce realised benefit", () => {
  const result = measureVerifiedImpact({
    metric_kind: "revenue", baseline_value: 100, observed_value: 150,
    baseline_verified: true, observed_verified: false
  });
  assert.equal(result.status, "unverified");
  assert.equal(result.realised_benefit, null);
});

test("verified revenue improvement is measured without claiming causation", () => {
  const result = measureVerifiedImpact({
    metric_kind: "revenue", baseline_value: 100, observed_value: 150, currency: "INR",
    baseline_verified: true, observed_verified: true,
    baseline_source_ref: "invoice-period-a", observed_source_ref: "invoice-period-b"
  });
  assert.equal(result.realised_benefit.value, 50);
  assert.match(result.attribution, /causation by NODUS has not been established/);
});

test("cost reduction is positive benefit and cost increase is negative", () => {
  const saved = measureVerifiedImpact({
    metric_kind: "cost", baseline_value: 500, observed_value: 400, currency: "INR",
    baseline_verified: true, observed_verified: true,
    baseline_source_ref: "ledger-a", observed_source_ref: "ledger-b"
  });
  assert.equal(saved.realised_benefit.value, 100);
  const worse = measureVerifiedImpact({
    metric_kind: "cost", baseline_value: 400, observed_value: 500, currency: "INR",
    baseline_verified: true, observed_verified: true,
    baseline_source_ref: "ledger-a", observed_source_ref: "ledger-b"
  });
  assert.equal(worse.realised_benefit.value, -100);
});

test("verified measurements require provenance and valid values", () => {
  assert.throws(() => measureVerifiedImpact({
    metric_kind: "hours", baseline_value: -1, observed_value: 2,
    baseline_verified: true, observed_verified: true,
    baseline_source_ref: "a", observed_source_ref: "b"
  }), /non-negative/);
  assert.throws(() => measureVerifiedImpact({
    metric_kind: "revenue", baseline_value: 1, observed_value: 2,
    baseline_verified: true, observed_verified: true, currency: "INR"
  }), /source references/);
});
