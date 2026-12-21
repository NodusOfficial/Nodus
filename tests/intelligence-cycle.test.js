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
