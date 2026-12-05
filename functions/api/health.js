export async function onRequestGet({ env }) {
  const configured = {
    leadIntake: Boolean(env.LEADS_DB),
    salesOperations: Boolean(env.LEADS_DB && env.NODUS_ADMIN_TOKEN),
    agentRuntime: false,
    customerAuth: false,
    billing: false,
    commerceIntegrations: false
  };
  const ready = configured.leadIntake;
  return Response.json({
    service: "nodus-platform",
    status: ready ? "degraded" : "not-configured",
    mode: "foundation",
    capabilities: configured,
    message: "Health reports configured infrastructure only. It does not imply that the full NODUS product is launch-ready."
  }, { headers: { "cache-control": "no-store" } });
}
