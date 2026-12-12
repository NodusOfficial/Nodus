import { isAdmin, json } from "../../_lib/admin.js";

const priorities = new Set(["low", "normal", "high", "urgent"]);
const statuses = new Set(["open", "in_progress", "waiting", "done", "cancelled"]);

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  if (status && !statuses.has(status)) return json({ error: "Invalid task status" }, 400);
  try {
    const query = status
      ? db.prepare("SELECT t.*, l.name AS lead_name, l.company AS lead_company FROM agent_tasks t LEFT JOIN leads l ON l.id=t.lead_id WHERE t.status=? ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END, t.due_at LIMIT 200").bind(status)
      : db.prepare("SELECT t.*, l.name AS lead_name, l.company AS lead_company FROM agent_tasks t LEFT JOIN leads l ON l.id=t.lead_id WHERE t.status NOT IN ('done','cancelled') ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END, t.due_at LIMIT 200");
    const result = await query.all();
    return json({ tasks: result.results || [] });
  } catch {
    return json({ error: "Apply schema/0004_sales_management.sql first" }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const leadId = typeof body.lead_id === "string" ? body.lead_id.trim() : "";
  const priority = typeof body.priority === "string" ? body.priority : "normal";
  const dueAt = typeof body.due_at === "string" ? body.due_at.trim() : "";
  if (!title || title.length > 180 || description.length > 2000 || !priorities.has(priority)) return json({ error: "Provide a title (max 180), description (max 2000) and valid priority" }, 400);
  if (dueAt && !Number.isFinite(Date.parse(dueAt))) return json({ error: "Invalid due date" }, 400);
  if (leadId) {
    const lead = await db.prepare("SELECT id FROM leads WHERE id=?").bind(leadId).first();
    if (!lead) return json({ error: "Linked lead not found" }, 404);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    await db.prepare("INSERT INTO agent_tasks (id, lead_id, title, description, priority, status, due_at, requires_approval, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'open', ?, 1, 'founder', ?, ?)")
      .bind(id, leadId || null, title, description, priority, dueAt, now, now).run();
    return json({ ok: true, id, status: "open" }, 201);
  } catch {
    return json({ error: "Unable to create task. Verify the sales management migration." }, 503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const id = typeof body.id === "string" ? body.id.trim() : "";
  const status = body.status === undefined ? null : String(body.status);
  const priority = body.priority === undefined ? null : String(body.priority);
  const dueAt = body.due_at === undefined ? null : String(body.due_at).trim();
  if (!id || id.length > 80 || (status && !statuses.has(status)) || (priority && !priorities.has(priority))) return json({ error: "Invalid task update" }, 400);
  if (dueAt && !Number.isFinite(Date.parse(dueAt))) return json({ error: "Invalid due date" }, 400);
  if (!status && !priority && dueAt === null) return json({ error: "No update supplied" }, 400);
  try {
    const result = await db.prepare("UPDATE agent_tasks SET status=COALESCE(?,status), priority=COALESCE(?,priority), due_at=COALESCE(?,due_at), updated_at=? WHERE id=?")
      .bind(status, priority, dueAt, new Date().toISOString(), id).run();
    if (!result.meta?.changes) return json({ error: "Task not found" }, 404);
    return json({ ok: true, id });
  } catch {
    return json({ error: "Unable to update task" }, 503);
  }
}
