export async function onRequestGet({ env }) {
  const db = env.LEADS_DB || env.NODUS_DB;
  const configured = {
    leadIntake: Boolean(db),
    salesOperations: Boolean(db && env.NODUS_ADMIN_TOKEN),
    agentPlanning: Boolean(db && env.NODUS_ADMIN_TOKEN),
    persistentBusinessMemory: Boolean(db && env.NODUS_ADMIN_TOKEN),
    customerAuth: false,
    billing: false,
    manualPaymentIntake: Boolean(db && env.NODUS_ADMIN_TOKEN && env.NODUS_PAYPAL_ME_URL),
    paypalMeConfigured: Boolean(env.NODUS_PAYPAL_ME_URL),
    commerceIntegrations: false,
    autonomousExecution: false,
    externalModelRuntime: false
  };
  const coreConfigured = configured.leadIntake && configured.salesOperations && configured.agentPlanning;
  return Response.json({
    service: "vishn-platform",
    status: coreConfigured ? "controlled-preview" : "not-configured",
    mode: "founder-controlled-preview",
    capabilities: configured,
    intelligence: { engine: "vishn-independent-intelligence", mode: "model_free" },
    message: "This endpoint reports configured bindings, not end-to-end launch certification. External execution, customer identity, tenant isolation and live payment processing are not certified."
  }, { headers: { "cache-control": "no-store" } });
}
