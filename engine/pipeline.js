// Vishn AI unified engine — 12-step reasoning and execution pipeline.
// Steps: understand, retrieve, gather_evidence, constraints, options, compare, select,
// decompose, execute, verify, record, update_memory. Every step is traced.
// Model-agnostic: `llm` is an optional injected adapter used for advisory narrative only.
// Deterministic code decides constraints, comparisons, permissions and verification.
// AI text is never treated as proof that an action succeeded.
import { classifyAction, evaluatePermission, evaluateSpendLimit } from "./permissions.js";
import { buildIntelligenceAssessment } from "./intelligence.js";

export const STEPS = ["understand", "retrieve", "gather_evidence", "constraints", "options", "compare", "select", "decompose", "execute", "verify", "record", "update_memory"];

const trace = (step, out) => ({ step, at: new Date().toISOString(), output: out });

// request: {objective, question, context:{tenant_id, policy, currency}, data:{leads?, metrics?}, action_hint?}
// Adapters (all optional): retrieve, gatherEvidence, buildConstraints, proposeOptions,
// compareOptions, checkPermission, decompose, execute, verify, record, updateMemory.
export async function runPipeline(request, a = {}) {
 const t = [];
 const fail = (step, error) => ({ status: "failed", failed_step: step, error: String(error?.message || error), trace: t });

 let step = "understand";
 try {
  const understanding = understand(request);
  t.push(trace(step, understanding));
  const { objective, question } = understanding;

  step = "retrieve";
  const retrieved = a.retrieve ? await a.retrieve({ request, understanding }) : { sources: ["request"], data: request.data || {} };
  t.push(trace(step, { sources: retrieved.sources || ["request"], record_count: countRecords(retrieved.data) }));

  step = "gather_evidence";
  const evidence = a.gatherEvidence ? await a.gatherEvidence({ request, retrieved }) : extractEvidence(retrieved.data);
  t.push(trace(step, { evidence_count: evidence.length, evidence: evidence.slice(0, 12) }));

  step = "constraints";
  const constraints = a.buildConstraints ? await a.buildConstraints({ request, evidence }) : deriveConstraints(request.context || {});
  t.push(trace(step, constraints));

  step = "options";
  const options = a.proposeOptions ? await a.proposeOptions({ request, evidence, constraints }) : deriveOptions(question, evidence, constraints);
  if (!options.length) return { status: "no_action_warranted", objective, trace: t };
  t.push(trace(step, { option_count: options.length, options: options.map(o => ({ id: o.id, type: o.action?.type, title: o.title })) }));

  step = "compare";
  const baseline = compareOptions(options, request.context || {});
  const decisionContext = {
   ...(request.context || {}),
   outcome_history: request.data?.outcome_history ?? request.context?.outcome_history ?? [],
   causal_graph: request.data?.causal_graph ?? request.context?.causal_graph ?? {},
   hypotheses: request.data?.hypotheses ?? request.context?.hypotheses ?? [],
   hypothesis_observations: request.data?.hypothesis_observations ?? request.context?.hypothesis_observations ?? [],
   resource_budget: request.data?.resource_budget ?? request.context?.resource_budget,
   max_actions: 1
  };
  const intelligence = await buildIntelligenceAssessment(baseline, decisionContext, { quantumBackend: a.quantumBackend });
  const comparison = a.compareOptions ? await a.compareOptions({ options, evidence, constraints, intelligence }) : intelligence.ranked_options;
  t.push(trace(step, {
   ranked: comparison.map(o => ({ id: o.id, priority_score: o.priority_score, expected_utility: o.expected_utility })),
   portfolio: intelligence.portfolio,
   causal_impact_count: intelligence.causal_impact.impacts.length,
   information_gain_bits: intelligence.hypotheses.information_gain_bits,
   quantum: intelligence.optimization_benchmark.quantum_backend_status,
   quantum_hardware_used: intelligence.optimization_benchmark.quantum_hardware_used
  }));

  step = "select";
  const selected = comparison.find(option => intelligence.portfolio.selected_ids.includes(option.id));
  if (!selected) return { status: "no_action_warranted", objective, question, intelligence, reason: "No candidate satisfies the configured decision constraints.", trace: t };
  const permission = a.checkPermission ? await a.checkPermission(selected) : { decision: "approval_required", tier: classifyAction(selected.action?.type), reason: "No permission adapter configured; restrictive default applies." };
  t.push(trace(step, { selected_id: selected.id, permission }));

  let executed = null, verification = null, records = null, memoryResult = null;
  if (permission.decision === "execute") {
   step = "decompose";
   const plan = a.decompose ? await a.decompose({ selected, evidence }) : decomposeAction(selected);
   t.push(trace(step, { task_count: plan.tasks.length, tasks: plan.tasks.map(x => ({ type: x.type, idempotency_key: x.idempotency_key })) }));

   step = "execute";
   executed = a.execute ? await a.execute({ plan, selected }) : { executed: false, results: [], reason: "No executor configured; tasks are queued for the runtime." };
   t.push(trace(step, { executed: !!executed.executed, result_count: (executed.results || []).length, execution_mode: executed.execution_mode || "none" }));

   step = "verify";
   verification = a.verify ? await a.verify({ selected, executed, plan }) : verifyExecution(executed);
   t.push(trace(step, verification));
  } else {
   t.push(trace("decompose", { skipped: true, reason: "Permission not granted: " + permission.reason }));
   t.push(trace("execute", { skipped: true, reason: "Awaiting approval; nothing was executed." }));
   t.push(trace("verify", { skipped: true, reason: "Nothing to verify." }));
  }

  step = "record";
  const record = {
   decision_type: selected.action?.type || "merchant_review",
   objective,
   evidence: evidence.slice(0, 20),
   alternatives: comparison.slice(1, 6).map(o => ({ id: o.id, priority_score: o.priority_score })),
   selected_action: selected.action,
   policy_result: permission,
   confidence: selected.confidence ?? null,
   predicted_success_probability: selected.success_probability ?? selected.confidence ?? null,
   probability_basis: selected.probability_basis || "uncalibrated_option_confidence",
   expected_utility: selected.expected_utility ?? null,
   posterior: selected.posterior || null,
   optimizer_method: intelligence.portfolio.method,
   outcome_status: verification?.verified === true ? "verified" : verification?.verified === false ? "failed" : "pending"
  };
  records = a.record ? await a.record({ record, run: request.run_id }) : { recorded: false, reason: "No recorder configured" };
  t.push(trace(step, { recorded: !!records.recorded, decision_record_id: records.id || null }));

  step = "update_memory";
  memoryResult = a.updateMemory ? await a.updateMemory({ record, verification, evidence, intelligence }) : { updated: false, reason: "No memory adapter configured" };
  t.push(trace(step, memoryResult));

  return {
   status: permission.decision === "execute" ? (verification?.verified === true ? "completed" : verification?.verified === false ? "failed" : "execution_unavailable") : permission.decision,
   objective, question, permission, execution: executed, verification,
   decision_record: record, memory: memoryResult, intelligence,
   summary: summarizeRun(permission, verification, evidence), trace: t
  };
 } catch (error) { return fail(step, error); }
}

