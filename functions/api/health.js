export async function onRequestGet({ env }) {
  const db = env.LEADS_DB || env.NODUS_DB;
  const inferenceReady = Boolean(env.AI && typeof env.AI.run === "function");
  const ready = Boolean(db && inferenceReady);
  const capabilities = {
    publicMicroWork: ready,
    publicGuestWorkbench: ready,
    guestSessionAssetPersistence: Boolean(db),
    guestSessionDurationHours: 2,
    accountRequired: false,
    clientAccessRequired: false,
    statelessTasks: true,
    persistentBusinessMemory: false,
    continuousBusinessMonitoring: false,
    businessSystemIntegrations: false,
    externalActions: false,
    publicUsageProtection: Boolean(db),
    specialistOrchestration: inferenceReady,
    specialistModel: env.NODUS_MODEL_NAME || env.NODUS_AGENT_MODEL || "@cf/qwen/qwen3.8-27b"
  };
  return Response.json({
    service: "nodus-public-intelligence",
    status: ready ? "public-intelligence-available" : "public-service-unavailable",
    mode: "public-guest-intelligence",
    capabilities,
    message: "The public guest workbench stores isolated, expiring assets and can run bounded evidence extraction and specialist analysis. It does not provide persistent organisation-wide memory, continuous monitoring, business-system integrations or external execution."
  }, { headers: { "cache-control": "no-store" } });
}
