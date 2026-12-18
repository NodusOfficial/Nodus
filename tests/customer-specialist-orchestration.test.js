import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../_worker.js";

class LocalStatement{
 constructor(database,sql){this.database=database;this.sql=sql;this.values=[]}
 bind(...values){this.values=values;return this}
 async first(){return this.database.prepare(this.sql).get(...this.values)??null}
 async all(){return {results:this.database.prepare(this.sql).all(...this.values)}}
 async run(){const result=this.database.prepare(this.sql).run(...this.values);return {meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid||0)}}}
}
class LocalD1{
 constructor(database){this.database=database;this.batchQueue=Promise.resolve()}
 prepare(sql){return new LocalStatement(this.database,sql)}
 async batch(statements){
  const execute=async()=>{
   this.database.exec("BEGIN");
   try{const out=[];for(const statement of statements)out.push(await statement.run());this.database.exec("COMMIT");return out}
   catch(error){this.database.exec("ROLLBACK");throw error}
  };
  const pending=this.batchQueue.then(execute,execute);
  this.batchQueue=pending.catch(()=>{});
  return pending;
 }
}
async function environment(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const files=(await readdir(new URL("../schema/",import.meta.url))).filter(name=>/^\d+_.+\.sql$/.test(name)).sort();
 for(const file of files)sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
 return {sqlite,env:{LEADS_DB:new LocalD1(sqlite),NODUS_DB:new LocalD1(sqlite)}};
}
function seedTenant(sqlite,suffix){
 const now=new Date(),iso=now.toISOString(),email="operator-"+suffix+"@synthetic.test";
 const accountId="account-"+suffix,workspaceId="workspace-"+suffix,leadId="lead-"+suffix;
 const token=("synthetic-session-"+suffix+"-").padEnd(48,"x");
 const tokenHash=createHash("sha256").update(token).digest("hex");
 sqlite.prepare("INSERT INTO customer_accounts (id,email,password_hash,password_salt,workspace_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?)").run(accountId,email,"unused-test-hash","unused-test-salt",workspaceId,iso,iso);
 sqlite.prepare("INSERT INTO customer_workspaces (id,account_id,display_name,company,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)").run(workspaceId,accountId,"Synthetic Operator "+suffix,"Synthetic Company "+suffix,"active",iso,iso);
 sqlite.prepare("INSERT INTO customer_entitlements (id,customer_email,source_type,source_id,entitlement,status,starts_at,ends_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)").run("entitlement-"+suffix,email,"manual","synthetic-source-"+suffix,"nodus_workspace","active",new Date(now.getTime()-86400000).toISOString(),"",iso);
 sqlite.prepare("INSERT INTO customer_sessions (id,account_id,token_hash,expires_at,created_at,last_seen_at) VALUES (?,?,?,?,?,?)").run("session-"+suffix,accountId,tokenHash,new Date(now.getTime()+86400000).toISOString(),iso,iso);
 sqlite.prepare("INSERT INTO customer_sales_agent_settings (workspace_id,enabled,stale_after_days,updated_at) VALUES (?,1,7,?)").run(workspaceId,iso);
 sqlite.prepare("INSERT INTO customer_sales_leads (id,workspace_id,name,company,need,stage,deal_value,currency,next_action,next_follow_up_at,last_contacted_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").run(leadId,workspaceId,"Synthetic Buyer "+suffix,"Synthetic Retail "+suffix,"Quarterly wholesale supply", "qualified",12000,"USD","",new Date(now.getTime()-86400000*4).toISOString(),new Date(now.getTime()-86400000*12).toISOString(),iso,iso);
 return {token,workspaceId,leadId};
}
async function call(env,path,{method="GET",token,body,ip="198.51.100.77"}={}){
 const headers={"CF-Connecting-IP":ip};
 if(token)headers.Authorization="Bearer "+token;
 if(body!==undefined)headers["Content-Type"]="application/json";
 const response=await worker.fetch(new Request("https://nodus.test"+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
 let data={};try{data=await response.json()}catch{}
 return {response,data};
}

test("authenticated NODUS operating cycle persists evidence-selected work and enforces tenant isolation",async()=>{
 const {sqlite,env}=await environment();
 try{
  const alpha=seedTenant(sqlite,"alpha"),beta=seedTenant(sqlite,"beta");
  const alphaRun=await call(env,"/api/customer/sales/agent/orchestrate",{method:"POST",token:alpha.token,body:{objective:"Prepare evidence-backed opportunity work products."},ip:"198.51.100.11"});
  assert.equal(alphaRun.response.status,201,JSON.stringify({response:alphaRun.data,jobState:sqlite.prepare("SELECT last_error FROM customer_agent_job_state WHERE workspace_id=?").get(alpha.workspaceId)}));
  assert.equal(alphaRun.data.status,"completed");
  assert.equal(alphaRun.data.completed_workstreams,3);
  assert.equal(alphaRun.data.workstream_count,3);
  assert.equal(alphaRun.data.assets.length,3);
  assert.ok(alphaRun.data.assets.every(asset=>asset.provenance.source_refs[0].lead_id===alpha.leadId));
  const alphaAssets=await call(env,"/api/customer/sales/agent/assets",{token:alpha.token});
  const betaAssetsBefore=await call(env,"/api/customer/sales/agent/assets",{token:beta.token});
  assert.equal(alphaAssets.data.assets.length,3);
  assert.deepEqual(betaAssetsBefore.data.assets,[]);
  const crossTenantReview=await call(env,"/api/customer/sales/agent/assets",{method:"PATCH",token:beta.token,body:{id:alphaAssets.data.assets[0].id,review_status:"accepted"}});
  assert.equal(crossTenantReview.response.status,404);
  const betaRun=await call(env,"/api/customer/sales/agent/orchestrate",{method:"POST",token:beta.token,body:{objective:"Prepare evidence-backed opportunity work products."},ip:"198.51.100.12"});
  assert.equal(betaRun.response.status,201,JSON.stringify(betaRun.data));
  const betaAssets=await call(env,"/api/customer/sales/agent/assets",{token:beta.token});
  const alphaAssetsAfter=await call(env,"/api/customer/sales/agent/assets",{token:alpha.token});
  assert.equal(betaAssets.data.assets.length,3);
  assert.ok(betaAssets.data.assets.every(asset=>asset.provenance.source_refs[0].lead_id===beta.leadId));
  assert.ok(alphaAssetsAfter.data.assets.every(asset=>asset.provenance.source_refs[0].lead_id===alpha.leadId));
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_jobs WHERE workspace_id=?").get(alpha.workspaceId).n,1);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_steps WHERE workspace_id=?").get(alpha.workspaceId).n,3);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_assets WHERE workspace_id=?").get(alpha.workspaceId).n,3);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_task_checkpoints WHERE workspace_id=? AND status='succeeded'").get(alpha.workspaceId).n,3);
  assert.ok(sqlite.prepare("SELECT plan_json FROM customer_agent_job_state WHERE workspace_id=?").get(alpha.workspaceId).plan_json.length>2);
 }finally{sqlite.close()}
});

