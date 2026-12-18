export async function onRequestGet({ env }) {
  const db = env.LEADS_DB || env.NODUS_DB;
  const configured = {
    leadIntake: Boolean(db),
    salesOperations: Boolean(db && env.NODUS_ADMIN_TOKEN),
    nativeIntelligence: Boolean(db),
    agentPlanning: Boolean(db && env.NODUS_ADMIN_TOKEN),
    persistentBusinessMemory: Boolean(db && env.NODUS_ADMIN_TOKEN),
    customerAuth: false,
    billing: false,
    manualPaymentIntake: Boolean(db && env.NODUS_ADMIN_TOKEN && env.NODUS_PAYPAL_ME_URL),
    paypalMeConfigured: Boolean(env.NODUS_PAYPAL_ME_URL),
    commerceIntegrations: false,
    autonomousExecution: false,
    externalModelDependency: false
  };
  const coreConfigured = configured.leadIntake && configured.salesOperations && configured.nativeIntelligence;
  return Response.json({
    service: "nodus-platform",
    status: coreConfigured ? "controlled-preview" : "not-configured",
    mode: "native-deterministic-intelligence",
    capabilities: configured,
    message: "This endpoint reports configured bindings, not end-to-end launch certification. External execution, customer identity, tenant isolation and live payment processing are not certified. PayPal.Me references require operator verification."
  }, { headers: { "cache-control": "no-store" } });
}
