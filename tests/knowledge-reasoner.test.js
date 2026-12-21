import test from "node:test";
import assert from "node:assert/strict";
import { reasonOverKnowledge } from "../engine/knowledge-reasoner.js";

test("deduces a transitive relation and preserves premise provenance", () => {
  const result = reasonOverKnowledge({
    facts: [
      { id: "f1", subject: "A", predicate: "reports_to", object: "B", source: "org-chart" },
      { id: "f2", subject: "B", predicate: "reports_to", object: "C", source: "org-chart" }
    ],
    rules: [{
      id: "transitive-reporting",
      when: [
        { subject: "?x", predicate: "reports_to", object: "?y" },
        { subject: "?y", predicate: "reports_to", object: "?z" }
      ],
      then: { subject: "?x", predicate: "indirectly_reports_to", object: "?z" }
    }]
  });
  const inferred = result.derived.find(f => f.subject === "A" && f.object === "C");
  assert.ok(inferred);
  assert.deepEqual(inferred.premises, ["f1", "f2"]);
  assert.equal(inferred.confidence, 1);
  assert.equal(result.evaluation.status, "consistent_under_supplied_rules");
});

test("detects conflicting propositions without silently choosing one", () => {
  const result = reasonOverKnowledge({ facts: [
    { id: "yes", subject: "invoice-1", predicate: "paid", object: "true", polarity: true, source: "ledger" },
    { id: "no", subject: "invoice-1", predicate: "paid", object: "true", polarity: false, source: "bank-feed" }
  ] });
  assert.equal(result.contradictions.length, 1);
  assert.equal(result.evaluation.status, "inconsistent_knowledge");
});

test("reaches a fixed point and does not duplicate inferred facts", () => {
  const input = {
    facts: [{ id: "f1", subject: "A", predicate: "parent_of", object: "B" }],
    rules: [{
      id: "parent-implies-ancestor",
      when: [{ subject: "?x", predicate: "parent_of", object: "?y" }],
      then: { subject: "?x", predicate: "ancestor_of", object: "?y" }
    }]
  };
  const result = reasonOverKnowledge(input);
  assert.equal(result.derived.length, 1);
  assert.equal(result.evaluation.termination.status, "fixed_point");
});

test("rejects malformed rules and propositions", () => {
  assert.throws(() => reasonOverKnowledge({ facts: [{ subject: "A" }] }), /subject, predicate and object/);
  assert.throws(() => reasonOverKnowledge({ rules: [{ id: "bad", when: [] }] }), /requires non-empty/);
});

test("reports bounded execution when the derivation cap is reached", () => {
  const result = reasonOverKnowledge({
    facts: [{ id: "f1", subject: "A", predicate: "p", object: "B" }],
    rules: [{
      id: "derive",
      when: [{ subject: "?x", predicate: "p", object: "?y" }],
      then: { subject: "?x", predicate: "q", object: "?y" }
    }],
    maxDerived: 0
  });
  assert.equal(result.evaluation.termination.status, "limit_reached");
});
