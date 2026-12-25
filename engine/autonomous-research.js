/**
 * Autonomous research coordinator.
 * Discovers gaps from the live self-model and recorded failures, retrieves
 * external source metadata through an injected provider, creates falsifiable
 * research records only when measurable protocols exist, and runs registered
 * experiments under the constitutional research kernel.
 *
 * Source retrieval is not source verification. This module does not generate
 * arbitrary code, mutate production, amend the constitution, or promote a
 * candidate. The host supplies persistence, network retrieval and isolation.
 */
import { runConstitutionalResearchCycle } from "./research-cycle.js";

const clean = value => typeof value === "string" ? value.trim() : "";
const iso = value => {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  if (!Number.isFinite(date.getTime())) throw new Error("now must be a valid date.");
  return date.toISOString();
};
const boundedInt = (value, fallback, max, name) => {
  const n = Math.floor(Number(value ?? fallback));
  if (!Number.isFinite(n) || n < 1 || n > max) throw new Error(name + " is outside permitted bounds.");
  return n;
};

function normalizeGap(gap, origin) {
  const id = clean(gap?.id);
  const question = clean(gap?.question || gap?.label);
  if (!id || !question) return null;
  return {
    id, question, origin,
    severity: ["critical", "high", "medium", "low"].includes(gap.severity) ? gap.severity : "medium",
    metric: clean(gap.metric) || null,
    baseline: gap.baseline !== null && gap.baseline !== undefined && Number.isFinite(Number(gap.baseline)) ? Number(gap.baseline) : null,
    target: gap.target !== null && gap.target !== undefined && Number.isFinite(Number(gap.target)) ? Number(gap.target) : null,
    experiment_id: clean(gap.experiment_id) || null,
    protocol: clean(gap.protocol) || null
  };
}

/** Identify research gaps without pretending that missing capabilities exist. */
export function identifyResearchGaps(input = {}) {
  const gaps = [];
  const capabilities = Array.isArray(input.self_model?.capabilities) ? input.self_model.capabilities : [];
  for (const capability of capabilities) {
    const mode = clean(capability?.mode);
    if (!["partial", "not_implemented", "not_connected", "degraded", "unknown"].includes(mode)) continue;
    const id = clean(capability.id);
    if (!id) continue;
    gaps.push(normalizeGap({
      id: "capability:" + id,
      question: "Investigate the limitation: " + (clean(capability.label) || id),
      severity: mode === "degraded" ? "high" : "medium"
    }, "runtime_self_model"));
  }
  for (const item of Array.isArray(input.open_questions) ? input.open_questions : []) {
    gaps.push(normalizeGap(item, "open_question"));
  }
  for (const failure of Array.isArray(input.failures) ? input.failures : []) {
    if (failure?.resolved === true) continue;
    gaps.push(normalizeGap({
      id: "failure:" + clean(failure.id),
      question: clean(failure.question || failure.summary),
      severity: failure.severity || "high",
      metric: failure.metric,
      baseline: failure.baseline,
      target: failure.target,
      experiment_id: failure.experiment_id,
      protocol: failure.protocol
    }, "observed_failure"));
  }
  const byId = new Map();
  for (const gap of gaps.filter(Boolean)) if (!byId.has(gap.id)) byId.set(gap.id, gap);
  const rank = { critical: 0, high: 1, medium: 2, low: 3 };
  return [...byId.values()].sort((a, b) => rank[a.severity] - rank[b.severity] || a.id.localeCompare(b.id));
}

