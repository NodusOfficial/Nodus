const MAX_TEXT = 1800;
const clean = (value, limit=MAX_TEXT) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export function collectBriefingSourceIds(value, out=new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectBriefingSourceIds(item, out);
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if ((key === "id" || key === "entity_id" || key.endsWith("_id")) && typeof item === "string" && item.length <= 80) out.add(item);
      else if (item && typeof item === "object") collectBriefingSourceIds(item, out);
    }
  }
  return [...out].slice(0, 250);
}

function sourceList(value, allowed) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === "string" && allowed.has(id)))].slice(0, 8);
}

export function validateBriefingAnalysis(value, allowedSourceIds) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Briefing analysis must be a JSON object.");
  const allowed = allowedSourceIds instanceof Set ? allowedSourceIds : new Set(allowedSourceIds || []);
  const executiveSummary = clean(value.executive_summary, 1200);
  const summarySources = sourceList(value.summary_source_ids, allowed);
  if (!executiveSummary || !summarySources.length) throw new Error("The executive summary must cite at least one source record from this briefing.");

  const priorities = (Array.isArray(value.priorities) ? value.priorities : []).map(item => ({
    finding: clean(item?.finding, 320),
    why_it_matters: clean(item?.why_it_matters, 600),
    recommended_next_step: clean(item?.recommended_next_step, 600),
    source_ids: sourceList(item?.source_ids, allowed)
  })).filter(item => item.finding && item.why_it_matters && item.recommended_next_step && item.source_ids.length).slice(0, 5);

  const patterns = (Array.isArray(value.patterns) ? value.patterns : []).map(item => ({
    observation: clean(item?.observation, 500),
    implication: clean(item?.implication, 500),
    source_ids: sourceList(item?.source_ids, allowed)
  })).filter(item => item.observation && item.implication && item.source_ids.length).slice(0, 5);

  const uncertainties = (Array.isArray(value.uncertainties) ? value.uncertainties : []).map(item => ({
    unknown: clean(item?.unknown, 320),
    why_unresolved: clean(item?.why_unresolved, 500),
    evidence_needed: clean(item?.evidence_needed, 500)
  })).filter(item => item.unknown && item.why_unresolved && item.evidence_needed).slice(0, 5);

  return {
    executive_summary: executiveSummary,
    summary_source_ids: summarySources,
    priorities,
    patterns,
    uncertainties,
    interpretation_limits: [
      "This is a derived interpretation of the saved briefing, not a new verification of the underlying business events.",
      "Source records and deterministic briefing calculations remain authoritative.",
      "No external action was executed. Human review is required before acting."
    ],
    review_status: "requires_human_review"
  };
}

