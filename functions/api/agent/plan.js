import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({ error: "The legacy model-backed planner is retired. Create and review work through the deterministic workspace operating cycle." }, 410);
}

export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({ error: "Legacy model-backed plan history is read-only and is no longer served by this endpoint." }, 410);
}
