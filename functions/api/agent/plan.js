import { isAdmin, json } from "../../_lib/admin.js";
import { runPipeline } from "../../../engine/pipeline.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const objective = typeof body.objective === "string" ? body.objective.trim() : "";
  const context = typeof body.context === "string" ? body.context.trim() : "";
  if (!objective || objective.length > 1200 || context.length > 6000) return json({ error: "Objective is required (max 1200 chars); context must be under 6000 chars" }, 400);
  let pipeline;
  try {
    const [leadResult, activityResult, memoryResult] = await Promise.all([
      db.prepare("SELECT id,name,email,company,role,need,status,sales_notes,next_follow_up_at,last_contacted_at,next_action,created_at FROM leads ORDER BY created_at DESC LIMIT 250").all(),
      db.prepare("SELECT lead_id,activity_type,body,created_at FROM lead_activities ORDER BY created_at DESC LIMIT 500").all(),
      db.prepare("SELECT memory_key,memory_value FROM business_memory ORDER BY updated_at DESC LIMIT 30").all()
    ]);
    pipeline = await runPipeline({
      objective,
      question: context || "Construct an evidence-backed internal operating plan from the current workspace records.",
      action_hint: "pipeline_review",
      context: { tenant_id: "founder", policy: {}, business_memory: memoryResult.results || [] },
      data: { leads: leadResult.results || [], activities: activityResult.results || [] }
    });
  } catch (error) { return json({ error: String(error?.message || "Native planning pipeline failed.") }, 503); }
  const plan = {
    executive_summary: pipeline.summary?.note || "Native decision pipeline completed a bounded review.",
    facts: pipeline.trace?.find(step => step.step === "gather_evidence")?.output?.evidence || [],
    assumptions: [],
    unknowns: ["Workspace records may not contain every relevant customer event or external obligation."],
    priorities: pipeline.intelligence?.ranked_options || [],
    selected_decision: pipeline.trace?.find(step => step.step === "select")?.output || null,
    execution_status: pipeline.status,
    execution: pipeline.execution || null,
    verification: pipeline.verification || null,
    decision_intelligence: pipeline.intelligence || null,
    trace: pipeline.trace || [],
    limits: ["No external model was used.", "No external action was executed.", "Approval is required before any controlled action."]
  };
  const id = crypto.randomUUID(), createdAt = new Date().toISOString();
  try {
    await db.prepare("INSERT INTO agent_runs (id,tenant_id,run_type,status,input_json,output_json,created_at,updated_at) VALUES (?,'founder','business_plan','waiting_approval',?,?,?,?)")
      .bind(id, JSON.stringify({ objective, context }), JSON.stringify({ engine: "NODUS Native Deterministic Intelligence", plan }), createdAt, createdAt).run();
  } catch { return json({ error: "Agent run could not be recorded. Apply schema/0003_agent_operations.sql." }, 503); }
  return json({ id, status: "waiting_approval", engine: "NODUS Native Deterministic Intelligence", mode: "native_deterministic", created_at: createdAt, plan,
    execution: "No external actions were executed. The selected decision remains subject to the workspace permission and approval system." }, 201);
}

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  try {
    const result = await db.prepare("SELECT id,json_extract(input_json,'$.objective') AS objective,status,created_at,updated_at FROM agent_runs WHERE tenant_id='founder' AND run_type='business_plan' ORDER BY created_at DESC LIMIT 50").all();
    return json({ runs: result.results || [] });
  } catch { return json({ error: "Apply schema/0001_initial.sql and schema/0003_agent_operations.sql first" }, 503); }
}
