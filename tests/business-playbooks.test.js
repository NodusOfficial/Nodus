import test from "node:test";
import assert from "node:assert/strict";
import { buildBusinessPlaybook } from "../engine/business-playbooks.js";

const cases = [
  ["business_work_assessment", "Business objective review", "The source that establishes the current situation"],
  ["customer_renewal_management", "Customer renewal review", "Current signed contract or order form"],
  ["proposal_follow_through", "Proposal follow-through", "The exact proposal version sent"],
  ["delivery_commitment_management", "Delivery commitment review", "Signed statement of work or approved scope"],
  ["operational_process", "Operating process review", "Current approved procedure or policy"]
];

test("operational categories produce distinct structured plans without model inference", () => {
  const titles = new Set();
  for (const [type, title, evidence] of cases) {
    const plan = buildBusinessPlaybook(type);
    assert.equal(plan.schema_version, 1);
    assert.equal(plan.asset_type, type);
    assert.equal(plan.title, title);
    assert.equal(plan.state, "proposed");
    assert.equal(plan.readiness, "awaiting_source_material");
    assert.ok(plan.required_evidence.includes(evidence));
    assert.ok(plan.steps.length >= 3);
    assert.ok(plan.steps.every(step => step.authorization === "guest_internal_review_only"));
    assert.ok(plan.steps.every(step => step.external_action === false));
    assert.ok(plan.steps.every(step => step.status === "awaiting_source_material"));
    assert.match(plan.authorization_boundary, /no business action has executed|has not executed/i);
    titles.add(plan.title);
  }
  assert.equal(titles.size, cases.length);
});

test("attached evidence requires source review and never verifies itself", () => {
  const plan = buildBusinessPlaybook("customer_renewal_management", { evidenceCount: 1 });
  assert.equal(plan.readiness, "source_review_required");
  assert.ok(plan.steps.every(step => step.status === "ready_for_source_review"));
  assert.ok(plan.steps.every(step => step.external_action === false));
});

test("unsupported categories and invalid evidence counts fail closed", () => {
  assert.throws(() => buildBusinessPlaybook("unknown"), /Unsupported operational work category/);
  assert.throws(() => buildBusinessPlaybook("operational_process", { evidenceCount: -1 }), /outside the supported range/);
  assert.throws(() => buildBusinessPlaybook("operational_process", { evidenceCount: 1.5 }), /outside the supported range/);
});
