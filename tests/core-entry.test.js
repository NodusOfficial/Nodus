import test from "node:test";
import assert from "node:assert/strict";
import {
  runIndependentOrchestration,
  validateMemoryEntry,
  classifyAction,
  evaluatePermission
} from "../core/index.js";

test("core entry point exposes deterministic orchestration", async () => {
  const result = await runIndependentOrchestration({
    workspaceId: "core-test",
    objective: "Review operations",
    leads: [], invoices: [], payments: [], contracts: [], commitments: [],
    now: "2026-12-20T00:00:00.000Z"
  });
  assert.equal(result.status, "completed");
  assert.equal(result.model_calls, 0);
  assert.equal(result.execution_boundary.external_actions, false);
});

test("unknown action types are denied by the constitutional foundation", () => {
  assert.equal(classifyAction("unregistered.action"), "L3");
  const result = evaluatePermission({type:"unregistered.action"});
  assert.equal(result.decision, "blocked");
  assert.equal(result.constitutional_rule, "unknown_action");
});

test("unverified memory cannot be promoted to fact", () => {
  const result = validateMemoryEntry({
    kind: "fact", source_kind: "ai", subject: "test",
    content: "unverified claim", confidence: 0.5
  });
  assert.equal(result.ok, true);
  assert.notEqual(result.entry.kind, "fact");
});
