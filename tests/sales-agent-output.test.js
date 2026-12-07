import test from 'node:test';
import assert from 'node:assert/strict';
import {normaliseSalesAgentAdvice} from '../engine/sales-agent-output.js';
const metrics={leads_received:8,overdue_follow_ups:2};
test('enforces the structured advisory contract and approval boundary',()=>{
 const out=normaliseSalesAgentAdvice({executive_summary:'Review two overdue deals.',qualification_gaps:[],priority_actions:[{lead_id:'l1',action:'Review account'}],draft_follow_ups:[{lead_id:'l1',body:'Draft only',evidence_used:['Last contact was recorded']}],risks:[{risk:'Stale pipeline'}],metrics:{revenue:999999}},metrics);
 assert.equal(out.priority_actions[0].requires_approval,true);
 assert.equal(out.draft_follow_ups[0].requires_approval,true);
 assert.deepEqual(out.metrics,metrics);
 assert.equal(out.advisory_only,true);
});
test('rejects malformed model output instead of persisting arbitrary objects',()=>{
 assert.throws(()=>normaliseSalesAgentAdvice({executive_summary:'x'},metrics),/output contract/);
 assert.throws(()=>normaliseSalesAgentAdvice('not json',metrics),/JSON object/);
});
test('bounds model-generated strings and list sizes',()=>{
 const out=normaliseSalesAgentAdvice({executive_summary:'x'.repeat(2000),qualification_gaps:[],priority_actions:Array.from({length:30},()=>({action:'a'.repeat(500)})),draft_follow_ups:[],risks:[]},metrics);
 assert.equal(out.executive_summary.length,1200);
 assert.equal(out.priority_actions.length,12);
 assert.equal(out.priority_actions[0].action.length,300);
});
