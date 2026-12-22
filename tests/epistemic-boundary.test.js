import test from "node:test";
import assert from "node:assert/strict";
import { createEpistemicBoundary, assessEpistemicClaim } from "../engine/epistemic-boundary.js";

const proposition = { subject: "invoice-17", predicate: "payment_status", object: "paid" };

test("only in-scope observations backed by verified evidence become known", () => {
  const boundary = createEpistemicBoundary({
    domains: ["finance"],
    evidence: [{ id: "bank-row-17", status: "verified", source: "bank-feed" }],
    claims: [{ id: "c1", domain: "finance", proposition, kind: "observation", evidenceIds: ["bank-row-17"] }]
  });
  assert.equal(boundary.assess({ domain: "finance", proposition }).status, "known");
  assert.equal(boundary.assess({ domain: "finance", proposition }).polarity, true);
});

test("knowledge does not extend beyond declared domains", () => {
  const boundary = createEpistemicBoundary({ domains: ["finance"] });
  assert.equal(boundary.assess({ domain: "medicine", proposition }).status, "outside_scope");
});

test("absence of a claim remains unknown, not guessed", () => {
  const boundary = createEpistemicBoundary({ domains: ["finance"] });
  assert.equal(boundary.assess({ domain: "finance", proposition }).status, "unknown");
});

test("unverified and unsupported claims cannot become knowledge", () => {
  const boundary = createEpistemicBoundary({
    domains: ["finance"],
    evidence: [{ id: "row", status: "unverified", source: "import" }],
    claims: [{ id: "c1", domain: "finance", proposition, kind: "observation", evidenceIds: ["row"] }]
  });
  assert.equal(boundary.assess({ domain: "finance", proposition }).status, "unverified");
});

test("contradictory verified observations remain explicitly conflicted", () => {
  const boundary = createEpistemicBoundary({
    domains: ["finance"],
    evidence: [
      { id: "bank", status: "verified", source: "bank" },
      { id: "ledger", status: "verified", source: "ledger" }
    ],
    claims: [
      { id: "paid", domain: "finance", proposition, kind: "observation", polarity: true, evidenceIds: ["bank"] },
      { id: "unpaid", domain: "finance", proposition, kind: "observation", polarity: false, evidenceIds: ["ledger"] }
    ]
  });
  assert.equal(boundary.assess({ domain: "finance", proposition }).status, "conflicted");
});

test("a claim cannot cite missing or unverified evidence and claim ids must be unique", () => {
  assert.throws(() => createEpistemicBoundary({
    domains: ["finance"],
    claims: [{ id: "c1", domain: "finance", proposition, kind: "observation", evidenceIds: ["missing"] }]
  }), /references missing evidence/);
  assert.throws(() => createEpistemicBoundary({
    domains: ["finance"],
    claims: [
      { id: "same", domain: "finance", proposition },
      { id: "same", domain: "finance", proposition }
    ]
  }), /Duplicate claim id/);
});

test("the epistemic snapshot is immutable", () => {
  const boundary = createEpistemicBoundary({ domains: ["finance"] });
  assert.equal(Object.isFrozen(boundary.state), true);
  assert.equal(Object.isFrozen(boundary.state.domains), true);
  assert.throws(() => boundary.state.domains.push("everything"), TypeError);
});

test("the pure assessment function requires a complete proposition", () => {
  assert.throws(() => assessEpistemicClaim({ domains: ["finance"], claims: [], evidence: [] }, {
    domain: "finance", proposition: { subject: "x" }
  }), /complete proposition/);
});
