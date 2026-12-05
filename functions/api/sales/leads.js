const json = (body, status = 200) => Response.json(body, {
  status, headers: { "cache-control": "no-store" }
});

function authorized(request, env) {
  const expected = env.NODUS_ADMIN_TOKEN;
  const supplied = request.headers.get("Authorization") || "";
  if (!expected || !supplied.startsWith("Bearer ")) return false;
  const a = new TextEncoder().encode(supplied.slice(7));
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const statuses = new Set(["new", "qualified", "contacted", "pilot", "won", "lost"]);

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  if (status && !statuses.has(status)) return json({ error: "Invalid status filter" }, 400);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
  try {
    const query = status
      ? db.prepare("SELECT id, name, email, company, role, need, status, sales_notes, created_at, updated_at FROM leads WHERE status = ? ORDER BY created_at DESC LIMIT ?").bind(status, limit)
      : db.prepare("SELECT id, name, email, company, role, need, status, sales_notes, created_at, updated_at FROM leads ORDER BY created_at DESC LIMIT ?").bind(limit);
    const result = await query.all();
    return json({ leads: result.results || [], count: result.results?.length || 0 });
  } catch {
    return json({ error: "Sales schema is not ready. Apply schema/0001_initial.sql." }, 503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Sales database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const id = String(body.id || "").trim();
  const status = String(body.status || "").trim();
  const notes = body.sales_notes === undefined ? null : String(body.sales_notes).trim();
  if (!id || id.length > 80) return json({ error: "A valid lead id is required" }, 400);
  if (status && !statuses.has(status)) return json({ error: "Invalid status" }, 400);
  if (notes !== null && notes.length > 4000) return json({ error: "Notes exceed 4000 characters" }, 400);
  if (!status && notes === null) return json({ error: "No update supplied" }, 400);
  try {
    const existing = await db.prepare("SELECT id FROM leads WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Lead not found" }, 404);
    await db.prepare(
      "UPDATE leads SET status = COALESCE(?, status), sales_notes = COALESCE(?, sales_notes), updated_at = ? WHERE id = ?"
    ).bind(status || null, notes, new Date().toISOString(), id).run();
    return json({ ok: true, id });
  } catch {
    return json({ error: "Sales schema is not ready. Apply schema/0001_initial.sql." }, 503);
  }
}
