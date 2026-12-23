import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const allowedEvaluation = new Set(["unreviewed", "passed", "rejected"]);
const allowedDecision = new Set(["pending", "accepted", "rejected"]);
const requiredText = ["id", "teacher", "model", "collectedAt", "task", "prompt", "teacherAnswer", "critique", "proposedCorrection"];

export function validateTeacherRecord(record, lineNumber = 1) {
  const errors = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return ["line " + lineNumber + ": record must be a JSON object"];
  }
  for (const key of requiredText) {
    if (typeof record[key] !== "string" || !record[key].trim()) errors.push("line " + lineNumber + ": " + key + " must be a non-empty string");
  }
  if (record.collectedAt && (!Number.isFinite(Date.parse(record.collectedAt)) || !/^\d{4}-\d\d-\d\dT/.test(record.collectedAt))) {
    errors.push("line " + lineNumber + ": collectedAt must be an ISO-8601 timestamp");
  }
  if (!Array.isArray(record.evidence) || record.evidence.length === 0 || record.evidence.some(item => typeof item !== "string" || !item.trim())) {
    errors.push("line " + lineNumber + ": evidence must be a non-empty array of strings");
  }
  if (!record.evaluation || !Array.isArray(record.evaluation.criteria) || record.evaluation.criteria.length === 0 ||
      record.evaluation.criteria.some(item => typeof item !== "string" || !item.trim()) ||
      !allowedEvaluation.has(record.evaluation.status)) {
    errors.push("line " + lineNumber + ": evaluation needs non-empty criteria and a valid status");
  }
  if (!record.review || typeof record.review.reviewer !== "string" ||
      !allowedDecision.has(record.review.decision) || !Array.isArray(record.review.testIds) ||
      record.review.testIds.some(item => typeof item !== "string")) {
    errors.push("line " + lineNumber + ": review needs reviewer, decision, and testIds");
  }
  if (record.review?.decision === "accepted" &&
      (!record.review.reviewer.trim() || record.review.testIds.length === 0 || record.evaluation?.status !== "passed")) {
    errors.push("line " + lineNumber + ": accepted records require a named reviewer, passing evaluation, and linked test IDs");
  }
  return errors;
}

export function inspectTeacherDataset(text) {
  const lines = String(text).split(/\r?\n/).filter(line => line.trim());
  const errors = [];
  const seen = new Set();
  let accepted = 0;
  for (let i = 0; i < lines.length; i++) {
    let record;
    try {
      record = JSON.parse(lines[i]);
    } catch {
      errors.push("line " + (i + 1) + ": invalid JSON");
      continue;
    }
    errors.push(...validateTeacherRecord(record, i + 1));
    if (record && typeof record.id === "string") {
      if (seen.has(record.id)) errors.push("line " + (i + 1) + ": duplicate id " + record.id);
      seen.add(record.id);
    }
    if (record?.review?.decision === "accepted" && record?.evaluation?.status === "passed") accepted++;
  }
  return {
    valid: errors.length === 0,
    records: lines.length,
    accepted,
    pending: lines.length - accepted,
    errors
  };
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    process.stderr.write("Usage: node scripts/teacher-pool.mjs <records.jsonl>\n");
    process.exitCode = 2;
    return;
  }
  let content;
  try {
    content = await readFile(resolve(file), "utf8");
  } catch (error) {
    process.stderr.write("Cannot read dataset: " + error.message + "\n");
    process.exitCode = 2;
    return;
  }
  const result = inspectTeacherDataset(content);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  if (!result.valid) process.exitCode = 1;
}

if (import.meta.url === new URL(process.argv[1] || "", "file:").href) await main();
