const json = (body, status = 200) => Response.json(body, {
  status, headers: { "cache-control": "no-store" }
});

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  const host = new URL(request.url).host;
  if (origin) {
    try {
      if (new URL(origin).host !== host) return json({ error: "Origin not allowed" }, 403);
    } catch {
      return json({ error: "Invalid origin" }, 403);
    }
  }
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().includes("application/json")) return json({ error: "JSON required" }, 415);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Invalid submission" }, 400);
  // Honeypot: silently accept automated submissions without storing them.
  if (body.website) return json({ ok: true });
  const fields = ["name", "email", "company", "role", "need"];
  const lead = Object.fromEntries(fields.map(k => [k, typeof body[k] === "string" ? body[k].trim() : ""]));
  if (!lead.name || !lead.email || !lead.need) return json({ error: "Name, email and requirement are required" }, 400);
  if (lead.name.length > 100 || lead.email.length > 200 || lead.company.length > 120 ||
      lead.role.length > 100 || lead.need.length > 2000 ||
      !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(lead.email)) {
    return json({ error: "Please check the submitted fields" }, 400);
  }
  if (!env.LEADS_DB) return json({ error: "Enquiry intake is temporarily unavailable. Please try again later." }, 503);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    await env.LEADS_DB.prepare(
      "INSERT INTO leads (id, name, email, company, role, need, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, lead.name, lead.email, lead.company, lead.role, lead.need, now, now).run();
    return json({ ok: true, id }, 201);
  } catch {
    return json({ error: "Unable to save enquiry. Please try again later." }, 500);
  }
}
