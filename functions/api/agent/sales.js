import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({
    error: "The model-backed sales agent is disabled. The shared Vishn intelligence runtime is model-free.",
    engine: "vishn-independent-intelligence",
    mode: "model_free"
  }, 410);
}
