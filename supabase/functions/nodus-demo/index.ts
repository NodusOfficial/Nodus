const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "public, max-age=60",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET") return json({ error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !anonKey) throw new Error("Supabase public API configuration is unavailable.");
    const response = await fetch(url + "/rest/v1/rpc/get_nodus_demo_payload", {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json" },
      body: "{}",
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error("Demonstration workspace is unavailable.");
    return json(data);
  } catch (error) {
    console.error("Vishn AI demo read failed:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "The demonstration workspace could not be loaded." }, 503);
  }
});
