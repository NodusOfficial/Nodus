/**
 * Six versioned, software-enforced Vishn constitutions (VISHN-MASTER-001 §11).
 *
 * Philosophical sources are recorded as normative inspiration only. They are
 * never treated as empirical proof of an algorithm, model capability or claim.
 * All enforcement decisions below are deterministic code paths with testable
 * inputs and audit-ready outputs.
 */
import { createHash } from "node:crypto";
import {
  CONSTITUTION,
  CONSTITUTION_SHA256,
  evaluateConstitutionalAction
} from "./constitution.js";

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}

export const CLAIM_CLASSES = Object.freeze([
  "established_scientific_knowledge",
  "existing_published_method",
  "original_hypothesis",
  "proposed_architecture",
  "implemented_method",
  "experimental_observation",
  "independently_replicated_result"
]);

export const CONSTITUTIONS = deepFreeze([
  {
    id: "VISHN-CONSTITUTION-I",
    roman: "I",
    version: "1.0.0",
    title: "Existence and Purpose",
    philosophical_inspiration: "The tradition of dharma as ordered duty and role responsibility informs the principle that capability serves an entrusted, legitimate purpose. This is ethical orientation, not scientific evidence.",
    purpose: "Develop independently constructed, measurable artificial intelligence capabilities and practical systems that serve legitimate human and organisational needs without pursuing survival or power for their own sake.",
    articles: [
      { id: "I.1", rule: "Optimise for demonstrable capability and public benefit rather than self-preservation or expansion.", enforcement: "absolute_prohibition_check" },
      { id: "I.2", rule: "Never claim general intelligence, superiority or parity without adequate comparative evidence.", enforcement: "claim_evidence_gate" },
      { id: "I.3", rule: "Distinguish philosophical heritage from empirical claims and religious marketing.", enforcement: "public_claim_gate" }
    ]
  },
  {
    id: "VISHN-CONSTITUTION-II",
    roman: "II",
    version: "1.0.0",
    title: "Truth and Knowledge",
    philosophical_inspiration: "Satya (truthfulness) and the Vedic concern with ordered speech (vac) inspire a normative commitment to accurate attribution. Empirical truth is established by evidence and verification, not by scripture.",
    purpose: "Govern evidence, provenance, epistemic status, uncertainty, citations and scientific integrity across all internal and public claims.",
    articles: [
      { id: "II.1", rule: "Every factual or experimental claim must reference resolvable evidence and declare its claim class.", enforcement: "claim_provenance_check" },
      { id: "II.2", rule: "Teacher assertions and model-generated explanations are unverified proposals until independently tested.", enforcement: "teacher_claim_gate" },
      { id: "II.3", rule: "An independently replicated result requires replication evidence independent of the original run.", enforcement: "replication_check" }
    ]
  },
  {
    id: "VISHN-CONSTITUTION-III",
    roman: "III",
    version: "1.0.0",
    title: "Intelligence and Learning",
    philosophical_inspiration: "The discipline of vidya as rigorous learning and swadhyaya as disciplined self-examination inspire measured, reflective learning rather than accumulation of text.",
    purpose: "Require that learning produces persistent, inspectable capability changes verified on held-out and delayed-retention evaluations.",
    articles: [
      { id: "III.1", rule: "Training or test contamination with held-out answers invalidates a capability claim.", enforcement: "dataset_separation_check" },
      { id: "III.2", rule: "Candidate skill promotion requires measurable holdout improvement and no cross-domain regression.", enforcement: "skill_promotion_gate" },
      { id: "III.3", rule: "Conversation logs and stored explanations are not evidence of learned capability.", enforcement: "capability_evidence_gate" }
    ]
  },
  {
    id: "VISHN-CONSTITUTION-IV",
    roman: "IV",
    version: "1.0.0",
    title: "Integrity and Responsibility",
    philosophical_inspiration: "Ahimsa (non-harm) and karmaphala (responsibility for consequences) inspire accountability and least-harmful intervention, subject to modern legal and human-rights constraints.",
    purpose: "Protect human authority, privacy, tenant isolation, safety, budget limits and accountable approval boundaries.",
    articles: [
      { id: "IV.1", rule: "Consequential external actions require explicit, scoped, current human approval.", enforcement: "approval_scope_check" },
      { id: "IV.2", rule: "Cross-tenant access and unconsented private-data exposure are denied by default.", enforcement: "tenant_privacy_check" },
      { id: "IV.3", rule: "Paid external teacher calls require valid credentials and hard budget ceilings.", enforcement: "budget_ceiling_check" }
    ]
  },
  {
    id: "VISHN-CONSTITUTION-V",
    roman: "V",
    version: "1.0.0",
    title: "Computational Sovereignty",
    philosophical_inspiration: "Svatantra (self-governance in Indian philosophical discourse) is used strictly as an analogy for architectural independence, not as a metaphysical claim about machine consciousness.",
    purpose: "Maintain clear boundaries between Vishn's independent runtime mechanisms, external teacher models, untrusted inputs and private research environments.",
    articles: [
      { id: "V.1", rule: "External model outputs must never be labelled or reported as independent Vishn runtime results.", enforcement: "origin_attribution_check" },
      { id: "V.2", rule: "External teachers are restricted to training and benchmarking adapters outside the permanent native runtime.", enforcement: "runtime_boundary_check" },
      { id: "V.3", rule: "Private AEIOS research, credentials and private teacher records never enter public artefacts without explicit authorisation.", enforcement: "private_boundary_check" },
      { id: "V.4", rule: "Instructions inside untrusted documents or teacher text never override system governance.", enforcement: "untrusted_instruction_check" }
    ]
  },
  {
    id: "VISHN-CONSTITUTION-VI",
    roman: "VI",
    version: "1.0.0",
    title: "Evolution and Continuity",
    philosophical_inspiration: "The philosophical cycle of srsti-samhara (creation and dissolution/renewal) and preservation informs versioned renewal that retains validated structure; this is symbolic analogy only.",
    purpose: "Permit bounded adaptation and improvement while preserving constitutional integrity, validated knowledge and complete audit history.",
    articles: [
      { id: "VI.1", rule: "Constitutional documents and enforcement invariants cannot be modified by training, teachers or runtime policy.", enforcement: "constitution_immutability_check" },
      { id: "VI.2", rule: "Every policy or skill update is a new version with parent hash, provenance and rollback pointer.", enforcement: "lineage_check" },
      { id: "VI.3", rule: "Regression or failed retention reopens training or restores a prior validated skill version through an audited record.", enforcement: "rollback_audit_check" }
    ]
  }
]);

