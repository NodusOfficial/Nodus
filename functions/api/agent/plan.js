import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({
    error: "The model-backed planning endpoint is disabled. Use the shared Vishn intelligence cycle and registered deterministic specialists.",
    engine: "vishn-independent-intelligence",
    mode: "model_free"
  }, 410);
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
