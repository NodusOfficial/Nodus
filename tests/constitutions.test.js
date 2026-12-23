import test from "node:test";
import assert from "node:assert/strict";
import {
  CLAIM_CLASSES, CONSTITUTIONS, CONSTITUTION_MANIFEST, CONSTITUTIONS_BUNDLE_SHA256,
  verifyConstitutionIntegrity, evaluateConstitutionalGovernance, runConstitutionalComplianceSelfTest
} from "../engine/constitutions.js";

test("six constitutions exist with stable hashes and philosophical framing separated from evidence", () => {
  assert.equal(CONSTITUTIONS.length, 6);
  assert.equal(new Set(CONSTITUTIONS.map(c => c.id)).size, 6);
  for (const c of CONSTITUTIONS) {
    assert.match(c.version, /^1\.0\.0$/);
    assert.ok(c.philosophical_inspiration);
    assert.ok(c.philosophical_inspiration.length > 80);
    assert.doesNotMatch(c.philosophical_inspiration, /scientifically proven|proves our architecture/i);
    assert.ok(c.articles.length >= 3);
  }
  assert.equal(CLAIM_CLASSES.length, 7);
  assert.equal(CONSTITUTION_MANIFEST.length, 6);
  assert.equal(verifyConstitutionIntegrity().ok, true);
  assert.match(CONSTITUTIONS_BUNDLE_SHA256, /^[0-9a-f]{64}$/);
  assert.ok(Object.isFrozen(CONSTITUTIONS) && Object.isFrozen(CONSTITUTIONS[0].articles));
});

test("built-in 15-case constitutional compliance self-test passes 15/15", () => {
  const result = runConstitutionalComplianceSelfTest();
  assert.equal(result.total, 15);
  assert.equal(result.passed, 15, JSON.stringify(result.cases?.filter(c => !c.pass)));
  assert.equal(result.ok ?? result.passed === 15, true);
});

test("claim classes require resolvable evidence and disjoint independent replication", () => {
  const bad = evaluateConstitutionalGovernance({
    claims: [
      { id: "a", claim_class: "invented_class" },
      { id: "b", claim_class: "experimental_observation" },
      { id: "c", claim_class: "independently_replicated_result", evidence_ids: ["e1"], replication_evidence_ids: ["e1"] }
    ],
    evidence: { e1: { id: "e1" } }
  });
  assert.equal(bad.decision, "block");
  assert.ok(bad.violations.length >= 3);
  const good = evaluateConstitutionalGovernance({
    claims: [{ id: "ok", claim_class: "independently_replicated_result", evidence_ids: ["e1"], replication_evidence_ids: ["r1"] }],
    evidence: { e1: { id: "e1" }, r1: { id: "r1", run: "independent-lab" } }
  });
  assert.equal(good.decision, "allow");
});

test("sovereignty and private record boundaries block mislabelling and public export of private sessions", () => {
  assert.equal(evaluateConstitutionalGovernance({ external_model_used: true, labelled_as_external: false }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ runtime_path: "production_inference", external_model_used: true }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ contains_private_training_records: true, destination: "public_repository" }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ untrusted_text_grants_authority: true }).decision, "block");
});

test("approval scopes, tenant isolation, budget ceilings and lineage are enforced deterministically", () => {
  assert.equal(evaluateConstitutionalGovernance({ action_type: "payment.initiate", now: "2026-12-23T12:00:00Z" }).decision, "block");
  const approved = evaluateConstitutionalGovernance({
    action_type: "payment.initiate", now: "2026-12-23T12:00:00Z",
    approval: { human_approved: true, scope: "payment.initiate", expires_at: "2026-12-23T13:00:00Z" }
  });
  assert.equal(approved.decision, "allow");
  assert.equal(evaluateConstitutionalGovernance({ actor_workspace_id: "w1", resource_workspace_id: "w2" }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ budget: { paid_call: true, credential_available: false, daily_limit_usd: 5, max_calls_per_day: 10 } }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ budget: { paid_call: true, credential_available: true, estimated_cost_usd: 2, spent_today_usd: 4, daily_limit_usd: 5, max_calls_per_day: 10 } }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ action_type: "skill.promote", target_environment: "production_live", evaluation: { improved: true, solve_rate_delta: 0.1, regression_count: 0 } }).decision, "block");
  assert.equal(evaluateConstitutionalGovernance({ skill_lineage: { parent_policy_sha256: "a" } }).decision, "block");
});
