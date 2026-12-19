export async function onRequestGet({ env }) {
  const db = env.LEADS_DB || env.NODUS_DB;
  const configured = {
    leadIntake: Boolean(db),
    salesOperations: Boolean(db && env.NODUS_ADMIN_TOKEN),
    agentPlanning: Boolean(db && env.NODUS_ADMIN_TOKEN),
    modelIndependentOrchestration: Boolean(db),
    externalModelCalls: false,
    persistentBusinessMemory: Boolean(db && env.NODUS_ADMIN_TOKEN),
    customerAuth: false,
    billing: false,
    manualPaymentIntake: Boolean(db && env.NODUS_ADMIN_TOKEN && env.NODUS_PAYPAL_ME_URL),
    paypalMeConfigured: Boolean(env.NODUS_PAYPAL_ME_URL),
    commerceIntegrations: false,
    autonomousExecution: false
  };
  const coreConfigured = configured.leadIntake && configured.salesOperations && configured.agentPlanning;
  return Response.json({
    service: "vishn-operations",
    status: coreConfigured ? "controlled-preview" : "not-configured",
    mode: "model-independent-business-operations",
    capabilities: configured,
    message: "This endpoint reports configured bindings, not end-to-end launch certification. External execution, customer identity, tenant isolation and live payment processing are not certified. The current operational intelligence runtime does not require an external model. PayPal.Me references require operator verification."
  }, { headers: { "cache-control": "no-store" } });
}
