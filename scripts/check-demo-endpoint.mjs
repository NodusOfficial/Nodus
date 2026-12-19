const url = "https://hyglhbnkzzeizvovtrcd.supabase.co/functions/v1/nodus-demo";
const publishableKey = "sb_publishable_KjmhDAZUdx8fBC80kCOo9g_0Iikatth";
const response = await fetch("https://hyglhbnkzzeizvovtrcd.supabase.co/rest/v1/rpc/get_nodus_demo_payload", { method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" }, body: "{}" });
if (!response.ok) {
  const body = await response.text();
  throw new Error(`Vishn AI demo endpoint returned ${response.status}: ${body.slice(0, 500)}`);
}
const data = await response.json();
if (data.workspace?.synthetic !== true) throw new Error("Demo workspace must be explicitly marked synthetic.");
if (!data.clients?.length || !data.projects?.length || !data.tasks?.length || !data.opportunities?.length) {
  throw new Error("Demo workspace is missing operational records.");
}
if (!data.recommendations?.length) throw new Error("Demo workspace has no published recommendations.");
for (const item of data.recommendations) {
  if (!item.rationale || !item.suggested_action || !(Number(item.confidence) > 0)) {
    throw new Error("A demo recommendation is missing its reason, action or confidence.");
  }
  if (!item.evidence?.length) throw new Error("A published demo recommendation has no source evidence.");
  if (item.verification_result?.status !== "verified") {
    throw new Error("A demo recommendation was published without verification.");
  }
}
console.log(`Vishn AI demo integration passed: ${data.clients.length} clients, ${data.projects.length} projects, ${data.tasks.length} tasks, ${data.recommendations.length} evidence-backed recommendations.`);
