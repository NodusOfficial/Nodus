import { isAdmin, json } from "../_lib/admin.js";
import { analyzeSalesPipeline } from "../../engine/sales-agent.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (body.operation !== "pipeline_review") {
    return json({ error: "NODUS is not a freeform chat endpoint. Use operation: pipeline_review for a structured review." }, 400);
  }
  try {
    const [leadResult, activityResult] = await Promise.all([
      db.prepare("SELECT id,name,email,company,role,need,status,sales_notes,next_follow_up_at,last_contacted_at,next_action,created_at FROM leads ORDER BY created_at DESC LIMIT 250").all(),
      db.prepare("SELECT lead_id,activity_type,body,created_at FROM lead_activities ORDER BY created_at DESC LIMIT 500").all()
    ]);
    const review = analyzeSalesPipeline({ leads: leadResult.results || [], activities: activityResult.results || [], tenantId: "founder" });
    return json({ ok: true, engine: "NODUS Native Deterministic Intelligence", mode: "native_deterministic", review });
  } catch {
    return json({ error: "Native pipeline review failed. Verify leads and lead_activities schema." }, 503);
  }
}