test("interrupted NODUS jobs resume from verified checkpoints without rerunning completed specialists",async()=>{
 const {sqlite,env}=await environment();
 try{
  const tenant=seedTenant(sqlite,"recovery");
  const lead=sqlite.prepare("SELECT id,name,company,need,stage,next_action,next_follow_up_at,last_contacted_at,created_at FROM customer_sales_leads WHERE workspace_id=?").get(tenant.workspaceId);
  const now=new Date(),stale=new Date(now.getTime()-25*60*1000).toISOString(),jobId="job-recovery-"+tenant.workspaceId;
  const taskId="task-pipeline_diagnostics";
  const plan=[{id:taskId,agent_key:"pipeline_diagnostics",depends_on:[],effect:"internal_artifact",input:{workstream_key:"pipeline_diagnostics"}}];
  const output={
   summary:"Restored verified pipeline diagnostics.",
   findings:[{title:"Recorded need requires review",detail:"Confirm the next operator step.",priority:"high",lead_id:lead.id,source_refs:[{lead_id:lead.id,field:"need"}]}],
   assets:[{asset_type:"pipeline_exception_report",title:"Recovered pipeline report",content_markdown:"Review the recorded need and confirm the next internal action.",lead_id:lead.id,source_refs:[{lead_id:lead.id,field:"need"}]}],
   discarded_unreferenced_items:true
  };
  sqlite.prepare("INSERT INTO customer_agent_jobs (id,workspace_id,objective,status,model,input_count,output_json,created_at,completed_at) VALUES (?,?,?,'running','deterministic',1,'{}',?,'')")
   .run(jobId,tenant.workspaceId,"Recover interrupted diagnostics",stale);
  sqlite.prepare("INSERT INTO customer_agent_job_state (job_id,workspace_id,snapshot_json,plan_json,lease_token,heartbeat_at,recovery_count,last_error,updated_at) VALUES (?,?,?,?,?,?,0,'',?)")
   .run(jobId,tenant.workspaceId,JSON.stringify({leads:[lead],activities:[],outcomes:[],businessProfile:null,review:{summary:"Saved deterministic review",proposals:[]}}),JSON.stringify(plan),"old-lease",stale,stale);
  sqlite.prepare("INSERT INTO customer_agent_task_checkpoints (job_id,workspace_id,task_id,agent_key,status,attempts,output_json,verification_json,error_text,started_at,completed_at,updated_at) VALUES (?,?,?,?,'succeeded',1,?,?, '',?,?,?)")
   .run(jobId,tenant.workspaceId,taskId,"pipeline_diagnostics",JSON.stringify(output),JSON.stringify({ok:true,normalized_output:output}),stale,stale,stale);
  const resumed=await call(env,"/api/customer/sales/agent/jobs/recover",{method:"POST",token:tenant.token,body:{job_id:jobId},ip:"198.51.100.88"});
  assert.equal(resumed.response.status,201,JSON.stringify(resumed.data));
  assert.equal(resumed.data.recovered,true);
  assert.equal(resumed.data.status,"completed");
  assert.equal(resumed.data.completed_workstreams,1);
  assert.equal(resumed.data.assets.length,1);
  assert.equal(resumed.data.assets[0].title,"Recovered pipeline report");
  const saved=sqlite.prepare("SELECT status,recovery_count FROM customer_agent_jobs j JOIN customer_agent_job_state s ON s.job_id=j.id WHERE j.id=?").get(jobId);
  assert.equal(saved.status,"completed");
  assert.equal(saved.recovery_count,1);
 }finally{sqlite.close()}
});

