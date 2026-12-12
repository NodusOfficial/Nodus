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
      ? db.prepare("SELECT id, name, email, company, role, business_type, need, status, sales_notes, deal_value, currency, next_follow_up_at, last_contacted_at, lead_source, lost_reason, created_at, updated_at FROM leads WHERE status = ? ORDER BY created_at DESC LIMIT ?").bind(status, limit)
      : db.prepare("SELECT id, name, email, company, role, business_type, need, status, sales_notes, deal_value, currency, next_follow_up_at, last_contacted_at, lead_source, lost_reason, created_at, updated_at FROM leads ORDER BY created_at DESC LIMIT ?").bind(limit);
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
  const dealValue = body.deal_value === undefined ? null : Number(body.deal_value);
  const currency = body.currency === undefined ? null : String(body.currency).trim().toUpperCase();
  const nextFollowUp = body.next_follow_up_at === undefined ? null : String(body.next_follow_up_at).trim();
  const lostReason = body.lost_reason === undefined ? null : String(body.lost_reason).trim();
  const lastContacted = body.last_contacted_at === undefined ? null : String(body.last_contacted_at).trim();
  if (dealValue !== null && (!Number.isFinite(dealValue) || dealValue < 0 || dealValue > 1000000000000)) return json({ error: "Deal value must be a non-negative number" }, 400);
  if (currency !== null && !/^[A-Z]{3}$/.test(currency)) return json({ error: "Currency must be a 3-letter code" }, 400);
  if (nextFollowUp !== null && nextFollowUp && !Number.isFinite(Date.parse(nextFollowUp))) return json({ error: "Invalid follow-up date" }, 400);
  if (lostReason !== null && lostReason.length > 1000) return json({ error: "Lost reason exceeds 1000 characters" }, 400);
  if (lastContacted !== null && lastContacted && !Number.isFinite(Date.parse(lastContacted))) return json({ error: "Invalid last-contact date" }, 400);
  if (!id || id.length > 80) return json({ error: "A valid lead id is required" }, 400);
  if (status && !statuses.has(status)) return json({ error: "Invalid status" }, 400);
  if (notes !== null && notes.length > 4000) return json({ error: "Notes exceed 4000 characters" }, 400);
  if (!status && notes === null && dealValue === null && currency === null && nextFollowUp === null && lostReason === null && lastContacted === null) return json({ error: "No update supplied" }, 400);
  try {
    const existing = await db.prepare("SELECT id, status FROM leads WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Lead not found" }, 404);
    await db.prepare(
      "UPDATE leads SET status = COALESCE(?, status), sales_notes = COALESCE(?, sales_notes), deal_value = COALESCE(?, deal_value), currency = COALESCE(?, currency), next_follow_up_at = COALESCE(?, next_follow_up_at), lost_reason = COALESCE(?, lost_reason), last_contacted_at = COALESCE(?, last_contacted_at), updated_at = ? WHERE id = ?"
    ).bind(status || null, notes, dealValue, currency, nextFollowUp, lostReason, lastContacted, new Date().toISOString(), id).run();
    if (status && status !== existing.status) {
      await db.prepare("INSERT INTO sales_events (id, lead_id, event_type, from_status, to_status, details, created_at) VALUES (?, ?, 'stage_changed', ?, ?, ?, ?)")
        .bind(crypto.randomUUID(), id, existing.status, status, "Founder updated pipeline stage", new Date().toISOString()).run();
    }
    return json({ ok: true, id });
  } catch {
    return json({ error: "Sales schema is not ready. Apply schema/0001_initial.sql." }, 503);
  }
}