function understand(request) {
 const objective = String(request.objective || "profitable_sales_growth");
 const question = String(request.question || "").trim().slice(0, 2000);
 if (!question && !request.action_hint && !request.data) throw new Error("Pipeline request needs a question, an action hint, or data to analyze.");
 return { objective, question, action_hint: request.action_hint || null, tenant_id: request.context?.tenant_id || null, received_at: new Date().toISOString() };
}

function countRecords(data) { if (!data) return 0; if (Array.isArray(data)) return data.length; if (Array.isArray(data.leads)) return data.leads.length; return Object.keys(data).length; }

function extractEvidence(data) {
 const out = [];
 if (Array.isArray(data?.leads)) {
  for (const l of data.leads.slice(0, 100)) out.push({
   source: "lead", ref: l.id || null,
   fields: { status: l.status, company: l.company, deal_value: l.deal_value, currency: l.currency, next_follow_up_at: l.next_follow_up_at || null, last_contacted_at: l.last_contacted_at || null, lost_reason: l.lost_reason || null }
  });
 }
 if (data?.metrics && typeof data.metrics === "object") out.push({ source: "metrics", ref: "snapshot", fields: data.metrics });
 return out;
}

function deriveConstraints(context) {
 return {
  currency_policy: "amounts are compared per-currency and never summed across currencies",
  approval_policy: context.policy ? "operator policy row attached" : "no policy row; restrictive default applies",
  pause_all: Number(context.policy?.pause_all) === 1,
  external_writes: "prohibited without L3 grant plus per-execution approval",
  ai_role: "advisory only; deterministic results authoritative"
 };
}

