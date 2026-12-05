export async function onRequestGet({ env }) {
  const db = env.LEADS_DB || env.NODUS_DB;
  const configured = {
    leadIntake: Boolean(db),
    salesOperations: Boolean(db && env.NODUS_ADMIN_TOKEN),
    salesCopilot: Boolean(db && env.NODUS_ADMIN_TOKEN && env.AI),
    customerAuth: false,
    billing: false,
    commerceIntegrations: false
  };
  return Response.json({
    service: "nodus-platform",
    status: configured.leadIntake ? "degraded" : "not-configured",
    mode: "controlled-preview",
    capabilities: configured,
    message: "Health reports configured infrastructure only. Customer authentication, tenant isolation, billing and commerce integrations are not enabled."
  }, { headers: { "cache-control": "no-store" } });
}
