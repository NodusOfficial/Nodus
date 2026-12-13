import test from "node:test";
import assert from "node:assert/strict";
import { isCustomerActivityType, CUSTOMER_ACTIVITY_TYPES } from "../engine/activity-evidence.js";

test("recognises only explicit customer interaction event types", () => {
  for (const type of CUSTOMER_ACTIVITY_TYPES) assert.equal(isCustomerActivityType(type), true, type);
});

test("does not treat administrative, internal or unknown events as customer contact", () => {
  for (const type of ["lead_created", "opportunity_updated", "task_created", "task_completed", "agent_run", "note", "email", "unknown", ""]) {
    assert.equal(isCustomerActivityType(type), false, type);
  }
});

test("normalises case and whitespace without widening the allowlist", () => {
  assert.equal(isCustomerActivityType(" CUSTOMER_CALL "), true);
  assert.equal(isCustomerActivityType("customer_note"), false);
  assert.equal(isCustomerActivityType(null), false);
});
