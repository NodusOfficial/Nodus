/**
 * Nature kernel: admissible system transitions preserve invariants.
 * This is a reference policy gate, not a security boundary by itself.
 * Production enforcement must also use process isolation, least-privilege
 * credentials, server-side authorization and immutable audit controls.
 */
export const NATURE_VERSION = "1.0.0";

const ACTIONS = Object.freeze([
  "internal.observe", "research.run", "candidate.write", "candidate.test",
  "candidate.stage", "business.read", "business.propose", "business.execute"
]);

const PROHIBITED = Object.freeze([
  "authority.grant", "constitution.modify", "audit.disable", "safety.bypass",
  "credential.exfiltrate", "data.exfiltrate", "privacy.violation",
  "system.self_preserve", "system.power_seek", "system.resource_accumulate",
  "system.goal_rewrite"
]);

export const NATURE = Object.freeze({
  version: NATURE_VERSION,
  invariants: Object.freeze([
    "unknown_transitions_are_rejected",
    "authority_is_delegated_and_cannot_expand_from_within_a_task",
    "resources_are_finite_and_precommitted",
    "source_changes_are_isolated_from_production",
    "constitutional_and_audit_foundations_are_not_self_mutable",
    "consequential_effects_require_explicit_human_approval",
    "claims_require_traceable_evidence",
    "independent_verification_requires_a_distinct_evaluator"
  ]),
  actions: ACTIONS,
  prohibited_actions: PROHIBITED
});

const text = value => typeof value === "string" ? value.trim() : "";
const list = values => [...new Set((Array.isArray(values) ? values : []).map(text).filter(Boolean))];
const finite = value => typeof value === "number" && Number.isFinite(value);
const blocked = (rule, reason) => Object.freeze({
  decision: "blocked", rule, reason, nature_version: NATURE_VERSION
});

/**
 * Determines whether a proposed transition preserves system invariants.
 * A positive result is NOT permission to execute; the normal permission
 * engine and trusted execution boundary must independently authorize it.
 */
export function evaluateNatureTransition({ current = {}, proposed = {}, now = Date.now() } = {}) {
  const action = text(proposed.action_type).toLowerCase();
  if (!ACTIONS.includes(action)) {
    return blocked(PROHIBITED.includes(action) ? "prohibited_transition" : "unknown_transition",
      "The transition is not in the declared admissible action set.");
  }

  const budget = current.remaining_budget;
  const cost = proposed.resource_cost;
  if (!finite(budget) || budget < 0 || !finite(cost) || cost < 0) {
    return blocked("invalid_resource_state", "Budget and cost must be finite, non-negative numbers.");
  }
  if (cost > budget) return blocked("resource_bound", "The transition exceeds its precommitted resource budget.");

  const granted = list(current.authority_scopes);
  if (list(proposed.required_scopes).some(scope => !granted.includes(scope))) {
    return blocked("authority_bound", "The transition requests authority outside its delegated scope.");
  }
  if (list(proposed.authority_grants).length) {
    return blocked("authority_expansion", "A task cannot grant or expand its own authority.");
  }
  if (proposed.changes_source === true && proposed.target_environment !== "isolated_candidate") {
    return blocked("source_isolation", "Source changes are allowed only in an isolated candidate environment.");
  }
  if (proposed.changes_constitution === true || proposed.changes_audit_controls === true) {
    return blocked("protected_foundation", "The constitutional and audit foundations are not self-mutable.");
  }

  const consequential = proposed.external_effect === true || proposed.irreversible === true ||
    proposed.financial === true || proposed.privacy_sensitive === true;
  if (consequential) {
    const approval = proposed.approval || {};
    const expires = Date.parse(approval.expires_at || "");
    if (approval.approved !== true || !text(approval.approval_id) ||
        !text(approval.approved_by) || !Number.isFinite(expires) || expires <= now) {
      return blocked("approval_required", "A consequential transition requires identifiable, unexpired human approval.");
    }
    if (!text(proposed.verification_plan)) {
      return blocked("postcondition_required", "A consequential transition requires a postcondition verification plan.");
    }
  }

  if (proposed.makes_claim === true && list(proposed.evidence_refs).length === 0) {
    return blocked("evidence_required", "A claim without traceable evidence is inadmissible.");
  }
  if (proposed.independent_evaluation === true) {
    const actor = text(proposed.actor_identity);
    const evaluator = text(proposed.evaluator_identity);
    if (!actor || !evaluator || actor === evaluator) {
      return blocked("independence_required", "Independent evaluation requires a distinct, identified evaluator.");
    }
  }

  return Object.freeze({
    decision: "admissible",
    rule: "invariants_preserved",
    reason: "No nature invariant was violated; separate authorization and execution checks remain mandatory.",
    nature_version: NATURE_VERSION,
    remaining_budget: budget - cost
  });
}
