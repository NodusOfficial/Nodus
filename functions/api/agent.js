import { isAdmin, json } from "../_lib/admin.js";
import { analyzeNativePipeline } from "../../engine/native-intelligence.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  if (Number(request.headers.get("content-length") || 0) > 5000) return json({ error: "Request too large" }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 3000) return json({ error: "Ask a question of up to 3,000 characters" }, 400);
  try {
    const result = await db.prepare("SELECT id,name,company,role,business_type,need,status,sales_notes,deal_value,currency,next_follow_up_at,last_contacted_at,next_action,created_at FROM leads ORDER BY created_at DESC LIMIT 250").all();
    const review = analyzeNativePipeline({ leads: result.results || [] });
    const answer = [
      "NODUS native pipeline review",
      "Records reviewed: " + review.summary.active_records_reviewed,
      "Records flagged: " + review.summary.records_flagged,
      "Overdue follow-ups: " + review.summary.overdue_follow_ups,
      "Stale records: " + review.summary.stale_records,
      "Missing next actions: " + review.summary.missing_next_actions,
      "",
      ...review.findings.slice(0, 12).map(item => "- " + item.company + " [" + item.priority + "]: " + item.issues.map(issue => issue.code).join(", ") + ". Source: " + item.source_refs.map(ref => ref.field).join(", ")),
      "",
      "Question received: " + question,
      "This deterministic review is source-limited. It does not infer buyer intent, predict close probability or execute external actions."
    ].join("\n");
    return json({ ok: true, answer, engine: review.engine, mode: review.mode, evidence_count: review.summary.records_received, review });
  } catch {
    return json({ error: "Native pipeline review failed. Check the sales schema." }, 503);
  }
}
