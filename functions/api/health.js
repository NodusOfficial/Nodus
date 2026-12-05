export async function onRequestGet() {
  return Response.json({
    service: "nodus-platform",
    status: "operational",
    mode: "foundation",
    capabilities: {
      leadIntake: Boolean(globalThis.LEADS_DB),
      agentRuntime: false,
      customerAuth: false,
      billing: false,
      integrations: false
    },
    message: "Platform foundation deployed. Configure services before enabling customer operations."
  }, { headers: { "cache-control": "no-store" } });
}
