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

export function buildImprovementCandidate({ signalType, category, occurrenceCount = 1, workspaceId = "", evidence = {}, now = new Date() } = {}) {
  if (!Object.hasOwn(PROPOSAL_TEMPLATES, signalType)) return null;
  const count = Number.isFinite(Number(occurrenceCount)) ? Math.max(0, Number(occurrenceCount)) : 0;
  if (count < 2) return null;
  const template = PROPOSAL_TEMPLATES[signalType];
  const investigation = buildInvestigationPlan({ signalType, category, occurrenceCount: count, evidence });
  const safeCategory = String(category || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "unknown";
  const timestamp = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const proposalKey = signalType + ":" + safeCategory;
  return {
    workspace_id: String(workspaceId),
    proposal_key: proposalKey,
    title: template.title,
    hypothesis: template.hypothesis,
    proposed_change: { ...template.change, failure_class: safeCategory, recurrence_count: count, investigation },
    investigation,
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


const INVESTIGATION_TARGETS = {
  task_verification: {
    subsystem: "worker_persistence_verification",
    likely_causes: ["proposal-to-row normalization drift", "partial writes or stale reads", "incorrect automatic-resolution eligibility"],
    inspect_files: ["workers/sales-agent.js", "engine/commitments.js"],
    regression_tests: ["tests/public-source-worker.test.js", "tests/engine.test.js"],
    diagnostic_steps: ["compare deterministic expected task keys with persisted rows", "inspect missing and mismatched fields separately", "replay the same fixture twice to test idempotency", "verify workspace predicates on every read and write"],
    required_evidence: ["sanitized mismatch counts", "expected and persisted row counts", "reproduction fixture identifier"]
  },
  database: {
    subsystem: "database_persistence",
    likely_causes: ["migration/schema mismatch", "constraint violation", "workspace-scoped query mismatch"],
    inspect_files: ["workers/sales-agent.js", "schema/0025_improvement_control_plane.sql"],
    regression_tests: ["tests/migrations.test.js", "tests/public-source-worker.test.js"],
    diagnostic_steps: ["identify the failing statement and migration version", "compare deployed schema with the migration chain", "reproduce against an isolated database fixture", "verify composite workspace keys and rollback behavior"],
    required_evidence: ["sanitized SQLite error class", "migration version", "statement operation name"]
  },
  network: {
    subsystem: "external_source_transport",
    likely_causes: ["upstream timeout or transient failure", "response rejected by source safety policy", "provider connectivity or DNS failure"],
    inspect_files: ["engine/public-source-observer.js", "workers/sales-agent.js"],
    regression_tests: ["tests/public-source-observer.test.js", "tests/public-source-worker.test.js"],
    diagnostic_steps: ["separate transport errors from policy rejections", "replay with a deterministic fetch fixture", "verify timeout and response-size bounds", "confirm retries do not duplicate observations"],
    required_evidence: ["sanitized error class", "HTTP status when available", "retry count"]
  },
  ai_output: {
    subsystem: "intelligence_output_contract",
    likely_causes: ["provider unavailable or rate-limited", "malformed or truncated model response", "output schema or evidence validation mismatch"],
    inspect_files: ["engine/sales-agent-output.js", "workers/sales-agent.js"],
    regression_tests: ["tests/sales-agent-output.test.js", "tests/public-source-worker.test.js"],
    diagnostic_steps: ["separate provider errors from response-normalization errors", "replay a redacted response fixture", "test malformed, oversized and missing-field outputs", "verify deterministic fallback remains available"],
    required_evidence: ["provider error class", "normalizer rejection code", "fallback completion status"]
  },
  unknown: {
    subsystem: "unclassified_worker_failure",
    likely_causes: ["failure signature is not covered by current classifiers"],
    inspect_files: ["workers/sales-agent.js", "engine/improvement-engine.js"],
    regression_tests: ["tests/public-source-worker.test.js", "tests/improvement-engine.test.js"],
    diagnostic_steps: ["collect a redacted stack and operation boundary", "identify the smallest reproducible input fixture", "classify the failure before proposing a code change"],
    required_evidence: ["redacted stack fingerprint", "operation boundary", "reproduction fixture identifier"]
  }
};

export function buildInvestigationPlan({ signalType, category, occurrenceCount = 0, evidence = {} } = {}) {
  if (!Object.hasOwn(PROPOSAL_TEMPLATES, signalType)) return null;
  const safeCategory = String(category || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "unknown";
  const target = INVESTIGATION_TARGETS[safeCategory] || INVESTIGATION_TARGETS.unknown;
  const safeEvidence = evidence && typeof evidence === "object" && !Array.isArray(evidence) ? evidence : {};
  const observedCounters = Object.fromEntries(Object.entries(safeEvidence)
    .filter(([key, value]) => /^[a-z_]{1,40}$/.test(key) && Number.isFinite(Number(value)))
    .slice(0, 12)
    .map(([key, value]) => [key, Number(value)]));
  return {
    status: "hypothesis_for_human_investigation",
    subsystem: target.subsystem,
    failure_class: safeCategory,
    recurrence_count: Math.max(0, Number(occurrenceCount) || 0),
    likely_causes: [...target.likely_causes],
    inspect_files: [...target.inspect_files],
    regression_tests: [...target.regression_tests],
    diagnostic_steps: [...target.diagnostic_steps],
    required_evidence: [...target.required_evidence],
    observed_counters: observedCounters,
    root_cause_confirmed: false,
    code_generated: false,
    production_mutation: false
  };
}

export async function recordImprovementSignal(db, { workspaceId, signalType, category, summary, evidence = {}, now = new Date() }) {
  if (!Object.hasOwn(PROPOSAL_TEMPLATES, signalType)) throw new Error("Unsupported improvement signal type");
  const timestamp = now.toISOString();
  const safeCategory = String(category || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "unknown";
  const fingerprint = signalType + ":" + safeCategory;
  const signalId = crypto.randomUUID();
  const safeSummary = String(summary || "Repeated system failure detected").replace(/[\r\n\t]+/g, " ").slice(0, 240);
  const safeEvidence = JSON.stringify(evidence && typeof evidence === "object" && !Array.isArray(evidence) ? evidence : {});
  await db.prepare("INSERT INTO customer_improvement_signals (id,workspace_id,signal_type,fingerprint,category,summary,evidence_json,occurrence_count,first_seen_at,last_seen_at,status) VALUES (?,?,?,?,?,?,?,1,?,?,'observing') ON CONFLICT(workspace_id,fingerprint) DO UPDATE SET occurrence_count=customer_improvement_signals.occurrence_count+1,last_seen_at=excluded.last_seen_at,summary=excluded.summary,evidence_json=excluded.evidence_json")
    .bind(signalId, workspaceId, signalType, fingerprint, safeCategory, safeSummary, safeEvidence, timestamp, timestamp).run();
  const signal = await db.prepare("SELECT id,occurrence_count,status FROM customer_improvement_signals WHERE workspace_id=? AND fingerprint=?")
    .bind(workspaceId, fingerprint).first();
  const candidate = buildImprovementCandidate({ signalType, category: safeCategory, occurrenceCount: signal?.occurrence_count, workspaceId, evidence, now });
  if (!candidate) return { signal_id: signal?.id || signalId, occurrence_count: Number(signal?.occurrence_count || 1), proposal_created: false };
  const proposalId = crypto.randomUUID();
  await db.prepare("INSERT INTO customer_improvement_proposals (id,workspace_id,signal_id,proposal_key,title,hypothesis,proposed_change_json,validation_plan_json,risk_level,approval_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'proposed',?,?) ON CONFLICT(workspace_id,proposal_key) DO NOTHING")
    .bind(proposalId, workspaceId, signal.id, candidate.proposal_key, candidate.title, candidate.hypothesis,
      JSON.stringify(candidate.proposed_change), JSON.stringify(candidate.validation_plan), candidate.risk_level, timestamp, timestamp).run();
  await db.prepare("UPDATE customer_improvement_signals SET status='proposal_created' WHERE workspace_id=? AND fingerprint=? AND status='observing'")
    .bind(workspaceId, fingerprint).run();
  return { signal_id: signal.id, occurrence_count: Number(signal.occurrence_count), proposal_created: true, proposal_key: candidate.proposal_key, investigation: candidate.investigation };
}
