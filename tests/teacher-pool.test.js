import test from "node:test";
import assert from "node:assert/strict";
import { inspectTeacherDataset, validateTeacherRecord } from "../scripts/teacher-pool.mjs";

const base = {
  id: "teacher-001",
  teacher: "external-teacher-label",
  model: "model-version-string",
  collectedAt: "2026-12-23T10:00:00.000Z",
  task: "reasoning-evaluation",
  prompt: "Evaluate a synthetic arithmetic example.",
  teacherAnswer: "The result is 42.",
  critique: "The answer needs a reproducible calculation.",
  proposedCorrection: "Show the calculation and state assumptions.",
  evidence: ["human_review_required"],
  evaluation: { criteria: ["The calculation reproduces the stated result."], status: "unreviewed" },
  review: { reviewer: "", decision: "pending", testIds: [] }
};

test("valid teacher feedback is accepted as a candidate, not promoted knowledge", () => {
  assert.deepEqual(validateTeacherRecord(base), []);
  const result = inspectTeacherDataset(JSON.stringify(base));
  assert.equal(result.valid, true);
  assert.equal(result.records, 1);
  assert.equal(result.accepted, 0);
  assert.equal(result.pending, 1);
});

test("accepted feedback requires reviewer, passing evaluation and regression tests", () => {
  const record = structuredClone(base);
  record.review = { reviewer: "reviewer-1", decision: "accepted", testIds: ["teacher-feedback-001"] };
  record.evaluation.status = "passed";
  assert.deepEqual(validateTeacherRecord(record), []);
  record.review.testIds = [];
  assert.ok(validateTeacherRecord(record).some(error => error.includes("linked test IDs")));
  const unreviewed = structuredClone(record);
  unreviewed.review.testIds = ["t1"];
  unreviewed.evaluation.status = "unreviewed";
  unreviewed.review.reviewer = "reviewer-1";
  unreviewed.review.decision = "accepted";
  assert.ok(validateTeacherRecord(unreviewed).length > 0);
});

test("dataset rejects malformed JSON and duplicate identifiers", () => {
  const result = inspectTeacherDataset([
    JSON.stringify(base),
    JSON.stringify(base),
    "{bad json"
  ].join("\n"));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("duplicate id")));
  assert.ok(result.errors.some(error => error.includes("invalid JSON")));
});

test("dataset rejects teacher feedback without evidence and falsifiable criteria or bad timestamps", () => {
  const record = structuredClone(base);
  record.evidence = [];
  record.evaluation.criteria = [];
  record.collectedAt = "not-a-date";
  assert.ok(validateTeacherRecord(record).length >= 3);
});
