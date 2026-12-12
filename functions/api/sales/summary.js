import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  try {
    const [stages, followups, totals, tasks] = await Promise.all([
      db.prepare("SELECT status, COUNT(*) AS count, COALESCE(SUM(deal_value),0) AS value FROM leads GROUP BY status").all(),
      db.prepare("SELECT id, name, company, email, status, next_follow_up_at, deal_value, currency FROM leads WHERE next_follow_up_at <> '' AND next_follow_up_at <= ? AND status NOT IN ('won','lost') ORDER BY next_follow_up_at LIMIT 30").bind(new Date().toISOString()).all(),
      db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status NOT IN ('won','lost') THEN deal_value ELSE 0 END),0) AS open_value, COALESCE(SUM(CASE WHEN status='won' THEN deal_value ELSE 0 END),0) AS won_value FROM leads").first(),
      db.prepare("SELECT status, priority, COUNT(*) AS count FROM agent_tasks GROUP BY status, priority").all()
    ]);
    return json({
      generated_at: new Date().toISOString(),
      totals: totals || { total: 0, open_value: 0, won_value: 0 },
      stages: stages.results || [],
      overdue_follow_ups: followups.results || [],
      tasks: tasks.results || [],
      currency_note: "Values are not converted. Group pipeline values by each record's currency before financial reporting."
    });
  } catch {
    return json({ error: "Sales schema is not ready. Apply migrations 0001, 0003 and 0004." }, 503);
  }
}
