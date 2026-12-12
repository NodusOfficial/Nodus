import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  try {
    const result = await db.prepare(
      "SELECT id, memory_key, memory_value, source, created_at, updated_at FROM business_memory ORDER BY updated_at DESC LIMIT 200"
    ).all();
    return json({ memories: result.results || [] });
  } catch {
    return json({ error: "Apply schema/0003_agent_operations.sql first" }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const key = typeof body.key === "string" ? body.key.trim() : "";
  const value = typeof body.value === "string" ? body.value.trim() : "";
  if (!key || key.length > 120 || !value || value.length > 4000) {
    return json({ error: "A key (max 120 chars) and value (max 4000 chars) are required" }, 400);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    await db.prepare(
      "INSERT INTO business_memory (id, memory_key, memory_value, source, created_at, updated_at) VALUES (?, ?, ?, 'founder', ?, ?)"
    ).bind(id, key, value, now, now).run();
    return json({ ok: true, id }, 201);
  } catch {
    return json({ error: "Memory schema is not ready. Apply schema/0003_agent_operations.sql." }, 503);
  }
}
