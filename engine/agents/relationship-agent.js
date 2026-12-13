import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";

const definition = { id:"relationship-intelligence", domain:"client-relationships", categories:["relationship_change","account_expansion_signal","client_attention"] };
export const relationshipAgent = {
  ...definition, version:"1.0.0",
  async execute(records, context) {
    const deterministic = analyseOperations(records, context.now).filter(x => x.category === "client_attention");
    const model = await runModelAgent(context.ai, definition, records);
    return { findings:[...deterministic,...model.findings], metrics:{clients_examined:(records.clients||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length} };
  }
};
