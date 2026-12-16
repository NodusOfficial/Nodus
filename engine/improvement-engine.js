const FAILURE_RULES = [
  { category: "task_verification", pattern: /persisted task state|verification|mismatch/i },
  { category: "ai_output", pattern: /workers ai|ai response|json object|output contract|invalid output/i },
  { category: "database", pattern: /d1|database|sql|constraint|sqlite/i },
  { category: "network", pattern: /fetch|network|timeout|connection|socket|dns/i },
  { category: "unknown", pattern: /.*/ }
];

const PROPOSAL_TEMPLATES = {
  worker_failure: {
    title: "Improve scheduled worker reliability",
    hypothesis: "Repeated worker failures in the same failure class indicate a reliability gap that should be isolated and covered by a regression test.",
    change: { scope: "worker_reliability", actions: ["reproduce_failure", "add_regression_test", "propose_smallest_fix"], production_mutation: false },
    validation: ["reproduce the failure in an isolated test", "run the full worker test suite", "verify tenant isolation and retry behavior", "compare failure rate over a minimum seven-day observation window"],
    risk: "medium"
  },
  verification_failure: {
    title: "Strengthen persisted-output verification",
    hypothesis: "Repeated mismatches between deterministic proposals and persisted rows indicate a gap in write validation or recovery handling.",
    change: { scope: "persistence_verification", actions: ["identify_mismatched_fields", "add_regression_fixture", "propose_transaction_or_retry_change"], production_mutation: false },
    validation: ["reproduce the mismatch with a deterministic fixture", "prove read-after-write verification catches it", "run migration and tenant-isolation tests", "verify no user-created records are modified"],
    risk: "medium"
  },
  ai_analysis_failure: {
    title: "Improve intelligence-output resilience",
    hypothesis: "Repeated AI output failures indicate a prompt, schema, provider, or parsing weakness; deterministic operation must remain available.",
    change: { scope: "ai_output_resilience", actions: ["classify_provider_vs_schema_failure", "add_contract_fixture", "propose_fallback_or_parser_fix"], production_mutation: false },
    validation: ["replay the captured failure class without customer secrets", "test malformed and oversized model output", "verify deterministic analysis still completes", "verify no model output bypasses evidence validation"],
    risk: "low"
  }
};

export function classifyImprovementFailure(value) {
  const message = typeof value === "string" ? value.slice(0, 1000) : String(value?.message || "");
  return FAILURE_RULES.find(rule => rule.pattern.test(message))?.category || "unknown";
}

export function buildImprovementCandidate({ signalType, category, occurrenceCount = 1, workspaceId = "", now = new Date() } = {}) {
  if (!Object.hasOwn(PROPOSAL_TEMPLATES, signalType)) return null;
  const count = Number.isFinite(Number(occurrenceCount)) ? Math.max(0, Number(occurrenceCount)) : 0;
  if (count < 2) return null;
  const template = PROPOSAL_TEMPLATES[signalType];
  const safeCategory = String(category || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "unknown";
  const timestamp = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const proposalKey = signalType + ":" + safeCategory;
  return {
    workspace_id: String(workspaceId),
    proposal_key: proposalKey,
    title: template.title,
    hypothesis: template.hypothesis,
    proposed_change: { ...template.change, failure_class: safeCategory, recurrence_count: count },
    validation_plan: { checks: template.validation, minimum_observation_days: 7, require_human_approval: true },
    risk_level: template.risk,
    approval_status: "proposed",
    generated_at: timestamp,
    guardrails: {
      executable_code_generated: false,
      code_execution_enabled: false,
      production_write_enabled: false,
      automatic_merge_enabled: false,
      automatic_deploy_enabled: false,
      customer_external_actions_enabled: false
    }
  };
}

export async function recordImprovementSignal(db, { workspaceId, signalType, category, summary, evidence = {}, now = new Date() }) {
  if (!Object.hasOwn(PROPOSAL_TEMPLATES, signalType)) throw new Error("Unsupported improvement signal type");
  const timestamp = now.toISOString();
  const safeCategory = String(category || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "unknown";
  const fingerprint = signalType + ":" + safeCategory;
  const signalId = "impsig_" + fingerprint.replace(/[^a-z0-9_-]/gi, "_") + "_" + String(workspaceId).slice(0, 32);
  const safeSummary = String(summary || "Repeated system failure detected").replace(/[\r\n\t]+/g, " ").slice(0, 240);
  const safeEvidence = JSON.stringify(evidence && typeof evidence === "object" && !Array.isArray(evidence) ? evidence : {});
  await db.prepare("INSERT INTO customer_improvement_signals (id,workspace_id,signal_type,fingerprint,category,summary,evidence_json,occurrence_count,first_seen_at,last_seen_at,status) VALUES (?,?,?,?,?,?,?,1,?,?,'observing') ON CONFLICT(workspace_id,fingerprint) DO UPDATE SET occurrence_count=customer_improvement_signals.occurrence_count+1,last_seen_at=excluded.last_seen_at,summary=excluded.summary,evidence_json=excluded.evidence_json")
    .bind(signalId, workspaceId, signalType, fingerprint, safeCategory, safeSummary, safeEvidence, timestamp, timestamp).run();
  const signal = await db.prepare("SELECT id,occurrence_count,status FROM customer_improvement_signals WHERE workspace_id=? AND fingerprint=?")
    .bind(workspaceId, fingerprint).first();
  const candidate = buildImprovementCandidate({ signalType, category: safeCategory, occurrenceCount: signal?.occurrence_count, workspaceId, now });
  if (!candidate) return { signal_id: signal?.id || signalId, occurrence_count: Number(signal?.occurrence_count || 1), proposal_created: false };
  const proposalId = "impprop_" + fingerprint.replace(/[^a-z0-9_-]/gi, "_") + "_" + String(workspaceId).slice(0, 32);
  await db.prepare("INSERT INTO customer_improvement_proposals (id,workspace_id,signal_id,proposal_key,title,hypothesis,proposed_change_json,validation_plan_json,risk_level,approval_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'proposed',?,?) ON CONFLICT(workspace_id,proposal_key) DO NOTHING")
    .bind(proposalId, workspaceId, signal.id, candidate.proposal_key, candidate.title, candidate.hypothesis,
      JSON.stringify(candidate.proposed_change), JSON.stringify(candidate.validation_plan), candidate.risk_level, timestamp, timestamp).run();
  await db.prepare("UPDATE customer_improvement_signals SET status='proposal_created' WHERE workspace_id=? AND fingerprint=? AND status='observing'")
    .bind(workspaceId, fingerprint).run();
  return { signal_id: signal.id, occurrence_count: Number(signal.occurrence_count), proposal_created: true, proposal_key: candidate.proposal_key };
}
