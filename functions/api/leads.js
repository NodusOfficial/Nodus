const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin not allowed" }, 403);
  if (!(request.headers.get("content-type") || "").includes("application/json")) return json({ error: "JSON required" }, 415);
  if (Number(request.headers.get("content-length") || 0) > 12000) return json({ error: "Request too large" }, 413);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (body.website) return json({ ok: true });
  const fields = ["name", "email", "company", "role", "business_type", "need"];
  const lead = Object.fromEntries(fields.map(k => [k, String(body[k] || "").trim()]));
  if (!lead.name || !lead.email || !lead.need) return json({ error: "Name, email and requirement are required" }, 400);
  if (lead.name.length > 100 || lead.email.length > 200 || lead.company.length > 120 || lead.role.length > 100 || lead.business_type.length > 100 || lead.need.length > 2000 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return json({ error: "Please check the submitted fields" }, 400);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Lead intake is temporarily unavailable." }, 503);
  const id = crypto.randomUUID();
  try {
    await db.prepare("INSERT INTO leads (id, name, email, company, role, business_type, need, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, lead.name, lead.email, lead.company, lead.role, lead.business_type, lead.need, new Date().toISOString()).run();
    return json({ ok: true, id }, 201);
  } catch { return json({ error: "Unable to save enquiry. Please try again later." }, 500); }
}