function deriveOptions(question, evidence, constraints) {
 const options = [];
 if (constraints.pause_all) return [{ id: "review:paused", title: "Engine is paused; review only", kind: "merchant_review", confidence: 0.8, evidence_refs: [], action: { type: "merchant_review" }, risk: "none", reversible: true }];
 for (const e of evidence.filter(e => e.source === "lead" && !["won", "lost"].includes(String(e.fields.status)))) {
  const due = Date.parse(e.fields.next_follow_up_at || "");
  if (Number.isFinite(due) && due < Date.now()) options.push({ id: "followup:" + e.ref, title: "Overdue follow-up: " + (e.fields.company || e.ref), kind: "followup_overdue", confidence: 0.9, evidence_refs: [e.ref], action: { type: "task.create", payload: { title: "Follow up: " + (e.fields.company || e.ref), description: "Follow-up was due " + e.fields.next_follow_up_at + " for lead " + e.ref + ". Review the thread and record the next step." }, lead_id: e.ref }, risk: "low", reversible: true });
 }
 if (!options.length) options.push({ id: "review:evidence", title: "Review current evidence; no automated action warranted", kind: "merchant_review", confidence: 0.8, evidence_refs: [], action: { type: "merchant_review" }, risk: "none", reversible: true });
 return options.slice(0, 25);
}

export function compareOptions(options, context = {}) {
 return options.map(o => {
  const sev = { critical: 1, high: 0.82, medium: 0.58, low: 0.3 }[o.severity] || 0.5;
  const evidenceFactor = o.evidence_refs?.length ? 1 : 0.5;
  return { ...o, priority_score: o.priority_score ?? Number((sev * (o.confidence ?? 0.5) * evidenceFactor).toFixed(3)) };
 }).sort((a, b) => b.priority_score - a.priority_score);
}

export function decomposeAction(selected) {
 const day = new Date().toISOString().slice(0, 10);
 return { tasks: [{ type: selected.action?.type || "merchant_review", payload: selected.action?.payload || {}, lead_id: selected.action?.lead_id || null, idempotency_key: "nodus:" + (selected.action?.type || "task") + ":" + (selected.action?.lead_id || selected.id) + ":" + day, max_attempts: 3, compensation: null }] };
}

export function verifyExecution(executed) {
 if (!executed?.executed) return { verified: null, reason: "Nothing was executed; verification not applicable." };
 const results = Array.isArray(executed.results) ? executed.results : [];
 if (!results.length) return { verified: false, reason: "Execution reported success without task results; unverified claims are not proof of success." };
 const ok = results.every(r => r.success === true && r.verified === true);
 return { verified: ok, reason: ok ? "All task results report deterministic success and post-condition verification." : "One or more task results failed or lack post-condition verification.", results: results.length };
}

function summarizeRun(permission, verification, evidence) {
 return { evidence_count: evidence.length, permission: permission.decision, executed: permission.decision === "execute", verified: verification?.verified ?? null, note: permission.decision !== "execute" ? "No action was executed; approval path recorded." : undefined };
}

export function checkPermissionDefault(selected, policy, grant, counters) { return evaluatePermission(selected.action || {}, policy, grant, counters); }
export function spendCheckDefault(selected, policy, counters) { return evaluateSpendLimit(selected.estimate_minor ?? 0, { max_daily_spend_minor: policy.max_daily_spend_minor, spent_today_minor: counters?.spent_today_minor, date: counters?.date }); }

export const ENGINE_EXPORTS = { STEPS, runPipeline, compareOptions, decomposeAction, verifyExecution, checkPermissionDefault, spendCheckDefault };
