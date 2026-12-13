import test from "node:test";
import assert from "node:assert/strict";
import { analyseWorkspace } from "../workers/analysis-agent.js";

function mockDb(){
 const writes=[];
 return{
  writes,
  prepare(sql){
   return{
    values:[],
    bind(...values){this.values=values;return this;},
    async all(){return{results:[]};},
    async first(){return null;},
    async run(){writes.push({sql,values:this.values});return{meta:{changes:1}};}
   };
  },
  async batch(statements){writes.push(...statements.map(x=>({sql:x.sql,values:x.values})));return[];}
 };
}
test("scheduled analysis records the same specialist accountability and a valid analysis-run status",async()=>{
 const db=mockDb();
 const result=await analyseWorkspace(db,"workspace-test",{run:async()=>({response:"{}"})},"2026-12-13T12:00:00.000Z");
 assert.equal(result.recordsAnalysed,0);
 assert.equal(result.orchestration.tasks_assigned,9);
 assert.ok(["approved","held"].includes(result.deliveryStatus));
 const taskWrites=db.writes.filter(x=>x.sql.includes("INSERT INTO nodus_agent_tasks"));
 assert.equal(taskWrites.length,9);
 const analysis=db.writes.find(x=>x.sql.includes("INSERT INTO nodus_analysis_runs"));
 assert.ok(analysis);
 assert.ok(["completed","failed"].includes(analysis.values[2]));
 assert.equal(analysis.values[3],0);
});
test("scheduled worker health reports missing bindings as not ready",async()=>{
 const worker=(await import("../workers/analysis-agent.js")).default;
 const response=await worker.fetch(new Request("https://worker.example/health"),{});
 const payload=await response.json();
 assert.equal(response.status,200);
 assert.equal(payload.ok,false);
 assert.equal(payload.database,false);
 assert.equal(payload.workers_ai,false);
});
