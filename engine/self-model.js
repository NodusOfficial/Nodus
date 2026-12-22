/**
 * Runtime self-model: a machine-readable account of what this process can do,
 * what it has observed, and what it cannot currently establish.
 *
 * This is operational introspection, not consciousness or subjective awareness.
 */
const clean = value => typeof value === "string" ? value.trim() : "";
const unique = values => [...new Set(values)];

const DEFAULT_CAPABILITIES = [
  { id: "operational_state", label: "Represent supplied operational state", mode: "implemented", evidence: "engine/intelligence-cycle.js" },
  { id: "evidence_grounding", label: "Require references for selected operational candidates", mode: "implemented", evidence: "engine/intelligence-cycle.js" },
  { id: "specialist_coordination", label: "Assign registered specialist capabilities", mode: "implemented", evidence: "engine/intelligence-cycle.js" },
  { id: "independent_verification", label: "Require specialist verification before accepting completion", mode: "implemented", evidence: "engine/intelligence-cycle.js" },
  { id: "bounded_control", label: "Propose bounded control corrections from supplied metrics", mode: "implemented", evidence: "engine/operational-control.js" },
  { id: "general_language_intelligence", label: "Unrestricted general-purpose language reasoning", mode: "not_implemented", evidence: null },
  { id: "external_business_execution", label: "Execute actions in connected business systems", mode: "not_connected", evidence: null },
  { id: "continuous_online_learning", label: "Continuously update production policy from live outcomes", mode: "not_implemented", evidence: null },
  { id: "independent_research_discovery", label: "Identify declared capability gaps and retrieve scholarly metadata", mode: "partial", evidence: "engine/autonomous-research.js" },
  { id: "research_synthesis", label: "Independently synthesise literature and originate validated hypotheses", mode: "not_implemented", evidence: null },
  { id: "continuous_self_evolution", label: "Continuously evaluate and evolve production capabilities", mode: "not_implemented", evidence: null },
  { id: "candidate_shadow_deployment", label: "Shadow-deploy and monitor versioned candidates", mode: "not_implemented", evidence: null }
];

/**
 * Build an inspectable self-model from declared runtime facts.
 * The caller supplies health observations; unknown health remains unknown.
 */
export function buildSelfModel(input = {}) {
  const now = input.now instanceof Date ? input.now : new Date(input.now || Date.now());
  if (!Number.isFinite(now.getTime())) throw new Error("now must be a valid date.");

  const capabilities = Array.isArray(input.capabilities) ? input.capabilities : DEFAULT_CAPABILITIES;
  const normalized = capabilities.map((item, index) => {
    if (!item || typeof item !== "object" || !clean(item.id)) throw new Error("Each capability requires an id.");
    const mode = clean(item.mode) || "unknown";
    if (!["implemented", "partial", "not_implemented", "not_connected", "degraded", "unknown"].includes(mode)) {
      throw new Error("Unsupported capability mode: " + mode);
    }
    return Object.freeze({
      id: clean(item.id),
      label: clean(item.label) || clean(item.id),
      mode,
      evidence: clean(item.evidence) || null,
      observed_at: item.observed_at || null,
      detail: clean(item.detail) || null
    });
  });
  const ids = normalized.map(item => item.id);
  if (unique(ids).length !== ids.length) throw new Error("Capability ids must be unique.");

  const observations = Array.isArray(input.observations) ? input.observations : [];
  const health = observations.map(item => {
    if (!item || typeof item !== "object" || !clean(item.component)) throw new Error("Health observations require a component.");
    const status = clean(item.status);
    if (!["healthy", "degraded", "failed", "unknown"].includes(status)) throw new Error("Invalid health status.");
    return Object.freeze({
      component: clean(item.component),
      status,
      observed_at: item.observed_at || null,
      evidence: clean(item.evidence) || null
    });
  });

  const blockers = unique([
    ...normalized.filter(item => ["not_implemented", "not_connected", "degraded", "unknown"].includes(item.mode)).map(item => item.id),
    ...health.filter(item => item.status === "failed" || item.status === "degraded" || item.status === "unknown").map(item => "health:" + item.component)
  ]);

  return Object.freeze({
    system: "Vishn AI",
    model: "runtime_self_model",
    semantics: "declared_capability_and_observed_health",
    generated_at: now.toISOString(),
    awareness_boundary: "This is operational introspection. It does not imply consciousness, subjective experience or unrestricted understanding.",
    capability_summary: {
      total: normalized.length,
      implemented: normalized.filter(item => item.mode === "implemented").length,
      partial: normalized.filter(item => item.mode === "partial").length,
      unavailable: normalized.filter(item => ["not_implemented", "not_connected"].includes(item.mode)).length
    },
    capabilities: normalized,
    health,
    health_status: health.length ? (health.some(item => item.status === "failed") ? "failed" : health.some(item => item.status !== "healthy") ? "degraded_or_unknown" : "healthy") : "not_observed",
    blockers,
    claims_policy: "Only declared capabilities and supplied observations are reported; absent evidence is not inferred as success."
  });
}
