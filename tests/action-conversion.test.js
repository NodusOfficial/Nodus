import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";

const recommendation={
 id:"rec-1",workspace_id:"workspace-1",fingerprint:"fp-1",category:"stalled_opportunity",
 source_type:"opportunity",source_id:"opp-1",title:"Proposal has stalled",
 rationale:"No activity has been recorded for 21 days.",
 next_action:"Review the proposal and agree a follow-up.",
 priority_score:82,verification_status:"verified",
 evidence_json:'[{"entity_type":"opportunity","entity_id":"opp-1","field":"last_activity_at","value":"2026-01-01"}]',
 status:"open"
};
function setup({existing=null,rec=recommendation}={}) {
 const batches=[];
 const db={
  batches,
  async batch(statements){batches.push(statements);return statements.map(()=>({success:true}));},
  prepare(sql){
   return{
    sql,values:[],
    bind(...values){this.values=values;return this;},
    async first(){
     if(sql.includes("FROM customer_sessions"))return{session_id:"session-1",account_id:"account-1",email:"owner@example.com",workspace_id:"workspace-1",display_name:"Example",company:"Example",workspace_status:"active"};
     if(sql.includes("FROM customer_entitlements"))return{id:"entitlement-1"};
     if(sql.includes("FROM nodus_recommendations"))return rec?.verification_status==="verified"&&rec?.status==="open"?rec:null;
     if(sql.includes("FROM nodus_recommendation_actions"))return existing;
     return null;
    },
    async all(){return{results:[]};},\n    async run(){return{meta:{changes:1}};}
   };
  }
 };
 const request=new Request("https://nodus.example/api/recommendations/rec-1/convert",{
  method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example","cookie":"nodus_session=valid-session"},body:"{}"
 });
 return{context:{request,env:{LEADS_DB:db},waitUntil(promise){promise.catch(()=>{});}},db};
}
test("verified recommendation converts into one tracked task and an audit trail",async()=>{
 const {context,db}=setup();
 const response=await onRequest(context),payload=await response.json();
 assert.equal(response.status,201,JSON.stringify(payload));
 assert.equal(payload.ok,true);
 assert.equal(payload.already_converted,false);
 assert.equal(payload.action.status,"open");
 assert.equal(payload.action.priority,"high");
 assert.equal(db.batches.length,1);
 assert.equal(db.batches[0].length,3);
});
test("recommendation conversion is idempotent",async()=>{
 const existing={id:"action-1",task_id:"task-1",title:"Existing action",status:"open",priority:"high",due_at:"2026-01-03"};
 const {context,db}=setup({existing});
 const response=await onRequest(context),payload=await response.json();
 assert.equal(response.status,200);
 assert.equal(payload.already_converted,true);
 assert.equal(payload.action.task_id,"task-1");
 assert.equal(db.batches.length,0);
});
test("unverified recommendations cannot create workspace actions",async()=>{
 const {context,db}=setup({rec:{...recommendation,verification_status:"rejected"}});
 const response=await onRequest(context),payload=await response.json();
 assert.equal(response.status,404);
 assert.match(payload.error,/verified recommendation/i);
 assert.equal(db.batches.length,0);
});
test("recommendation actions require an authenticated workspace session",async()=>{
 const {context,db}=setup();
 context.request=new Request("https://nodus.example/api/recommendations/rec-1/convert",{
  method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example"},body:"{}"
 });
 const response=await onRequest(context);
 assert.equal(response.status,401);
 assert.equal(db.batches.length,0);
});