function installWorkspaceIntelligenceProvider(material){
 const calls=[];
 globalThis.fetch=async(url,options)=>{
  const payload=JSON.parse(options.body),system=payload.messages[0].content;
  const input=JSON.parse(payload.messages[1].content);
  calls.push({url,payload,system,input});
  let output;
  if(system.includes("supervisory planner")){
   output={tasks:[
    {id:"analysis",agent_key:"analyst",depends_on:[],effect:"internal_artifact"},
    {id:"critique",agent_key:"critic",depends_on:["analysis"],effect:"internal_artifact"},
    {id:"deliverable",agent_key:"deliverable",depends_on:["analysis","critique"],effect:"internal_artifact"}
   ]};
  }else if(system.includes("NODUS Evidence Analyst")){
   output={summary:"The supplied material records milestones but no named owners.",facts:[{statement:"The plan contains milestones.",evidence_quotes:[material]}],inferences:["Ownership may be unclear."],assumptions:[],unknowns:["Who owns each milestone?"],risks:["Accountability is not explicit."],next_steps:["Assign an accountable owner."]};
  }else if(system.includes("NODUS Quality Reviewer")){
   output={unsupported_claims:[],missing_caveats:["The source does not identify owners."],quality_notes:["Do not claim milestones are complete."]};
  }else if(system.includes("NODUS Deliverable Specialist")){
   output={claims:[
    {id:"summary",statement:"The plan records milestones but does not name their owners.",kind:"inference",evidence_quotes:[]},
    {id:"source",statement:"The source explicitly states that the plan has milestones but no named owners.",kind:"fact",evidence_quotes:[material]},
    {id:"interpretation",statement:"Ownership may be unclear.",kind:"inference",evidence_quotes:[]},
    {id:"unknown",statement:"Who owns each milestone?",kind:"unknown",evidence_quotes:[]},
    {id:"next",statement:"Assign an accountable owner to each milestone and define a completion test.",kind:"recommendation",evidence_quotes:[]},
    {id:"limit",statement:"This report uses only the submitted text; no external records or live systems were checked.",kind:"limitation",evidence_quotes:[]}
   ],sections:{summary:["summary"],evidence:["source"],interpretation:["interpretation"],unknowns:["unknown"],next_steps:["next"],limitations:["limit"]}};
  }else throw new Error("Unexpected workspace specialist prompt");
  return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(output)}}]}),{status:200,headers:{"content-type":"application/json"}});
 };
 return calls;
}

