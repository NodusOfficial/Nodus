import test from "node:test";
import assert from "node:assert/strict";
import {
  collectBriefingSourceIds,
  validateBriefingAnalysis,
  briefingAnalysisPrompt
} from "../engine/briefing-analysis.js";

const briefing = {
  period_type: "weekly",
  period_start: "2026-12-07",
  period_end: "2026-12-14",
  generated_at: "2026-12-14T02:30:00.000Z",
  content: {
    what_changed: [{ id: "event-1", event_type: "commitment_updated" }],
    missed_deadlines: [{ id: "commitment-1", title: "Proposal due", status: "active" }],
    outcomes_occurred: [{ id: "outcome-1", commitment_id: "commitment-2", outcome: "Renewal completed" }],
    coverage: { commitments: 4, tasks: 8 }
  },
  source_refs: { tables: ["events", "commitments", "commitment_outcomes"] }
};

test("briefing source collection extracts record ids without inventing any", () => {
  assert.deepEqual(
    new Set(collectBriefingSourceIds(briefing.content)),
    new Set(["event-1", "commitment-1", "outcome-1", "commitment-2"])
  );
});

test("AI interpretation keeps only claims tied to briefing source ids", () => {
  const result = validateBriefingAnalysis({
    executive_summary: "A proposal deadline was missed and a renewal outcome was recorded.",
    summary_source_ids: ["commitment-1", "outcome-1", "invented-id"],
    priorities: [
      { finding: "Proposal overdue", why_it_matters: "The recorded deadline passed.", recommended_next_step: "Confirm owner and revised date.", source_ids: ["commitment-1"] },
      { finding: "Unsupported claim", why_it_matters: "No source.", recommended_next_step: "Do something.", source_ids: ["not-in-briefing"] }
    ],
    patterns: [
      { observation: "One renewal outcome was recorded.", implication: "Review the supporting transaction.", source_ids: ["outcome-1"] }
    ],
    uncertainties: [
      { unknown: "Whether the proposal was delivered", why_unresolved: "The briefing records a missed deadline, not delivery.", evidence_needed: "A delivery receipt or customer confirmation." }
    ]
  }, collectBriefingSourceIds(briefing.content));

  assert.deepEqual(result.summary_source_ids, ["commitment-1", "outcome-1"]);
  assert.equal(result.priorities.length, 1);
  assert.deepEqual(result.priorities[0].source_ids, ["commitment-1"]);
  assert.equal(result.patterns.length, 1);
  assert.equal(result.review_status, "requires_human_review");
  assert.ok(result.interpretation_limits.length >= 2);
});

test("AI interpretation is rejected when its executive summary has no valid citation", () => {
  assert.throws(() => validateBriefingAnalysis({
    executive_summary: "This sounds promising.",
    summary_source_ids: ["fabricated"],
    priorities: [],
    patterns: [],
    uncertainties: []
  }, new Set(["real-record"])), /must cite at least one source record/);
});

test("briefing prompt prohibits fabricated facts, metrics and execution claims", () => {
  const prompt = briefingAnalysisPrompt(briefing);
  assert.match(prompt, /Do not invent facts/);
  assert.match(prompt, /exact record IDs/);
  assert.match(prompt, /Do not create numeric KPIs/);
  assert.match(prompt, /Do not imply that a proposed action has been executed/);
});
