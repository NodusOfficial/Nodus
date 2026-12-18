import { isAdmin, json } from "../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({ error: "The legacy model-backed copilot is retired. Use the authenticated workspace intelligence and evidence-backed operating feed." }, 410);
}
