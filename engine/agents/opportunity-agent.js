import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"stalled-opportunity-agent",version:"1.1.0",domain:"commercial-opportunities",input_types:["opportunities","clients"],categories:["stalled_opportunity","commercial_blocker","deal_stall_reason"],objective:"Investigate commercial opportunities that have stopped progressing. Distinguish normal sales-cycle duration from genuine inactivity, identify missing buyer commitments and evidence-backed blockers, and explain the commercial consequence without guessing deal probability.",instructions:"Inspect opportunity stage, last activity, next step, value, currency, linked client status and relevant business memory. Look for stale proposals, repeated stage stagnation, absent buyer commitments, unresolved objections and inconsistent records. Do not call an opportunity lost or likely to close without explicit evidence. Do not duplicate a simple missing-next-step finding; that belongs to the opportunity-next-step specialist."};
export const opportunityAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="stalled_opportunity");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{opportunities_examined:(records.opportunities||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
