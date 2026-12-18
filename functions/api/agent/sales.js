import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({ error: "The legacy model-backed sales analyst is retired. Use the deterministic sales review and workspace operating cycle." }, 410);
}
