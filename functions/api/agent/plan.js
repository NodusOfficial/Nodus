import { isAdmin, json } from "../../_lib/admin.js";
import { createNodusModelAdapter } from "../../../engine/model-adapter.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  const model = createNodusModelAdapter(env, { maxTokens: 1800 });
  if (!model) return json({ error: "Configure NODUS_MODEL_API_KEY and NODUS_MODEL_NAME to enable planning." }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const objective = typeof body.objective === "string" ? body.objective.trim() : "";
  const context = typeof body.context === "string" ? body.context.trim() : "";
  if (!objective || objective.length > 1200 || context.length > 6000) {
    return json({ error: "Objective is required (max 1200 chars); context must be under 6000 chars" }, 400);
  }

  let memories = [];
  try {
    const result = await db.prepare(
      "SELECT memory_key, memory_value FROM business_memory ORDER BY updated_at DESC LIMIT 30"
    ).all();
    memories = result.results || [];
  } catch {
    return json({ error: "Apply schema/0003_agent_operations.sql first" }, 503);
  }

  const system = [
    "You are NODUS, a cautious business operations analyst.",
    "Create an evidence-aware operating plan. Do not claim actions have been executed.",
    "Separate facts, assumptions, unknowns, and recommendations.",
    "Do not invent metrics, customers, integrations, or financial results.",
    "Return only valid JSON with keys: executive_summary, facts, assumptions, unknowns, priorities, actions, success_metrics, risks.",
    "priorities must be an array of objects with priority, rationale, owner, and next_step.",
    "actions must be proposed actions only; every action must include requires_approval: true.",
    "If evidence is insufficient, say what data is needed before making a recommendation."
  ].join(" ");

  const prompt = JSON.stringify({
    objective,
    business_context: context,
    persistent_business_memory: memories
  });

  let plan;
  try {
    plan = await model.complete({ system, input: { objective, business_context: context, persistent_business_memory: memories } });
  } catch {
    return json({ error: "NODUS model planning failed. Check the configured provider and model." }, 502);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  try {
    await db.prepare(
      "INSERT INTO agent_runs (id, tenant_id, run_type, status, input_json, output_json, created_at, updated_at) VALUES (?, 'founder', 'business_plan', 'waiting_approval', ?, ?, ?, ?)"
    ).bind(id, JSON.stringify({ objective, context }), JSON.stringify({ model: model.model, provider: model.provider, plan }), createdAt, createdAt).run();
  } catch {
    return json({ error: "Agent run could not be recorded. Apply schema/0003_agent_operations.sql." }, 503);
  }

  return json({
    id,
    status: "waiting_approval",
    model: model.model,
    provider: model.provider,
    created_at: createdAt,
    plan,
    execution: "No external actions were executed. Proposed actions require a separate approved execution workflow."
  }, 201);
}

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  try {
    const result = await db.prepare(
      "SELECT id, json_extract(input_json, '$.objective') AS objective, status, created_at, updated_at FROM agent_runs WHERE tenant_id = 'founder' AND run_type = 'business_plan' ORDER BY created_at DESC LIMIT 50"
    ).all();
    return json({ runs: result.results || [] });
  } catch {
    return json({ error: "Apply schema/0001_initial.sql and schema/0003_agent_operations.sql first" }, 503);
  }
}
