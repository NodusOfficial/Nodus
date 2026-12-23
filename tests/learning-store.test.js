import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LearningStore, MemoryBackend, FileBackend } from "../engine/learning/store.js";

test("hash-chained event store replays identically and detects tampering", () => {
  const backend = new MemoryBackend();
  const s1 = new LearningStore(backend);
  s1.upsertTeacher({ id: "t1", label: "Teacher One", kind: "anthropic_messages", model: "m1" });
  s1.updateTeacherStats("t1", { accepted_improvements: 2, holdout_delta_sum: 0.25 });
  s1.saveSession({ id: "ses_1", teacher: { id: "t1" }, status: "completed_improved" });
  s1.commitPolicy({ ...s1.getPolicy(), version: 1 }, { version: 1, policy_sha256: "abc", parent_policy_sha256: "p0", teacher_id: "t1" });
  const s2 = new LearningStore(backend);
  assert.equal(s2.state.teachers.t1.accepted_improvements, 2);
  assert.equal(s2.state.teachers.t1.sessions, 1);
  assert.equal(s2.state.active_policy.version, 1);
  assert.equal(s2.state.policy_versions.at(-1).policy_snapshot.version, 1);
  assert.deepEqual(s2.getSession("ses_1").id, "ses_1");
  assert.equal(s2.verifyChain().ok, true);

  backend.rows[1].data.patch.accepted_improvements = 999;
  assert.throws(() => new LearningStore(backend), /integrity failure/);
});

test("FileBackend persists events privately with 0600 file and 0700 directory permissions", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vishn-store-test-"));
  try {
    const fb = new FileBackend(path.join(dir, "private-data"));
    const store = new LearningStore(fb);
    store.saveObjective({ id: "obj1", domain: "affine_order", status: "open", reason: "test" });
    const modeDir = fs.statSync(path.join(dir, "private-data")).mode & 0o777;
    const modeFile = fs.statSync(path.join(dir, "private-data", "learning-events.jsonl")).mode & 0o777;
    assert.equal(modeDir, 0o700);
    assert.equal(modeFile, 0o600);
    const replayed = new LearningStore(new FileBackend(path.join(dir, "private-data")));
    assert.equal(replayed.state.objectives.length, 1);
    assert.equal(replayed.verifyChain().ok, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("budget ledger reconciles reservations with actual spend and conservatively charges uncertain timeouts", () => {
  const now = "2026-12-23T12:00:00.000Z";
  const store = new LearningStore(new MemoryBackend(), { clock: () => new Date(now) });
  store.upsertBudgetEntry({ id: "r1", kind: "reserved", at: now, estimated_cost_usd: 0.5 });
  let b = store.getBudgetSummary(now);
  assert.equal(b.outstanding_reserved_usd, 0.5);
  assert.equal(b.spent_today_usd, 0);
  store.upsertBudgetEntry({ id: "r1a", reservation_id: "r1", kind: "reconciled", at: now, cost_usd: 0.02, input_tokens: 100, output_tokens: 50 });
  b = store.getBudgetSummary(now);
  assert.equal(b.outstanding_reserved_usd, 0);
  assert.ok(Math.abs(b.spent_today_usd - 0.02) < 1e-12);
  assert.equal(b.calls_today, 1);
  store.upsertBudgetEntry({ id: "r2", kind: "reserved", at: now, estimated_cost_usd: 0.5 });
  store.upsertBudgetEntry({ id: "r2f", reservation_id: "r2", kind: "reconciled", at: now, cost_usd: 0.5, billing_uncertain: true });
  assert.ok(Math.abs(store.getBudgetSummary(now).total_cost_usd - 0.52) < 1e-12);
});

test("public summary exposes aggregate progress only, never private session text", () => {
  const store = new LearningStore();
  store.saveSession({ id: "s1", teacher: { id: "human_operator" }, status: "completed_improved", raw_private: "SECRET_TRANSCRIPT_TEXT" });
  const pub = store.publicSummary();
  assert.equal(pub.sessions_total, 1);
  assert.equal(pub.private_records_included, false);
  assert.ok(!JSON.stringify(pub).includes("SECRET_TRANSCRIPT_TEXT"));
});
