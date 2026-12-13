import test from "node:test";
import assert from "node:assert/strict";
import { runModelAgent } from "../engine/model-agent.js";
const agent={id:"stalled-opportunity-agent",domain:"commercial-opportunities",input_types:["opportunities","clients"],categories:["stalled_opportunity"],objective:"Inspect stalled opportunities.",instructions:"Only flag evidence-backed stagnation."};
const records={opportunities:[{id:"o1",title:"Renewal",stage:"proposal",last_activity_at:"2026-11-01",next_step:""}],clients:[]};
test("specialist accepts only exact evidence values from existing records",async()=>{
 const ai={run:async()=>({response:JSON.stringify({findings:[{category:"stalled_opportunity",source_type:"opportunity",source_id:"o1",title:"Proposal is stale",rationale:"No activity is recorded.",next_action:"Review the next step.",priority_score:70,evidence:[{entity_type:"opportunity",entity_id:"o1",field:"stage",value:"proposal"}]}]})})};
 const result=await runModelAgent(ai,agent,records);
 assert.equal(result.findings.length,1);
 assert.equal(result.findings[0].evidence_integrity,"exact-match");
});
test("specialist rejects invented evidence values",async()=>{
 const ai={run:async()=>({response:JSON.stringify({findings:[{category:"stalled_opportunity",source_type:"opportunity",source_id:"o1",title:"Proposal is stale",rationale:"No activity is recorded.",next_action:"Review the next step.",priority_score:70,evidence:[{entity_type:"opportunity",entity_id:"o1",field:"stage",value:"won"}]}]})})};
 const result=await runModelAgent(ai,agent,records);
 assert.equal(result.findings.length,0);
});
test("specialist receives its own task contract and bounded input scope",async()=>{
 let request;
 const ai={run:async(_model,input)=>{request=input;return{response:'{"findings":[]}'};}};
 await runModelAgent(ai,agent,records);
 const prompt=request.messages[0].content;
 assert.match(prompt,/stalled-opportunity-agent/);
 assert.match(prompt,/stagnation/);
 assert.match(prompt,/opportunities/);
 assert.doesNotMatch(JSON.stringify(request),/irrelevant_private_field/);
});