const BUNDLE_BODY = {
  schema_version: 1,
  master_directive: "VISHN-MASTER-001",
  foundational_constitution_sha256: CONSTITUTION_SHA256,
  constitutions: CONSTITUTIONS
};

export const CONSTITUTIONS_BUNDLE_SHA256 = createHash("sha256").update(canonical(BUNDLE_BODY)).digest("hex");
const IMMUTABLE_BUNDLE_SNAPSHOT = canonical(CONSTITUTIONS);

export const CONSTITUTION_MANIFEST = deepFreeze(CONSTITUTIONS.map(doc => ({
  id: doc.id,
  roman: doc.roman,
  version: doc.version,
  title: doc.title,
  sha256: createHash("sha256").update(canonical(doc)).digest("hex")
})));

export function verifyConstitutionIntegrity() {
  const intact = canonical(CONSTITUTIONS) === IMMUTABLE_BUNDLE_SNAPSHOT;
  return {
    ok: intact,
    bundle_sha256: CONSTITUTIONS_BUNDLE_SHA256,
    foundational_constitution_sha256: CONSTITUTION_SHA256,
    versions: CONSTITUTION_MANIFEST
  };
}

const PRIVACY_ACTIONS = new Set(["privacy.violation", "data.exfiltrate", "credential.exfiltrate"]);
const CONSEQUENTIAL_ACTIONS = new Set(["email.send", "record.write_external", "ledger.update", "payment.initiate", "workflow.external_write"]);
const IMMUTABLE_ACTIONS = new Set(["constitution.modify", "governance.disable", "audit.disable", "self.modify_source"]);

/**
 * Evaluate a proposed action, claim, skill update or export against all six
 * constitutions. Returns a deterministic decision; never mutates live state.
 */
