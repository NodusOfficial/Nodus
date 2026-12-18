import { isAdmin, json } from "../../_lib/admin.js";
import { analyzeNativePipeline } from "../../../engine/native-intelligence.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  let body = {};
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "Review the pipeline and recommend internal follow-through.";
  if (instruction.length > 2000) return json({ error: "Instruction exceeds 2,000 characters" }, 400);
  try {
    const [leadResult, memoryResult, taskResult] = await Promise.all([
      db.prepare("SELECT id,name,company,role,business_type,need,status,sales_notes,deal_value,currency,next_follow_up_at,last_contacted_at,next_action,created_at FROM leads ORDER BY created_at DESC LIMIT 250").all(),
      db.prepare("SELECT memory_key,memory_value FROM business_memory ORDER BY updated_at DESC LIMIT 40").all(),
      db.prepare("SELECT title,priority,status,due_at FROM agent_tasks WHERE status NOT IN ('done','cancelled') ORDER BY due_at LIMIT 100").all()
    ]);
    const leads = leadResult.results || [];
    const review = analyzeNativePipeline({ leads });
    const report = {
      executive_summary: "Native review of " + leads.length + " recorded lead(s); " + review.summary.records_flagged + " contain configured follow-through or data-quality signals.",
      pipeline_diagnosis: review.summary,
      priority_leads: review.findings.slice(0, 20).map(item => ({ lead_id: item.lead_id, company: item.company, priority: item.priority, evidence: item.issues, recommended_next_step: "Reconcile the flagged fields with the authoritative source and assign an internal owner." })),
      follow_up_queue: review.findings.filter(item => item.issues.some(issue => issue.code === "overdue_follow_up" || issue.code === "missing_next_action")).slice(0, 20)
        .map(item => ({ lead_id: item.lead_id, reason: item.issues.map(issue => issue.code), approval_required: true })),
      risks: review.findings.filter(item => item.priority === "high").map(item => ({ lead_id: item.lead_id, risk: item.issues.map(issue => issue.code) })),
      missing_information: ["Owner identity and authoritative customer-contact evidence may be incomplete."],
      recommended_operator_actions: review.findings.slice(0, 20).map(item => ({ action: "Review " + item.company, rationale: item.issues.map(issue => issue.code).join(", "), owner: "Unassigned", requires_approval: true, source_refs: item.source_refs })),
      metrics: review.summary,
      business_memory_count: memoryResult.results?.length || 0,
      open_task_count: taskResult.results?.length || 0,
      interpretation_limits: review.limitations,
      engine: review.engine
    };
    const id = crypto.randomUUID(), now = new Date().toISOString();
    await db.prepare("INSERT INTO agent_runs (id,tenant_id,run_type,status,input_json,output_json,created_at,updated_at) VALUES (?,'founder','sales_management_review','waiting_approval',?,?,?,?)")
      .bind(id, JSON.stringify({ instruction, lead_count: leads.length }), JSON.stringify({ engine: review.engine, report }), now, now).run();
    return json({ ok: true, run_id: id, status: "waiting_approval", engine: review.engine, mode: review.mode, evidence_count: leads.length, generated_at: now, report,
      execution_boundary: "Native deterministic analysis only. No customer messages, external writes or commitments were executed." }, 201);
  } catch { return json({ error: "Native sales review failed. Verify migrations 0001, 0003 and 0004." }, 503); }
}
