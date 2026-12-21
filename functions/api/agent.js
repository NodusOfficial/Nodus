import { isAdmin, json } from "../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  return json({
    error: "This model-backed conversational endpoint is disabled. Use the structured Vishn operating cycle; it does not call an external language model.",
    engine: "vishn-independent-intelligence",
    mode: "model_free"
  }, 410);
}