test("authenticated workspace intelligence coordinates specialists and persists a source-grounded report",async()=>{
 const originalFetch=globalThis.fetch;
 const {sqlite,env}=await environment();
 const material="The launch plan has milestones but no named owners.";
 try{
  const tenant=seedTenant(sqlite,"general-work");
  env.NODUS_MODEL_API_KEY="test-secret";env.NODUS_MODEL_NAME="unit-test-model";
  const calls=installWorkspaceIntelligenceProvider(material);
  const result=await call(env,"/api/customer/intelligence/work",{method:"POST",token:tenant.token,body:{task:"analyze",input:material},ip:"198.51.100.91"});
  assert.equal(result.response.status,201,JSON.stringify(result.data));
  assert.equal(result.data.ok,true);
  assert.equal(result.data.status,"completed");
  assert.equal(result.data.execution.persisted,true);
  assert.equal(result.data.execution.agents_completed,3);
  assert.match(result.data.result,/Assign an accountable owner/);
  assert.match(result.data.result,/The launch plan has milestones but no named owners/);
  assert.equal(calls.length,4);
  const jobs=await call(env,"/api/customer/intelligence/jobs",{token:tenant.token});
  assert.equal(jobs.data.jobs.length,1);
  assert.equal(jobs.data.jobs[0].status,"completed");
  assert.equal(jobs.data.jobs[0].asset_count,1);
  const assets=await call(env,"/api/customer/intelligence/assets",{token:tenant.token});
  assert.equal(assets.data.assets.length,1);
  assert.equal(assets.data.assets[0].asset_type,"intelligence_analyze");
  assert.equal(assets.data.assets[0].review_status,"draft");
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_steps WHERE workspace_id=? AND status='completed'").get(tenant.workspaceId).n,3);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_task_checkpoints WHERE workspace_id=? AND status='succeeded'").get(tenant.workspaceId).n,3);
 }finally{globalThis.fetch=originalFetch;sqlite.close()}
});

