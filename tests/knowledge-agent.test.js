import test from "node:test";
import assert from "node:assert/strict";
import { knowledgeAgent } from "../engine/agents/knowledge-agent.js";
import { verifyFinding } from "../engine/intelligence.js";
const base={id:"i1",title:"Client call",client_id:"c1",opportunity_id:null,summary:"We agreed that I will send the revised proposal by Friday.",outcome:"",occurred_at:"2026-12-10"};
test("knowledge agent detects an explicit untracked commitment in conversation memory",async()=>{
 const result=await knowledgeAgent.execute({interactions:[base],tasks:[],opportunities:[],documents:[]},{now:"2026-12-13T12:00:00.000Z",ai:null});
 assert.equal(result.findings.length,1);
 assert.equal(result.findings[0].category,"conversation_outcome_gap");
 assert.equal(result.findings[0].evidence[0].value,base.summary);
});
test("knowledge agent does not flag a conversation when outcome is recorded",async()=>{
 const result=await knowledgeAgent.execute({interactions:[{...base,outcome:"Proposal sent on 2026-12-11."}],tasks:[],opportunities:[],documents:[]},{now:"2026-12-13T12:00:00.000Z",ai:null});
 assert.equal(result.findings.length,0);
});
test("knowledge agent does not flag a commitment already represented by an open task",async()=>{
 const result=await knowledgeAgent.execute({interactions:[base],tasks:[{id:"t1",client_id:"c1",status:"open"}],opportunities:[],documents:[]},{now:"2026-12-13T12:00:00.000Z",ai:null});
 assert.equal(result.findings.length,0);
});

test("knowledge findings can be verified against conversation source records",async()=>{
 const result=await knowledgeAgent.execute({interactions:[base],tasks:[],opportunities:[],documents:[]},{now:"2026-12-13T12:00:00.000Z",ai:null});
 const verification=verifyFinding(result.findings[0],{interactions:[base]});
 assert.equal(verification.verified,true);
});
