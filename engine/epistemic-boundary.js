/**
 * Epistemic boundary kernel.
 *
 * A claim is not knowledge because a component produced it. The kernel only
 * returns "known" when the claim is inside an explicitly declared domain,
 * is marked as an observation, and resolves to verified evidence records.
 * Everything else remains unknown, unverified, conflicted, or outside scope.
 *
 * This is a deterministic evidence boundary, not a complete theory of truth
 * or a substitute for empirical validation and calibrated uncertainty.
 */

const clean = value => typeof value === "string" ? value.trim() : "";
const propositionKey = value => [
  clean(value?.subject),
  clean(value?.predicate),
  clean(value?.object)
].join("\u001f");

function freezeDeep(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freezeDeep(child);
  return Object.freeze(value);
}

function normaliseEvidence(item, index) {
  const id = clean(item?.id);
  if (!id) throw new TypeError(`Evidence record ${index + 1} requires an id.`);
  return {
    id,
    status: item.status === "verified" ? "verified" : "unverified",
    source: clean(item.source),
    observedAt: clean(item.observedAt)
  };
}

function normaliseClaim(item, index) {
  const proposition = {
    subject: clean(item?.proposition?.subject),
    predicate: clean(item?.proposition?.predicate),
    object: clean(item?.proposition?.object)
  };
  if (Object.values(proposition).some(value => !value)) {
    throw new TypeError(`Claim ${index + 1} requires a complete proposition.`);
  }
  return {
    id: clean(item.id) || `claim-${index + 1}`,
    domain: clean(item.domain),
    proposition,
    polarity: item.polarity !== false,
    kind: item.kind === "observation" ? "observation" : "unverified",
    evidenceIds: Array.isArray(item.evidenceIds) ? item.evidenceIds.map(clean).filter(Boolean) : []
  };
}

/**
 * Creates a bounded epistemic state. The declared domains are an explicit
 * scope boundary; the evidence and claims are immutable snapshots.
 */
export function createEpistemicBoundary({ domains = [], evidence = [], claims = [] } = {}) {
  if (!Array.isArray(domains) || !Array.isArray(evidence) || !Array.isArray(claims)) {
    throw new TypeError("domains, evidence and claims must be arrays.");
  }
  const scope = [...new Set(domains.map(clean).filter(Boolean))];
  const evidenceRecords = evidence.map(normaliseEvidence);
  const evidenceIds = new Set();
  for (const item of evidenceRecords) {
    if (evidenceIds.has(item.id)) throw new TypeError(`Duplicate evidence id: ${item.id}`);
    evidenceIds.add(item.id);
  }
  const knownClaims = claims.map(normaliseClaim);
  const claimIds = new Set();
  for (const item of knownClaims) {
    if (!item.domain || !scope.includes(item.domain)) {
      throw new TypeError(`Claim ${item.id} must belong to a declared domain.`);
    }
    if (claimIds.has(item.id)) throw new TypeError(`Duplicate claim id: ${item.id}`);
    for (const evidenceId of item.evidenceIds) {
      if (!evidenceIds.has(evidenceId)) throw new TypeError(`Claim ${item.id} does not resolve evidence reference: ${evidenceId}`);
    }
    claimIds.add(item.id);
  }
  const state = freezeDeep({
    domains: scope,
    evidence: evidenceRecords,
    claims: knownClaims
  });
  return Object.freeze({
    state,
    assess: query => assessEpistemicClaim(state, query)
  });
}

/**
 * Assess one exact proposition. No fuzzy semantic matching is attempted.
 * "Known" requires at least one observation with exclusively verified,
 * resolvable evidence. Conflicting verified observations are never collapsed.
 */
export function assessEpistemicClaim(state, query = {}) {
  const domain = clean(query.domain);
  const proposition = {
    subject: clean(query.proposition?.subject),
    predicate: clean(query.proposition?.predicate),
    object: clean(query.proposition?.object)
  };
  if (!domain || Object.values(proposition).some(value => !value)) {
    throw new TypeError("A domain and complete proposition are required.");
  }
  if (!state?.domains?.includes(domain)) {
    return {
      status: "outside_scope",
      domain,
      proposition,
      reason: "This domain is not part of the system's declared knowledge scope."
    };
  }

  const key = propositionKey(proposition);
  const matching = state.claims.filter(item =>
    item.domain === domain && propositionKey(item.proposition) === key
  );
  if (!matching.length) {
    return {
      status: "unknown",
      domain,
      proposition,
      reason: "No supported claim exists for this proposition."
    };
  }

  const evidenceById = new Map(state.evidence.map(item => [item.id, item]));
  const supported = matching.filter(claim =>
    claim.kind === "observation" &&
    claim.evidenceIds.length > 0 &&
    claim.evidenceIds.every(id => evidenceById.get(id)?.status === "verified")
  );
  const positive = supported.some(item => item.polarity);
  const negative = supported.some(item => !item.polarity);
  if (positive && negative) {
    return {
      status: "conflicted",
      domain,
      proposition,
      claimIds: supported.map(item => item.id),
      evidenceIds: [...new Set(supported.flatMap(item => item.evidenceIds))],
      reason: "Verified evidence supports incompatible observations; no side is selected."
    };
  }
  if (supported.length) {
    return {
      status: "known",
      domain,
      proposition,
      polarity: positive,
      claimIds: supported.map(item => item.id),
      evidenceIds: [...new Set(supported.flatMap(item => item.evidenceIds))],
      reason: "The claim is within declared scope and supported by verified evidence."
    };
  }
  return {
    status: "unverified",
    domain,
    proposition,
    claimIds: matching.map(item => item.id),
    reason: "A claim exists, but it lacks verified observational evidence."
  };
}
