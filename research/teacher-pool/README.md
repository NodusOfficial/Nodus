# Vishn Teacher Pool — controlled knowledge acquisition

## Purpose

This directory defines a controlled way to collect critiques and corrections from external teachers, compare them against explicit evaluation cases, and preserve accepted lessons as versioned research artefacts.

It is **not** a mechanism for turning ChatGPT Free or Claude Free into background APIs. It does not call either service, automate their websites, or claim to train model weights. A teacher's answer is a proposal, not truth.

## Operating loop

1. A person gives the same task and context to available teachers through their normal user-facing interfaces.
2. The person records each teacher's answer and critique in the JSONL intake format described below. Never include customer records, secrets, personal data, or confidential material.
3. Run `npm run teachers:validate -- path/to/teacher-records.jsonl`.
4. A reviewer compares proposed corrections against primary sources, executable tests, and Vishn's immutable constitution.
5. Convert a supported correction into a regression test first. Only then may an engineer implement it.
6. Run the complete test suite. Keep the source record, reviewer decision, test IDs, and commit linked.
7. Reject unsupported, contradictory, unsafe, unlicensed, or untestable advice. Do not automatically merge teacher output into runtime memory or code.

## JSONL record

Each line is one JSON object. Required fields:

- `id`: stable unique identifier.
- `teacher`: teacher identity, e.g. `chatgpt` or `claude`.
- `model`: exact model label if shown; otherwise `unknown`.
- `collectedAt`: ISO-8601 timestamp.
- `task`: short task category.
- `prompt`: the exact non-sensitive task given to the teacher.
- `teacherAnswer`: the teacher's answer.
- `critique`: specific strengths, errors, and uncertainty.
- `proposedCorrection`: the proposed lesson for Vishn.
- `evidence`: array of source URLs, test IDs, or `human_review_required`.
- `evaluation`: object with `criteria` (array of falsifiable checks) and `status` (`unreviewed`, `passed`, or `rejected`).
- `review`: object with `reviewer`, `decision` (`pending`, `accepted`, or `rejected`), and `testIds` (array).

## What this can and cannot do

This pipeline validates the structure and provenance of teacher feedback. It does not prove that a teacher is correct, automatically resolve disagreements, execute fine-tuning, or make Vishn generally as capable as Claude. Accepted records are still knowledge artefacts; changing model weights requires a separate training pipeline, suitable base model, compute, rights to the data, and held-out evaluations.

## No-cost operating mode

ChatGPT and Claude consumer free plans can be used manually when available, subject to their usage limits and terms. Their consumer interfaces are not free, unrestricted APIs. Do not automate browser sessions or scrape private conversations. There is no always-on teacher pool in this mode: overnight work is limited to deterministic tests, research jobs, and processing already-collected records. Real unattended teacher calls require authorised API access and budget or a genuinely free provider quota.

## Promotion policy

A record is never promoted merely because multiple teachers agree. Agreement is not independent verification. Promotion requires a falsifiable regression test, evidence review, compatibility with the constitution, and human approval. Runtime policy and safety boundaries cannot be rewritten by teacher feedback.
