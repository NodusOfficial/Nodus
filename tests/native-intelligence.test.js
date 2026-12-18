import test from "node:test";
import assert from "node:assert/strict";
import { runNativeTask, analyzeNativePipeline } from "../engine/native-intelligence.js";

test("native task engine completes bounded analysis without any model adapter", () => {
  const result = runNativeTask({
    task: "analyze",
    input: "The supplier promised a revised quotation by 2026-12-20. The purchasing team has not received it. No owner is recorded for the follow-up."
  });
  assert.equal(result.mode, "native_deterministic");
  assert.equal(result.boundaries.external_model_used, false);
  assert.equal(result.boundaries.external_sources_used, false);
  assert.equal(result.evidence.commitment_count > 0, true);
  assert.match(result.result, /owner/i);
  assert.match(result.result, /2026-12-20/);
});

test("extract returns only source-derived values", () => {
  const result = runNativeTask({
    task: "extract",
    input: "Owner: Asha Rao. The customer promised payment of INR 45,000 by 2026-12-22."
  });
  assert.match(result.result, /Asha Rao/);
  assert.match(result.result, /INR 45,000/);
  assert.match(result.result, /2026-12-22/);
});

test("summarization preserves source wording and does not invent facts", () => {
  const source = "The launch date is 2027-01-15. The deployment owner is Mira. The support plan is not yet approved.";
  const result = runNativeTask({ task: "summarize", input: source });
  assert.match(result.result, /2027-01-15/);
  assert.match(result.result, /Mira/);
  assert.match(result.result, /not yet approved/);
  assert.doesNotMatch(result.result, /deployment succeeded/i);
});

test("unsupported tasks and empty input fail closed", () => {
  assert.throws(() => runNativeTask({ task: "browse", input: "some material here" }), /Unsupported/);
  assert.throws(() => runNativeTask({ task: "analyze", input: "short" }), /at least 12/);
});

test("pipeline analysis ranks only source-backed operational exceptions", () => {
  const result = analyzeNativePipeline({
    now: "2026-12-18T00:00:00.000Z",
    leads: [
      { id: "a", company: "Aster", status: "proposal", next_follow_up_at: "2026-12-10T00:00:00.000Z", created_at: "2026-11-01T00:00:00.000Z" },
      { id: "b", company: "Beryl", status: "won", created_at: "2026-10-01T00:00:00.000Z" }
    ]
  });
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].lead_id, "a");
  assert.ok(result.findings[0].source_refs.some(ref => ref.field === "next_follow_up_at"));
  assert.equal(result.findings[0].requires_human_review, true);
});
