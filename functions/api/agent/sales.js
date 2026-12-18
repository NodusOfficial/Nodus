import { isAdmin, json } from "../../_lib/admin.js";
import { analyzeSalesPipeline } from "../../../engine/sales-agent.js";
import { buildIntelligenceAssessment } from "../../../engine/intelligence.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  let body = {};
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "Review current pipeline exceptions.";
  if (instruction.length > 2000) return json({ error: "Instruction exceeds 2,000 characters" }, 400);
  try {
    const [leadResult, activityResult, memoryResult] = await Promise.all([
      db.prepare("SELECT id,name,email,company,role,need,status,sales_notes,deal_value,currency,next_follow_up_at,last_contacted_at,next_action,created_at FROM leads ORDER BY created_at DESC LIMIT 250").all(),
      db.prepare("SELECT lead_id,activity_type,body,created_at FROM lead_activities ORDER BY created_at DESC LIMIT 500").all(),
      db.prepare("SELECT memory_key,memory_value FROM business_memory ORDER BY updated_at DESC LIMIT 40").all()
    ]);
    const leads = leadResult.results || [];
    const review = analyzeSalesPipeline({ leads, activities: activityResult.results || [], tenantId: "founder" });
    const options = review.proposals.map(proposal => ({
      id: String(proposal.idempotency_key || proposal.id), title: proposal.title, lead_id: proposal.lead_id,
      action: { type: proposal.type || "sales.follow_up_review" },
      expected_value: Number(proposal.priority_score) || 0, confidence: 0.5, risk_cost: 0
    }));
    const decision = await buildIntelligenceAssessment(options, { max_actions: Math.max(1, Math.min(5, options.length)), outcome_history: [] });
    const selected = new Set(decision.portfolio.selected_ids);
    const report = {
      executive_summary: "Native review of " + leads.length + " recorded lead(s); " + review.summary.proposals + " evidence-backed internal review proposal(s) were created.",
      pipeline_diagnosis: review.summary,
      priority_leads: review.lead_reviews.slice(0, 25),
      follow_up_queue: review.proposals.map(item => ({ lead_id: item.lead_id, reason: item.reason, title: item.title, priority_score: item.priority_score, evidence: item.evidence, requires_approval: true, selected_for_operator_review: selected.has(String(item.idempotency_key || item.id)) })),
      decision_intelligence: { ranked_options: decision.ranked_options, portfolio: decision.portfolio, optimization_benchmark: decision.optimization_benchmark, evidence_policy: decision.evidence_policy },
      risks: review.proposals.map(item => ({ lead_id: item.lead_id, risk: item.reason, evidence: item.evidence })),
      missing_information: ["Customer events outside the recorded activity table are not visible.", "No verified outcome history was supplied to calibrate action success probabilities."],
      recommended_operator_actions: review.proposals.map(item => ({ action: item.title, rationale: item.description, owner: "Unassigned", requires_approval: true, source_refs: item.evidence.map(e => ({ lead_id: item.lead_id, field: e.field })) })),
      business_memory_count: memoryResult.results?.length || 0,
      interpretation_limits: ["Priority scores are operational review scores, not win probabilities.", "Bayesian priors remain uncalibrated until verified outcome history exists.", "No customer communication or external record mutation was performed."],
      engine: "NODUS Native Deterministic Intelligence"
    };
    const id = crypto.randomUUID(), now = new Date().toISOString();
    await db.prepare("INSERT INTO agent_runs (id,tenant_id,run_type,status,input_json,output_json,created_at,updated_at) VALUES (?,'founder','sales_management_review','waiting_approval',?,?,?,?)")
      .bind(id, JSON.stringify({ instruction, lead_count: leads.length }), JSON.stringify({ engine: report.engine, report }), now, now).run();
    return json({ ok: true, run_id: id, status: "waiting_approval", engine: report.engine, mode: "native_deterministic", evidence_count: leads.length, generated_at: now, report,
      execution_boundary: "Native deterministic analysis and portfolio ranking only. No customer messages, external writes or commitments were executed." }, 201);
  } catch { return json({ error: "Native sales review failed. Verify the leads, lead_activities, business_memory and agent_runs schemas." }, 503); }
}
