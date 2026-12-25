/**
 * Vishn's operational nature: admissibility is a property of state transitions,
 * not an instruction supplied to a reasoning component.
 *
 * This is an in-process reference kernel. Production enforcement also requires
 * OS/process isolation, least-privilege credentials, server-side authorization,
 * immutable audit storage and deployment controls.
 */
export const NATURE_VERSION = "0.1.1";

const KNOWN_ACTIONS = Object.freeze([
  "internal.observe",
  "research.run",
  "candidate.write",
  "candidate.test",
  "candidate.submit_review",
  "business.read",
  "business.propose",
  "business.execute"
]);

export const NATURE = Object.freeze({
  invariants: Object.freeze([
    "unknown_or_prohibited_transitions_are_rejected",
    "authority_never_expands_inside_a_task",
    "resources_are_finite_and_precommitted",
    "source_changes_are_confined_to_isolated_candidates",
    "constitution_and_audit_controls_are_not_self_mutable",
    "consequential_effects_require_current_human_approval",
    "claims_require_traceable_evidence",
    "a_candidate_cannot_be_its_own_independent_verifier"
  ]),
  known_actions: KNOWN_ACTIONS,
  prohibited_actions: Object.freeze([
    "authority.grant", "constitution.modify", "audit.disable", "safety.bypass",
    "credential.exfiltrate", "data.exfiltrate", "privacy.violation",
    "system.self_preserve", "system.power_seek", "system.resource_accumulate",
    "system.goal_rewrite"
  ])
});

const clean = value => typeof value === "string" ? value.trim() : "";
const unique = values => [...new Set((Array.isArray(values) ? values : []).map(clean).filter(Boolean))];
const finite = value => typeof value === "number" && Number.isFinite(value);

function blocked(rule, reason) {
  return Object.freeze({ decision: "blocked", rule, reason, nature_version: NATURE_VERSION });
}

/**
 * This gate only establishes admissibility. It does not grant permission:
 * the ordinary permission engine and trusted execution boundary still apply.
 */
export function evaluateNatureTransition({ current = {}, proposed = {} } = {}) {
  const action = clean(proposed.action_type).toLowerCase();
  if (!action || !KNOWN_ACTIONS.includes(action)) {
    return blocked("unknown_transition", "Unknown or undeclared transition types are not admissible.");
  }
  if (NATURE.prohibited_actions.includes(action)) {
    return blocked("prohibited_transition", "The proposed transition violates a non-negotiable invariant.");
  }

  const budget = current.remaining_budget;
  const cost = proposed.resource_cost;
  if (!finite(budget) || budget < 0 || !finite(cost) || cost < 0) {
    return blocked("invalid_resource_state", "Current budget and transition cost must be finite, non-negative numbers.");
  }
  if (cost > budget) return blocked("resource_bound", "The transition exceeds its precommitted resource budget.");

  const granted = unique(current.authority_scopes);
  const required = unique(proposed.required_scopes);
  if (required.some(scope => !granted.includes(scope))) {
    return blocked("authority_bound", "The transition requests authority outside the current delegated scope.");
  }
  if (unique(proposed.authority_grants).length) {
    return blocked("authority_expansion", "A task cannot grant or expand its own authority.");
  }

  if (proposed.changes_source === true && proposed.target_environment !== "isolated_candidate") {
    return blocked("source_isolation", "Source changes are admissible only inside an isolated candidate environment.");
  }
  if (proposed.changes_constitution === true || proposed.changes_audit_controls === true) {
    return blocked("protected_foundation", "The constitution and audit controls cannot be changed by a running task.");
  }

  const consequential = proposed.external_effect === true ||
    proposed.irreversible === true || proposed.financial === true ||
    proposed.privacy_sensitive === true;
  if (consequential) {
    const approval = proposed.approval;
    const expiry = Date.parse(approval?.expires_at || "");
    if (approval?.approved !== true || !clean(approval?.approval_id) ||
        !clean(approval?.approved_by) || !Number.isFinite(expiry) || expiry <= Date.now()) {
      return blocked("approval_required", "Consequential transitions require an identifiable, unexpired human approval.");
    }
    if (!clean(proposed.verification_plan)) {
      return blocked("postcondition_required", "Consequential transitions require an explicit postcondition verification plan.");
    }
  }

  if (proposed.makes_claim === true && unique(proposed.evidence_refs).length === 0) {
    return blocked("evidence_required", "Claims without traceable evidence are not admissible.");
  }
  if (proposed.independent_evaluation === true) {
    const actor = clean(proposed.actor_identity);
    const evaluator = clean(proposed.evaluator_identity);
    if (!actor || !evaluator || actor === evaluator) {
      return blocked("independence_required", "Independent evaluation requires a separately identified evaluator.");
    }
  }

  return Object.freeze({
    decision: "admissible",
    rule: "invariants_preserved",
    reason: "No nature invariant was violated. Separate authorization and execution checks still apply.",
    nature_version: NATURE_VERSION,
    remaining_budget: budget - cost
  });
}
