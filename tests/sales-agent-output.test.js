import test from 'node:test';
import assert from 'node:assert/strict';
import {normaliseSalesAgentAdvice} from '../engine/sales-agent-output.js';
const metrics={leads_received:8,overdue_follow_ups:2};
const context={leadIds:['l1']};

test('normalises advisory output, filters unknown leads and suppresses customer-facing drafts',()=>{
 const out=normaliseSalesAgentAdvice({
  executive_summary:'Review two overdue deals.',
  qualification_gaps:[{lead_id:'l1',missing:'buyer timeline'},{lead_id:'invented',missing:'invented buyer role'}],
  priority_actions:[{lead_id:'l1',action:'Review account'},{lead_id:'invented',action:'Contact invented prospect'}],
  draft_follow_ups:[{lead_id:'l1',body:'Unsupported message copy'}],
  risks:[{risk:'Stale pipeline'}],
  metrics:{revenue:999999}
 },metrics,context);
 assert.equal(out.priority_actions.length,1);
 assert.equal(out.qualification_gaps.length,1);
 assert.equal(out.priority_actions[0].requires_approval,true);
 assert.deepEqual(out.draft_follow_ups,[]);
 assert.equal(out.drafts_suppressed,1);
 assert.equal(out.communication_policy,'customer_facing_drafts_disabled');
 assert.deepEqual(out.metrics,metrics);
 assert.equal(out.advisory_only,true);
});

test('rejects malformed model output instead of persisting arbitrary objects',()=>{
 assert.throws(()=>normaliseSalesAgentAdvice({executive_summary:'x'},metrics),/output contract/);
 assert.throws(()=>normaliseSalesAgentAdvice('not json',metrics),/JSON object/);
});

test('bounds model-generated strings and list sizes',()=>{
 const out=normaliseSalesAgentAdvice({executive_summary:'x'.repeat(2000),qualification_gaps:[],priority_actions:Array.from({length:30},()=>({action:'a'.repeat(500)})),risks:[]},metrics);
 assert.equal(out.executive_summary.length,1200);
 assert.equal(out.priority_actions.length,12);
 assert.equal(out.priority_actions[0].action.length,300);
 assert.deepEqual(out.draft_follow_ups,[]);
});


test('accepts only source-bound business memory candidates with verbatim evidence',()=>{
 const excerpt='Acme provides industrial analytics. An annual plan is available for industrial customers.';
 const out=normaliseSalesAgentAdvice({
  executive_summary:'A public page was observed.',
  qualification_gaps:[],priority_actions:[],risks:[],
  memory_updates:[
   {source_observation_id:'obs-1',memory_key:'product.annual_plan',claim:'The page states an annual plan is available.',evidence_excerpt:'An annual plan is available for industrial customers.'},
   {source_observation_id:'obs-1',memory_key:'product.unsupported',claim:'The page guarantees 90% savings.',evidence_excerpt:'The page guarantees 90% savings.'},
   {source_observation_id:'obs-1',memory_key:'BAD KEY',claim:'Invalid key.',evidence_excerpt:'An annual plan is available for industrial customers.'}
  ]
 },metrics,{publicObservations:[{id:'obs-1',source_id:'source-1',source_url:'https://acme.example.org/',excerpt}]});
 assert.equal(out.memory_updates.length,1);
 assert.equal(out.memory_updates[0].memory_key,'product.annual_plan');
 assert.equal(out.memory_updates[0].source_id,'source-1');
 assert.equal(out.memory_updates[0].source_url,'https://acme.example.org/');
});

test('legacy advisory responses default to no memory updates',()=>{
 const out=normaliseSalesAgentAdvice({executive_summary:'x',qualification_gaps:[],priority_actions:[],risks:[]},metrics);
 assert.deepEqual(out.memory_updates,[]);
});
