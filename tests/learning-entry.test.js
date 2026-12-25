import test from "node:test";
import assert from "node:assert/strict";
import {
  TrainingEngine,
  TRAINING_CYCLE_STAGES,
  MANUAL_TEACHER_ID,
  LearningStore,
  MemoryBackend,
  TeacherProvider,
  DEFAULT_TEACHER_PROFILES,
  buildSessionInspection,
  summarizeSessionForList
} from "../core/index.js";

test("stable core entry point exposes the isolated learning laboratory", () => {
  assert.equal(typeof TrainingEngine, "function");
  assert.equal(typeof LearningStore, "function");
  assert.equal(typeof MemoryBackend, "function");
  assert.equal(typeof TeacherProvider, "function");
  assert.equal(DEFAULT_TEACHER_PROFILES.length, 2);
  assert.deepEqual(TRAINING_CYCLE_STAGES, [
    "assess", "teach", "question", "implement", "test", "evaluate", "consolidate", "reassess"
  ]);
});

test("learning engine starts with honest manual intake and an auditable store", () => {
  const store = new LearningStore(new MemoryBackend());
  const engine = new TrainingEngine({ store });
  const status = engine.getStatus();
  assert.equal(status.manual_lesson_intake_available, true);
  assert.equal(status.teachers[0].id, MANUAL_TEACHER_ID);
  assert.equal(status.teachers[0].kind, "manual_intake");
  assert.equal(status.teachers[0].available_for_training, true);
  assert.equal(store.verifyChain().ok, true);
  assert.equal(store.publicSummary().private_records_included, false);
});

test("session inspection projections handle absent and completed sessions safely", () => {
  assert.equal(buildSessionInspection(null), null);
  const projection = summarizeSessionForList({
    id: "session-test",
    started_at: "2026-12-25T00:00:00.000Z",
    status: "blocked",
    domain: "affine_order",
    objective: "Test projection",
    teacher: { id: MANUAL_TEACHER_ID, label: "Manual", kind: "manual_intake" },
    provenance: { external_model_used: false },
    blockers: [{ code: "NO_TEACHER" }],
    stage_history: []
  });
  assert.equal(projection.id, "session-test");
  assert.equal(projection.external_model_used, false);
  assert.deepEqual(projection.blocker_codes, ["NO_TEACHER"]);
});