function normalizeSource(source, gapId, retrievedAt) {
  const title = clean(source?.title);
  const url = clean(source?.url);
  const doi = clean(source?.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  const arxivId = clean(source?.arxiv_id);
  if (!title || (!url && !doi && !arxivId)) return null;
  const identity = doi ? "doi:" + doi.toLowerCase() : arxivId ? "arxiv:" + arxivId : "url:" + url;
  return Object.freeze({
    source_id: identity, gap_id: gapId, title,
    authors: Array.isArray(source.authors) ? source.authors.map(clean).filter(Boolean).slice(0, 20) : [],
    published_at: clean(source.published_at) || null,
    doi: doi || null, arxiv_id: arxivId || null,
    url: url || (doi ? "https://doi.org/" + doi : "https://arxiv.org/abs/" + arxivId),
    abstract: clean(source.abstract).slice(0, 12000) || null,
    publisher: clean(source.publisher) || null,
    retrieval_query: clean(source.retrieval_query) || null,
    relevance_score: Number.isFinite(Number(source.relevance_score)) ? Number(source.relevance_score) : null,
    relevance_matched_terms: Array.isArray(source.relevance_matched_terms) ? source.relevance_matched_terms.map(clean).filter(Boolean).slice(0, 20) : [],
    relevance_method: clean(source.relevance_method) || null,
    retrieved_at: retrievedAt,
    epistemic_status: "retrieved_unverified",
    verification_note: "Lexical overlap is only a retrieval filter, not a semantic relevance judgment. Metadata and claims remain unverified until independent review."
  });
}

function makeHypothesis(gap, sourceIds) {
  if (!gap.metric || gap.baseline === null || gap.target === null || !gap.protocol) {
    return {
      hypothesis_id: "hypothesis:" + gap.id, gap_id: gap.id,
      status: "needs_operationalisation", statement: null,
      reason: "A measurable outcome, baseline, target and test protocol are required before a falsifiable hypothesis can be registered.",
      source_ids: sourceIds
    };
  }
  return {
    hypothesis_id: "hypothesis:" + gap.id, gap_id: gap.id,
    status: "ready_for_registered_experiment",
    statement: "Under the declared protocol, " + gap.metric + " will change from baseline " +
      gap.baseline + " toward target " + gap.target + ".",
    metric: gap.metric, baseline: gap.baseline, target: gap.target,
    protocol: gap.protocol, experiment_id: gap.experiment_id, source_ids: sourceIds
  };
}

/**
 * Run one bounded, persistent-ready research cycle.
 * searchSources retrieves source metadata; persist must durably store the record.
 */
export async function runAutonomousResearchCycle(input = {}, adapters = {}) {
  if (typeof adapters.searchSources !== "function") throw new Error("searchSources adapter is required.");
  if (typeof adapters.persist !== "function") throw new Error("A durable persist adapter is required.");
  const generatedAt = iso(input.now);
  const maxGaps = boundedInt(input.max_gaps, 8, 8, "max_gaps");
  const maxSources = boundedInt(input.max_sources_per_gap, 5, 5, "max_sources_per_gap");
  const gaps = identifyResearchGaps(input).slice(0, maxGaps);
  const experiments = Array.isArray(adapters.experiments) ? adapters.experiments : [];
  const experimentById = new Map(experiments.map(experiment => [clean(experiment?.id), experiment]));
  const sources = [], hypotheses = [], experimentResults = [], failures = [];

  for (const gap of gaps) {
    try {
      const retrieved = await adapters.searchSources(gap.question.slice(0, 300), { limit: maxSources, gap_id: gap.id });
      const rows = Array.isArray(retrieved) ? retrieved : [];
      const normalized = rows.map(row => normalizeSource(row, gap.id, generatedAt)).filter(Boolean);
      for (const source of normalized) {
        if (!sources.some(existing => existing.source_id === source.source_id)) sources.push(source);
      }
      const hypothesis = makeHypothesis(gap, normalized.map(source => source.source_id));
      hypotheses.push(hypothesis);
      const experiment = gap.experiment_id ? experimentById.get(gap.experiment_id) : null;
      if (experiment && hypothesis.status === "ready_for_registered_experiment") {
        const result = await runConstitutionalResearchCycle({
          now: generatedAt, budget_units: Number(input.experiment_budget_units ?? 10)
        }, { experiments: [experiment] });
        experimentResults.push({ gap_id: gap.id, hypothesis_id: hypothesis.hypothesis_id, result });
      }
    } catch (error) {
      failures.push({ gap_id: gap.id, stage: "source_retrieval_or_experiment", error: String(error?.message || error).slice(0, 300) });
      hypotheses.push({
        hypothesis_id: "hypothesis:" + gap.id, gap_id: gap.id,
        status: "research_cycle_failed", statement: null, source_ids: []
      });
    }
  }

  const record = Object.freeze({
    record_type: "vishn_autonomous_research_cycle", schema_version: 1,
    cycle_id: clean(input.cycle_id) || "research-" + generatedAt.replace(/[^0-9]/g, ""),
    generated_at: generatedAt,
    status: failures.length ? (gaps.length ? "partially_completed" : "no_research_gaps") : gaps.length ? "completed" : "no_research_gaps",
    discovery_method: "runtime_self_model_open_questions_and_observed_failures",
    gaps_discovered: gaps.length, gaps, sources_retrieved: sources.length, sources,
    hypotheses, experiment_results: experimentResults, failures,
    limitations: [
      "Retrieved source metadata is unverified until independently checked.",
      "A hypothesis is not a finding; experiments require a declared protocol and meaningful baselines.",
      "Only pre-registered experiment code is executable; the coordinator does not run arbitrary retrieved code.",
      "This cycle prepares evidence and candidate work; it never changes production code, policy, authority or constitution."
    ],
    production_changed: false, constitution_changed: false, permissions_changed: false
  });
  await adapters.persist(record);
  return record;
}