test("workspace intelligence recovery restores verified specialist checkpoints and remains tenant-scoped",async()=>{
 const originalFetch=globalThis.fetch;
 const {sqlite,env}=await environment();
 try{
  const alpha=seedTenant(sqlite,"general-recovery-alpha"),beta=seedTenant(sqlite,"general-recovery-beta");
  env.NODUS_MODEL_API_KEY="test-secret";env.NODUS_MODEL_NAME="unit-test-model";
  let inferenceCalls=0;
  globalThis.fetch=async()=>{inferenceCalls++;throw new Error("Recovery should use verified checkpoints without inference");};
  const material="The launch plan has milestones but no named owners.";
  const now=new Date(),stale=new Date(now.getTime()-25*60*1000).toISOString(),jobId="general-recovery-"+alpha.workspaceId;
  const plan=[
   {id:"analysis",agent_key:"analyst",depends_on:[],effect:"internal_artifact"},
   {id:"critique",agent_key:"critic",depends_on:["analysis"],effect:"internal_artifact"},
   {id:"deliverable",agent_key:"deliverable",depends_on:["analysis","critique"],effect:"internal_artifact"}
  ];
  const outputs=[
   {summary:"The supplied material records milestones.",facts:[{statement:"The plan contains milestones.",evidence_quotes:[material]}],inferences:["Ownership may be unclear."],assumptions:[],unknowns:["Who owns each milestone?"],risks:["Accountability is not explicit."],next_steps:["Assign an accountable owner."]},
   {unsupported_claims:[],missing_caveats:["The source does not identify owners."],quality_notes:["Do not claim milestones are complete."]},
   {result_markdown:"## Summary\nThe plan records milestones but does not name their owners.\n\n## Evidence\n- \""+material+"\"\n\n## Interpretation\nOwnership may be unclear.\n\n## Unknowns\nWho owns each milestone?\n\n## Next steps\nAssign an accountable owner.\n\n## Limitations\nOnly supplied material was checked.",claims:[]}
  ];
  const verifications=outputs.map((output,index)=>({ok:true,evidence:["persisted verification "+index],normalized_output:output}));
  sqlite.prepare("INSERT INTO customer_agent_jobs (id,workspace_id,objective,status,model,input_count,output_json,created_at,completed_at) VALUES (?,?,?,'running','unit-test-model',?,'{}',?,'')")
   .run(jobId,alpha.workspaceId,"Workspace analyze request",material.length,stale);
  sqlite.prepare("INSERT INTO customer_agent_job_state (job_id,workspace_id,snapshot_json,plan_json,lease_token,heartbeat_at,recovery_count,last_error,updated_at) VALUES (?,?,?,?,?,?,0,'',?)")
   .run(jobId,alpha.workspaceId,JSON.stringify({task:"analyze",input:material}),JSON.stringify(plan),"old-lease",stale,stale);
  for(let i=0;i<plan.length;i++){
   sqlite.prepare("INSERT INTO customer_agent_task_checkpoints (job_id,workspace_id,task_id,agent_key,status,attempts,output_json,verification_json,error_text,started_at,completed_at,updated_at) VALUES (?,?,?,?,'succeeded',1,?,?, '',?,?,?)")
    .run(jobId,alpha.workspaceId,plan[i].id,plan[i].agent_key,JSON.stringify(outputs[i]),JSON.stringify(verifications[i]),stale,stale,stale);
  }
  const crossTenant=await call(env,"/api/customer/intelligence/jobs/recover",{method:"POST",token:beta.token,body:{job_id:jobId},ip:"198.51.100.92"});
  assert.equal(crossTenant.response.status,404);
  const recovered=await call(env,"/api/customer/intelligence/jobs/recover",{method:"POST",token:alpha.token,body:{job_id:jobId},ip:"198.51.100.93"});
  assert.equal(recovered.response.status,201,JSON.stringify(recovered.data));
  assert.equal(recovered.data.recovered,true);
  assert.equal(recovered.data.status,"completed");
  assert.equal(recovered.data.execution.persisted,true);
  assert.ok(recovered.data.asset);
  assert.equal(recovered.data.asset.asset_type,"intelligence_analyze");
  assert.equal(inferenceCalls,0);
  const saved=sqlite.prepare("SELECT j.status,s.recovery_count FROM customer_agent_jobs j JOIN customer_agent_job_state s ON s.job_id=j.id WHERE j.id=?").get(jobId);
  assert.equal(saved.status,"completed");
  assert.equal(saved.recovery_count,1);
 }finally{globalThis.fetch=originalFetch;sqlite.close()}
});


test("a worker that loses its lease cannot overwrite a newer owner's task checkpoint",async()=>{
 const originalFetch=globalThis.fetch;
 const {sqlite,env}=await environment();
 const material="The launch plan has milestones but no named owners.";
 try{
  const tenant=seedTenant(sqlite,"lease-fence");
  env.NODUS_MODEL_API_KEY="test-secret";env.NODUS_MODEL_NAME="unit-test-model";
  installWorkspaceIntelligenceProvider(material);
  const providerFetch=globalThis.fetch;
  let leaseReplaced=false;
  globalThis.fetch=async(url,options)=>{
   const payload=JSON.parse(options.body);
   const system=payload.messages[0].content;
   if(!leaseReplaced&&system.includes("NODUS Evidence Analyst")){
    leaseReplaced=true;
    sqlite.prepare("UPDATE customer_agent_job_state SET lease_token='replacement-owner' WHERE workspace_id=?").run(tenant.workspaceId);
   }
   return providerFetch(url,options);
  };
  const result=await call(env,"/api/customer/intelligence/work",{method:"POST",token:tenant.token,body:{task:"analyze",input:material},ip:"198.51.100.93"});
  assert.equal(leaseReplaced,true);
  assert.equal(result.response.status,502);
  const checkpoint=sqlite.prepare("SELECT status,output_json FROM customer_agent_task_checkpoints WHERE workspace_id=? AND task_id='analysis'").get(tenant.workspaceId);
  assert.equal(checkpoint.status,"running");
  assert.equal(checkpoint.output_json,"{}");
 }finally{globalThis.fetch=originalFetch;sqlite.close()}
});
