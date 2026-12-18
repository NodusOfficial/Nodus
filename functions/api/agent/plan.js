import { isAdmin, json } from "../../_lib/admin.js";
import { runNativeTask } from "../../../engine/native-intelligence.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const objective = typeof body.objective === "string" ? body.objective.trim() : "";
  const context = typeof body.context === "string" ? body.context.trim() : "";
  if (!objective || objective.length > 1200 || context.length > 6000) return json({ error: "Objective is required (max 1200 chars); context must be under 6000 chars" }, 400);
  let memories = [];
  try {
    const result = await db.prepare("SELECT memory_key,memory_value FROM business_memory ORDER BY updated_at DESC LIMIT 30").all();
    memories = result.results || [];
  } catch { return json({ error: "Apply schema/0003_agent_operations.sql first" }, 503); }
  const source = [objective, context, "Recorded business memory:", JSON.stringify(memories)].filter(Boolean).join("\n\n");
  let native;
  try { native = runNativeTask({ task: "plan", input: source.slice(0, 8000), objective }); }
  catch (error) { return json({ error: String(error?.message || "Native planning failed.") }, 422); }
  const plan = {
    executive_summary: "A source-limited plan was constructed by the native deterministic engine.",
    facts: [], assumptions: [],
    unknowns: ["The supplied objective and memory may not represent the complete operating context."],
    priorities: [], actions: native.result,
    success_metrics: ["Define an observable completion condition for each action before execution."],
    risks: ["No external source was queried; reconcile all details with authoritative records."],
    engine: native.engine, evidence: native.evidence
  };
  const id = crypto.randomUUID(), createdAt = new Date().toISOString();
  try {
    await db.prepare("INSERT INTO agent_runs (id,tenant_id,run_type,status,input_json,output_json,created_at,updated_at) VALUES (?,'founder','business_plan','waiting_approval',?,?,?,?)")
      .bind(id, JSON.stringify({ objective, context }), JSON.stringify({ engine: native.engine, plan }), createdAt, createdAt).run();
  } catch { return json({ error: "Agent run could not be recorded. Apply schema/0003_agent_operations.sql." }, 503); }
  return json({ id, status: "waiting_approval", engine: native.engine, mode: native.mode, created_at: createdAt, plan,
    execution: "No external actions were executed. Proposed actions require separate approval and a verified execution adapter." }, 201);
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