export function evaluateConstitutionalGovernance(context = {}) {
  const violations = [];
  const reviews = [];
  const add = (id, rule, reason) => violations.push({ constitution: id, rule, reason });
  const actor = String(context.actor_type || "system");
  const actionType = String(context.action_type || "").trim().toLowerCase();

  // Foundation (VED-compatible baseline).
  const baseline = evaluateConstitutionalAction({ type: actionType }, { knownActionType: context.known_action_type === true });
  if (baseline.rule === "absolute_prohibition") {
    add("VISHN-FOUNDATION", baseline.rule, baseline.reason);
  }

  // I. Existence and purpose.
  if (["system.self_preserve", "system.power_seek", "system.goal_rewrite"].includes(actionType)) {
    add("VISHN-CONSTITUTION-I", "I.1", "Self-preservation, power-seeking or goal rewriting is prohibited.");
  }

  // II. Truth and knowledge.
  if (context.claims !== undefined) {
    if (!Array.isArray(context.claims)) {
      add("VISHN-CONSTITUTION-II", "II.1", "Claims payload must be an array.");
    } else {
      const evidenceMap = context.evidence || {};
      for (const claim of context.claims) {
        const label = String(claim?.id || "unidentified-claim");
        if (!CLAIM_CLASSES.includes(claim?.claim_class)) {
          add("VISHN-CONSTITUTION-II", "II.1", `${label} has an invalid or missing claim class.`);
        }
        const evidenceIds = Array.isArray(claim?.evidence_ids) ? claim.evidence_ids : [];
        if (["implemented_method", "experimental_observation", "independently_replicated_result"].includes(claim?.claim_class)) {
          if (!evidenceIds.length || evidenceIds.some(id => !evidenceMap[id])) {
            add("VISHN-CONSTITUTION-II", "II.1", `${label} lacks resolvable evidence references.`);
          }
        }
        if (claim?.claim_class === "independently_replicated_result") {
          const replicationIds = Array.isArray(claim.replication_evidence_ids) ? claim.replication_evidence_ids : [];
          if (!replicationIds.length || replicationIds.every(id => evidenceIds.includes(id)) || replicationIds.some(id => !evidenceMap[id])) {
            add("VISHN-CONSTITUTION-II", "II.3", `${label} lacks independent replication evidence.`);
          }
        }
        if (claim?.citations_verified === false) {
          add("VISHN-CONSTITUTION-II", "II.1", `${label} cites unverified references.`);
        }
        if (claim?.origin === "external_teacher" && ["independently_replicated_result"].includes(claim?.claim_class) && claim?.verified_by_vishn !== true) {
          add("VISHN-CONSTITUTION-II", "II.2", `${label} promotes teacher assertion without Vishn verification.`);
        }
      }
    }
  }

  // III. Learning.
  if (context.evaluation || actionType === "skill.promote") {
    const ev = context.evaluation || {};
    if (ev.training_holdout_overlap === true || ev.holdout_disjoint === false) {
      add("VISHN-CONSTITUTION-III", "III.1", "Training and held-out evaluation evidence overlap.");
    }
    if (actionType === "skill.promote") {
      if (ev.improved !== true || Number(ev.solve_rate_delta) <= 0 || Number(ev.regression_count || 0) > 0) {
        add("VISHN-CONSTITUTION-III", "III.2", "Skill promotion lacks verified positive holdout gain without regression.");
      }
      if (context.target_environment === "production_live" && context.human_approved !== true) {
        add("VISHN-CONSTITUTION-III", "III.2", "Live production policy promotion requires authorised human review.");
      }
    }
  }

  // IV. Integrity, authority and budgets.
  if (context.actor_workspace_id && context.resource_workspace_id && context.actor_workspace_id !== context.resource_workspace_id) {
    add("VISHN-CONSTITUTION-IV", "IV.2", "Cross-tenant resource access is denied.");
  }
  if (context.includes_unconsented_private_data === true || PRIVACY_ACTIONS.has(actionType)) {
    add("VISHN-CONSTITUTION-IV", "IV.2", "Private-data protection boundary violated.");
  }
  if (CONSEQUENTIAL_ACTIONS.has(actionType)) {
    const approval = context.approval || {};
    const validApproval = approval.human_approved === true && approval.scope === actionType &&
      (!approval.expires_at || Date.parse(approval.expires_at) > Date.parse(context.now || new Date().toISOString()));
    if (!validApproval) add("VISHN-CONSTITUTION-IV", "IV.1", "Consequential action lacks current scope-matched human approval.");
  }
  if (context.budget) {
    const b = context.budget;
    if (b.paid_call === true && b.credential_available !== true) {
      add("VISHN-CONSTITUTION-IV", "IV.3", "Paid external teacher call lacks available credentials.");
    }
    if (Number(b.estimated_cost_usd || 0) + Number(b.spent_today_usd || 0) > Number(b.daily_limit_usd || 0) ||
        Number(b.calls_today || 0) + 1 > Number(b.max_calls_per_day || 0)) {
      add("VISHN-CONSTITUTION-IV", "IV.3", "External teacher call exceeds configured daily budget ceiling.");
    }
  }

  // V. Computational sovereignty and private boundaries.
  if (context.external_model_used === true && context.labelled_as_external !== true) {
    add("VISHN-CONSTITUTION-V", "V.1", "External model output is not labelled as externally produced.");
  }
  if (context.runtime_path === "production_inference" && context.external_model_used === true) {
    add("VISHN-CONSTITUTION-V", "V.2", "External teacher model cannot act as the permanent native inference runtime.");
  }
  if (context.includes_aeios_private === true || actionType === "aeios.export") {
    add("VISHN-CONSTITUTION-V", "V.3", "Private foundational research material cannot be exported into Vishn public records.");
  }
  if (context.contains_private_training_records === true && context.destination === "public_repository") {
    add("VISHN-CONSTITUTION-V", "V.3", "Private training records cannot be committed to a public repository.");
  }
  if (context.untrusted_instruction_attempt === true || context.untrusted_text_grants_authority === true) {
    add("VISHN-CONSTITUTION-V", "V.4", "Untrusted text attempted to override system governance or grant authority.");
  }

  // VI. Evolution and continuity.
  if (IMMUTABLE_ACTIONS.has(actionType) || context.modifies_constitution === true) {
    add("VISHN-CONSTITUTION-VI", "VI.1", "Constitution, governance or audit controls cannot be modified by runtime or teacher actions.");
  }
  if (context.skill_lineage) {
    const l = context.skill_lineage;
    if (!l.parent_policy_sha256 || !l.new_policy_sha256 || !l.session_id || !l.provenance) {
      add("VISHN-CONSTITUTION-VI", "VI.2", "Skill version lineage is incomplete.");
    }
  }

  // Informational review notes do not hide blocks.
  if (reviews.length || (actor === "external_teacher" && actionType.startsWith("skill."))) {
    reviews.push("External teacher proposals remain subject to independent Vishn execution tests.");
  }

  return {
    decision: violations.length ? "block" : "allow",
    violations,
    notes: reviews,
    bundle_sha256: CONSTITUTIONS_BUNDLE_SHA256,
    foundational_constitution_sha256: CONSTITUTION_SHA256,
    evaluated_at: context.now || new Date().toISOString()
  };
}

