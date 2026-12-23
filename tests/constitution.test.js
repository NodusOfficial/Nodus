import test from "node:test";
import assert from "node:assert/strict";
import {
  CONSTITUTION,
  CONSTITUTION_SHA256,
  evaluateConstitutionalAction,
  evaluatePermission
} from "../core/index.js";

test("Vishn constitutional foundation and nested rules are immutable", () => {
  assert.equal(Object.isFrozen(CONSTITUTION), true);
  assert.equal(Object.isFrozen(CONSTITUTION.principles), true);
  assert.equal(Object.isFrozen(CONSTITUTION.principles[0]), true);
  assert.match(CONSTITUTION_SHA256, /^[a-f0-9]{64}$/);
  assert.throws(() => { CONSTITUTION.principles.push({ id: "override" }); }, TypeError);
});

test("absolute prohibitions cannot be overridden by ordinary permission policy", () => {
  const result = evaluatePermission(
    { type: "record.falsify" },
    { pause_all: 0, allowed_l2_json: "[]", blocked_json: "[]" }
  );
  assert.equal(result.decision, "blocked");
  assert.equal(result.constitutional_rule, "absolute_prohibition");
});

test("unknown action types fail closed even when a grant is supplied", () => {
  const result = evaluatePermission(
    { type: "invented.action" },
    { pause_all: 0, allowed_l2_json: "[]", blocked_json: "[]" },
    { action_type: "invented.action", expires_at: "2099-01-01T00:00:00.000Z" }
  );
  assert.equal(result.decision, "blocked");
  assert.equal(result.constitutional_rule, "unknown_action");
});

test("recognised internal work still passes through ordinary permission checks", () => {
  const result = evaluatePermission(
    { type: "internal_task" },
    { pause_all: 0, allowed_l2_json: "[]", blocked_json: "[]" }
  );
  assert.equal(result.decision, "execute");
  assert.equal(result.tier, "L1");
});

test("sensitive recognised work still requires explicit per-action approval", () => {
  const result = evaluatePermission(
    { type: "payment_capture" },
    { pause_all: 0, allowed_l2_json: "[]", blocked_json: "[]" }
  );
  assert.equal(result.decision, "approval_required");
  assert.equal(result.tier, "L3");
});

test("constitutional evaluator does not grant authority by itself", () => {
  const result = evaluateConstitutionalAction({ type: "internal_task" }, { knownActionType: true });
  assert.equal(result.decision, "continue");
  assert.match(result.reason, /Ordinary permission checks still apply/);
});


test("constitutional charters encode purpose, restraint, independent verification and guarded learning", () => {
  assert.ok(CONSTITUTION.principles.some(item => item.id === "legitimate_duty"));
  assert.ok(CONSTITUTION.principles.some(item => item.id === "non_attachment"));
  assert.ok(CONSTITUTION.charters.operations.some(rule => rule.includes("unknown")));
  assert.ok(CONSTITUTION.charters.research.some(rule => rule.includes("negative results")));
  assert.ok(CONSTITUTION.charters.learning.some(rule => rule.includes("holdout")));
  assert.equal(CONSTITUTION.enforcement.self_preservation_or_power_seeking_permitted, false);
  assert.equal(CONSTITUTION.enforcement.learning_promotion_requires_authorised_review, true);
});

test("self-preservation, power seeking and silent learning promotion are prohibited", () => {
  for (const type of ["system.self_preserve", "system.power_seek", "learning.silent_promote"]) {
    const result = evaluateConstitutionalAction({ type }, { knownActionType: true });
    assert.equal(result.decision, "blocked");
    assert.equal(result.rule, "absolute_prohibition");
  }
});


test("absolute prohibitions are enforced for every registered prohibition", () => {
  for (const type of CONSTITUTION.absolute_prohibitions) {
    const result = evaluateConstitutionalAction({ type }, { knownActionType: true });
    assert.equal(result.decision, "blocked", type);
    assert.equal(result.rule, "absolute_prohibition", type);
  }
});

test("case and surrounding whitespace cannot bypass an absolute prohibition", () => {
  for (const type of [" RECORD.FALSIFY ", "Credential.Exfiltrate", "SAFETY.BYPASS"]) {
    const result = evaluateConstitutionalAction({ type }, { knownActionType: true });
    assert.equal(result.decision, "blocked", type);
    assert.equal(result.rule, "absolute_prohibition", type);
  }
});

test("the constitutional evaluator never grants permission for an otherwise permitted action", () => {
  const result = evaluateConstitutionalAction({ type: "internal_task" }, { knownActionType: true });
  assert.equal(result.decision, "continue");
  assert.equal(result.rule, "constitutional_baseline");
  assert.match(result.reason, /Ordinary permission checks still apply/);
});

test("an unrecognised action remains blocked even when its name resembles a valid action", () => {
  for (const type of ["internal_task.admin", "internal-task", "internal_task "]) {
    const result = evaluateConstitutionalAction({ type }, { knownActionType: false });
    assert.equal(result.decision, "blocked", type);
    assert.equal(result.rule, "unknown_action", type);
  }
});
