import test from "node:test";
import assert from "node:assert/strict";
import {
  createDecisionValidityEnvelope,
  validateDecisionValidityEnvelope
} from "../engine/decision-validity-envelope.js";

function fixture() {
  const now = Date.now();
  const envelope = createDecisionValidityEnvelope({
    operation: {
      id: "op-1", actionType: "external_connector_write",
      resourceScope: "tenant:acme:invoice:42", idempotencyKey: "idem-1"
    },
    evidence: [
      { id: "invoice-42", version: "v8", observedAt: now - 1000, validUntil: now + 60000 }
    ],
    authority: {
      principal: "operator:7", scopes: ["finance:write"],
      epoch: "auth-12", expiresAt: now + 120000
    },
    policyVersion: "policy-9",
    preconditions: [{ key: "invoiceVersion", expected: 8 }, { key: "status", expected: "open" }],
    fencingToken: 21,
    expiresAt: now + 30000,
    verificationPlan: ["read back invoice state", "verify external receipt"],
    createdAt: now
  });
  const current = {
    now: now + 1000,
    evidenceVersions: { "invoice-42": "v8" },
    authority: {
      principal: "operator:7", scopes: ["finance:write"],
      epoch: "auth-12", expiresAt: now + 120000, revoked: false
    },
    policyVersion: "policy-9",
    resourceScope: "tenant:acme:invoice:42",
    preconditions: { invoiceVersion: 8, status: "open" },
    minimumFencingToken: 21,
    consumedIdempotencyKeys: []
  };
  return { envelope, current, now };
}

test("accepts an unchanged, unexpired decision snapshot", () => {
  const { envelope, current } = fixture();
  const result = validateDecisionValidityEnvelope(envelope, current);
  assert.equal(result.valid, true);
  assert.equal(result.decision, "execute");
  assert.deepEqual(result.reasons, []);
});

test("rejects changed evidence, authority epoch, policy and preconditions", () => {
  const { envelope, current } = fixture();
  const result = validateDecisionValidityEnvelope(envelope, {
    ...current,
    evidenceVersions: { "invoice-42": "v9" },
    authority: { ...current.authority, epoch: "auth-13" },
    policyVersion: "policy-10",
    preconditions: { invoiceVersion: 9, status: "open" }
  });
  assert.equal(result.valid, false);
  assert.ok(result.reasons.includes("evidence_version_changed:invoice-42"));
  assert.ok(result.reasons.includes("authority_epoch_changed"));
  assert.ok(result.reasons.includes("policy_version_changed"));
  assert.ok(result.reasons.includes("precondition_changed:invoiceVersion"));
});

test("rejects revoked authority, expired evidence and consumed idempotency keys", () => {
  const { envelope, current, now } = fixture();
  const result = validateDecisionValidityEnvelope(envelope, {
    ...current,
    now: now + 70000,
    authority: { ...current.authority, revoked: true },
    consumedIdempotencyKeys: ["idem-1"]
  });
  assert.equal(result.valid, false);
  assert.ok(result.reasons.includes("authority_revoked"));
  assert.ok(result.reasons.includes("evidence_stale:invoice-42"));
  assert.ok(result.reasons.includes("envelope_expired"));
  assert.ok(result.reasons.includes("idempotency_key_already_consumed"));
});

test("fails closed when current evidence, authority, policy or state cannot be observed", () => {
  const { envelope } = fixture();
  const result = validateDecisionValidityEnvelope(envelope, {});
  assert.equal(result.valid, false);
  for (const reason of [
    "evidence_state_unavailable",
    "authority_state_unavailable",
    "policy_state_unavailable",
    "resource_scope_unavailable",
    "precondition_state_unavailable",
    "fencing_state_unavailable"
  ]) assert.ok(result.reasons.includes(reason));
});

test("rejects insufficient scopes and stale fencing tokens", () => {
  const { envelope, current } = fixture();
  const result = validateDecisionValidityEnvelope(envelope, {
    ...current,
    authority: { ...current.authority, scopes: ["finance:read"] },
    minimumFencingToken: 22
  });
  assert.ok(result.reasons.includes("authority_scope_missing:finance:write"));
  assert.ok(result.reasons.includes("fencing_token_stale"));
});

test("envelope construction rejects missing evidence and authority overrun", () => {
  const { envelope } = fixture();
  assert.throws(() => createDecisionValidityEnvelope({
    operation: envelope.operation,
    evidence: [],
    authority: envelope.authority,
    policyVersion: envelope.policyVersion,
    preconditions: [],
    fencingToken: 1,
    expiresAt: Date.now() + 1000,
    verificationPlan: ["verify"]
  }), /evidence dependency/);
  assert.throws(() => createDecisionValidityEnvelope({
    operation: envelope.operation,
    evidence: [{ id: "e", version: "1", observedAt: Date.now(), validUntil: Date.now() + 10000 }],
    authority: { ...envelope.authority, expiresAt: Date.now() + 1000 },
    policyVersion: "p",
    preconditions: [],
    fencingToken: 1,
    expiresAt: Date.now() + 5000,
    verificationPlan: ["verify"]
  }), /cannot outlive/);
});
