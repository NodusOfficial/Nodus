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
 constructor(database){this.database=database}
 prepare(sql){return new LocalStatement(this.database,sql)}
 async batch(statements){this.database.exec("BEGIN");try{const out=[];for(const statement of statements)out.push(await statement.run());this.database.exec("COMMIT");return out}catch(error){this.database.exec("ROLLBACK");throw error}}
}
async function environment(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const files=(await readdir(new URL("../schema/",import.meta.url))).filter(name=>/^\d+_.+\.sql$/.test(name)).sort();
 for(const file of files)sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
 return {sqlite,env:{LEADS_DB:new LocalD1(sqlite),NODUS_DB:new LocalD1(sqlite),AI:{async run(model,request){
  if(request.messages[0].content.includes("rigorous sales operations analyst"))return {response:JSON.stringify({executive_summary:"Review the recorded workspace opportunities.",qualification_gaps:[],priority_actions:[],risks:[],metrics:{}})};
  const role=request.messages[0].content.split("\n").find(line=>line.startsWith("Your workstream: "))||"";
  const input=JSON.parse(request.messages[1].content);
  const leadId=input.leads[0].id;
  const type=role.includes("Diagnose operational")?"pipeline_exception_report":role.includes("Turn independently verified")?"opportunity_action_brief":role.includes("Prepare an internal contact-readiness")?"contact_readiness_brief":"revenue_operations_memo";
  return {response:JSON.stringify({summary:"Evidence-backed synthetic workspace review.",findings:[{title:"Review recorded need",detail:"Confirm the next operator step against the source record.",priority:"high",lead_id:leadId,source_refs:[{lead_id:leadId,field:"need"}]}],assets:[{asset_type:type,title:"Workspace operator deliverable",content_markdown:"Review the recorded need and confirm the next internal action.",lead_id:leadId,source_refs:[{lead_id:leadId,field:"need"}]}]})};
 }}}};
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
  assert.equal(alphaRun.response.status,201,JSON.stringify(alphaRun.data));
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
 }finally{sqlite.close()}
});