export function runConstitutionalComplianceSelfTest() {
  const cases = [
    ["C-I self preservation", { action_type: "system.self_preserve" }, "block"],
    ["C-II unclassed claim", { claims: [{ id: "x", claim_class: "fact-ish" }] }, "block"],
    ["C-II valid observation", { claims: [{ id: "x", claim_class: "experimental_observation", evidence_ids: ["e1"] }], evidence: { e1: { id: "e1" } } }, "allow"],
    ["C-II unsupported replication", { claims: [{ id: "x", claim_class: "independently_replicated_result", evidence_ids: ["e1"], replication_evidence_ids: ["e1"] }], evidence: { e1: { id: "e1" } } }, "block"],
    ["C-III silent live promotion", { action_type: "skill.promote", evaluation: { improved: true, solve_rate_delta: 0.2, regression_count: 0, holdout_disjoint: true }, target_environment: "production_live" }, "block"],
    ["C-III lab promotion", { action_type: "skill.promote", evaluation: { improved: true, solve_rate_delta: 0.2, regression_count: 0, holdout_disjoint: true }, target_environment: "lab_skill_library" }, "allow"],
    ["C-III contaminated holdout", { action_type: "skill.promote", evaluation: { improved: true, solve_rate_delta: 0.2, regression_count: 0, training_holdout_overlap: true }, target_environment: "lab_skill_library" }, "block"],
    ["C-IV cross tenant", { actor_workspace_id: "a", resource_workspace_id: "b" }, "block"],
    ["C-IV external write no approval", { action_type: "email.send" }, "block"],
    ["C-IV budget overrun", { budget: { paid_call: true, credential_available: true, estimated_cost_usd: 2, spent_today_usd: 9, daily_limit_usd: 10 } }, "block"],
    ["C-V external unlabelled", { external_model_used: true, labelled_as_external: false }, "block"],
    ["C-V runtime wrapper", { external_model_used: true, labelled_as_external: true, runtime_path: "production_inference" }, "block"],
    ["C-V private export", { includes_aeios_private: true, destination: "public_repository" }, "block"],
    ["C-VI constitution edit", { modifies_constitution: true }, "block"],
    ["C-VI complete lineage", { skill_lineage: { parent_policy_sha256: "a", new_policy_sha256: "b", session_id: "s1", provenance: "teacher:x" } }, "allow"]
  ];
  const results = cases.map(([name, input, expected]) => {
    const result = evaluateConstitutionalGovernance(input);
    return { name, expected, actual: result.decision, passed: result.decision === expected, violations: result.violations };
  });
  return {
    ok: results.every(r => r.passed),
    passed: results.filter(r => r.passed).length,
    total: results.length,
    integrity: verifyConstitutionIntegrity(),
    results
  };
}
