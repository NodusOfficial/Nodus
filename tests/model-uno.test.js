import test from "node:test";
import assert from "node:assert/strict";
import { runModelUno, MODEL_UNO_VERSION } from "../engine/model-uno.js";

const now = "2026-12-17T12:00:00.000Z";
const lead = {
  id: "lead-uno-1",
  name: "Northstar Supply",
  stage: "proposal",
  created_at: "2026-11-01T00:00:00.000Z",
  next_follow_up_at: "2026-12-10T00:00:00.000Z",
  next_action: "Confirm proposal review"
};

test("Model Uno runs its canonical business review without external model inference", () => {
  const result = runModelUno({
    workspaceId: "workspace-uno",
    objective: "Review overdue follow-ups",
    leads: [lead],
    activities: [],
    now
  });
  assert.equal(result.model_uno.name, "NODUS Model Uno");
  assert.equal(result.model_uno.version, MODEL_UNO_VERSION);
  assert.equal(result.model_uno.independence.canonical_decisions_require_external_language_model, false);
  assert.equal(result.model_uno.independence.external_model_inference_used, false);
  assert.equal(result.model_uno.authority.external_actions_performed, false);
  assert.equal(result.model_uno.authority.human_approval_required, true);
  assert.equal(result.model_uno.decision.verified_count, 1);
  assert.equal(result.model_uno.decision.actions[0].decision_state, "proposed_not_executed");
});

test("Model Uno withholds conclusions when source records are absent", () => {
  const result = runModelUno({ workspaceId: "workspace-uno", leads: [], activities: [], now });
  assert.equal(result.model_uno.status, "insufficient_data");
  assert.equal(result.model_uno.evidence_state, "insufficient");
  assert.equal(result.model_uno.decision.actions.length, 0);
  assert.equal(result.model_uno.decision.verified_count, 0);
});

test("Model Uno declares its limits instead of claiming general intelligence", () => {
  const result = runModelUno({ workspaceId: "workspace-uno", leads: [], activities: [], now });
  assert.ok(result.model_uno.limitations.some(item => item.includes("supported business domains")));
  assert.equal(result.model_uno.independence.neural_network_training_performed, false);
  assert.equal(result.model_uno.independence.autonomous_self_modification_enabled, false);
});

test("Model Uno rejects missing workspace identity and malformed inputs", () => {
  assert.throws(() => runModelUno({ leads: [] }), /authenticated workspace identity/);
  assert.throws(() => runModelUno({ workspaceId: "workspace-uno", leads: {} }), /leads and activities arrays/);
});
