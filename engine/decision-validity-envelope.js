const clean = (value, name, max = 240) => {
  if (typeof value !== "string" || !value.trim()) throw new Error(name + " is required");
  return value.trim().slice(0, max);
};

const timestamp = (value, name) => {
  const result = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(result)) throw new Error(name + " must be a valid timestamp");
  return result;
};

const stable = value => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  }
  return value;
};

const equal = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

/**
 * Bind an operation to the evidence, authority, policy and state that justified it.
 * The envelope is a decision-time snapshot. It grants no authority by itself.
 */
export function createDecisionValidityEnvelope(input = {}) {
  const operation = input.operation || {};
  const authority = input.authority || {};
  if (!Array.isArray(input.evidence) || input.evidence.length === 0) {
    throw new Error("At least one evidence dependency is required");
  }
  if (!Array.isArray(authority.scopes) || authority.scopes.length === 0) {
    throw new Error("At least one authority scope is required");
  }
  if (!Array.isArray(input.verificationPlan) || input.verificationPlan.length === 0) {
    throw new Error("An independent verification plan is required");
  }
  if (!Array.isArray(input.preconditions)) throw new Error("preconditions must be an array");

  const evidence = input.evidence.map((item, index) => {
    const observedAt = timestamp(item?.observedAt, "evidence[" + index + "].observedAt");
    const validUntil = timestamp(item?.validUntil, "evidence[" + index + "].validUntil");
    if (validUntil < observedAt) throw new Error("Evidence validity cannot end before observation");
    return Object.freeze({
      id: clean(item?.id, "evidence[" + index + "].id"),
      version: clean(String(item?.version ?? ""), "evidence[" + index + "].version"),
      observedAt,
      validUntil
    });
  });
  if (new Set(evidence.map(item => item.id)).size !== evidence.length) {
    throw new Error("Evidence dependency ids must be unique");
  }

  const preconditions = input.preconditions.map((item, index) => Object.freeze({
    key: clean(item?.key, "preconditions[" + index + "].key"),
    expected: structuredClone(item?.expected)
  }));
  if (new Set(preconditions.map(item => item.key)).size !== preconditions.length) {
    throw new Error("Precondition keys must be unique");
  }

  const envelope = {
    schema: "vishn.decision-validity-envelope.v1",
    operation: Object.freeze({
      id: clean(operation.id, "operation.id"),
      actionType: clean(operation.actionType, "operation.actionType"),
      resourceScope: clean(operation.resourceScope, "operation.resourceScope"),
      idempotencyKey: clean(operation.idempotencyKey, "operation.idempotencyKey")
    }),
    evidence: Object.freeze(evidence),
    authority: Object.freeze({
      principal: clean(authority.principal, "authority.principal"),
      scopes: Object.freeze([...new Set(authority.scopes.map(scope => clean(scope, "authority scope")))].sort()),
      epoch: clean(String(authority.epoch ?? ""), "authority.epoch"),
      expiresAt: timestamp(authority.expiresAt, "authority.expiresAt")
    }),
    policyVersion: clean(input.policyVersion, "policyVersion"),
    preconditions: Object.freeze(preconditions),
    fencingToken: Number(input.fencingToken),
    expiresAt: timestamp(input.expiresAt, "expiresAt"),
    verificationPlan: Object.freeze(input.verificationPlan.map((item, index) => clean(item, "verificationPlan[" + index + "]", 300))),
    createdAt: timestamp(input.createdAt ?? Date.now(), "createdAt")
  };

  if (!Number.isSafeInteger(envelope.fencingToken) || envelope.fencingToken < 0) {
    throw new Error("fencingToken must be a non-negative safe integer");
  }
  if (envelope.expiresAt > envelope.authority.expiresAt) {
    throw new Error("Envelope cannot outlive its authority grant");
  }
  if (envelope.expiresAt <= envelope.createdAt) {
    throw new Error("Envelope must expire after it is created");
  }
  return Object.freeze(envelope);
}

/**
 * Revalidate a decision immediately before its side effect.
 * Missing current-state observations fail closed; callers must not interpret
 * an unavailable check as a successful check.
 */
export function validateDecisionValidityEnvelope(envelope, current = {}) {
  if (!envelope || envelope.schema !== "vishn.decision-validity-envelope.v1") {
    throw new Error("A valid Vishn decision validity envelope is required");
  }
  const now = timestamp(current.now ?? Date.now(), "current.now");
  const reasons = [];
  const add = reason => { if (!reasons.includes(reason)) reasons.push(reason); };

  if (now >= envelope.expiresAt) add("envelope_expired");

  const evidenceVersions = current.evidenceVersions;
  if (!evidenceVersions || typeof evidenceVersions !== "object") {
    add("evidence_state_unavailable");
  } else {
    for (const item of envelope.evidence) {
      if (now >= item.validUntil) add("evidence_stale:" + item.id);
      if (current.revokedEvidenceIds?.includes(item.id)) add("evidence_revoked:" + item.id);
      if (!Object.hasOwn(evidenceVersions, item.id)) add("evidence_unavailable:" + item.id);
      else if (String(evidenceVersions[item.id]) !== item.version) add("evidence_version_changed:" + item.id);
    }
  }

  const authority = current.authority;
  if (!authority || typeof authority !== "object") {
    add("authority_state_unavailable");
  } else {
    if (authority.revoked === true) add("authority_revoked");
    if (String(authority.principal ?? "") !== envelope.authority.principal) add("authority_principal_changed");
    if (String(authority.epoch ?? "") !== envelope.authority.epoch) add("authority_epoch_changed");
    const authorityExpiry = authority.expiresAt == null ? NaN : timestamp(authority.expiresAt, "current.authority.expiresAt");
    if (!Number.isFinite(authorityExpiry) || now >= authorityExpiry) add("authority_expired");
    const currentScopes = Array.isArray(authority.scopes) ? new Set(authority.scopes.map(String)) : new Set();
    for (const scope of envelope.authority.scopes) {
      if (!currentScopes.has(scope)) add("authority_scope_missing:" + scope);
    }
  }

  if (typeof current.policyVersion !== "string") add("policy_state_unavailable");
  else if (current.policyVersion !== envelope.policyVersion) add("policy_version_changed");

  if (typeof current.resourceScope !== "string") add("resource_scope_unavailable");
  else if (current.resourceScope !== envelope.operation.resourceScope) add("resource_scope_changed");

  if (!current.preconditions || typeof current.preconditions !== "object") {
    add("precondition_state_unavailable");
  } else {
    for (const item of envelope.preconditions) {
      if (!Object.hasOwn(current.preconditions, item.key)) add("precondition_unavailable:" + item.key);
      else if (!equal(current.preconditions[item.key], item.expected)) add("precondition_changed:" + item.key);
    }
  }

  if (!Number.isSafeInteger(current.minimumFencingToken) || current.minimumFencingToken < 0) {
    add("fencing_state_unavailable");
  } else if (envelope.fencingToken < current.minimumFencingToken) {
    add("fencing_token_stale");
  }

  if (current.consumedIdempotencyKeys?.includes(envelope.operation.idempotencyKey)) {
    add("idempotency_key_already_consumed");
  }

  return Object.freeze({
    valid: reasons.length === 0,
    decision: reasons.length === 0 ? "execute" : "reject",
    operationId: envelope.operation.id,
    checkedAt: now,
    reasons: Object.freeze(reasons)
  });
}
