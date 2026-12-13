import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";

const definition = { id:"opportunity-intelligence", domain:"commercial-opportunities", categories:["opportunity_signal","commercial_blocker","proposal_follow_through"] };
export const opportunityAgent = {
  ...definition, version:"1.0.0",
  async execute(records, context) {
    const deterministic = analyseOperations(records, context.now).filter(x => x.category === "stalled_opportunity" || x.category === "missing_next_step");
    const model = await runModelAgent(context.ai, definition, records);
    return { findings:[...deterministic,...model.findings], metrics:{opportunities_examined:(records.opportunities||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length} };
  }
};
