import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../_worker.js";

class LocalStatement {
  constructor(database,sql){this.database=database;this.sql=sql;this.values=[];}
  bind(...values){this.values=values;return this;}
  async first(){return this.database.prepare(this.sql).get(...this.values)??null;}
  async all(){return {results:this.database.prepare(this.sql).all(...this.values)};}
  async run(){
    const result=this.database.prepare(this.sql).run(...this.values);
    return {meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid||0)}};
  }
}
class LocalD1 {
  constructor(database){this.database=database;}
  prepare(sql){return new LocalStatement(this.database,sql);}
  async batch(statements){
    this.database.exec("BEGIN");
    try{
      const results=[];
      for(const statement of statements)results.push(await statement.run());
      this.database.exec("COMMIT");
      return results;
    }catch(error){this.database.exec("ROLLBACK");throw error;}
  }
}
async function createEnvironment(){
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  const files=(await readdir(new URL("../schema/",import.meta.url)))
    .filter(name=>/^\d+_.+\.sql$/.test(name)).sort();
  for(const file of files)sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
  return {sqlite,env:{LEADS_DB:new LocalD1(sqlite),NODUS_ADMIN_TOKEN:"test-founder-secret"}};
}
let ipCounter=1;
async function call(env,path,{method="GET",body,token,ip}={}){
  const headers={"CF-Connecting-IP":ip||"198.51.100."+ipCounter++};
  if(body!==undefined)headers["Content-Type"]="application/json";
  if(token)headers.Authorization="Bearer "+token;
  const response=await worker.fetch(new Request("https://nodus.test"+path,{
    method,headers,body:body===undefined?undefined:JSON.stringify(body)
  }),env);
  let data={};try{data=await response.json()}catch{}
  return {response,data};
}
async function createCustomer(env,email,name,company,password){
  const grant=await call(env,"/api/admin/customer-access",{
    method:"POST",token:"test-founder-secret",body:{email,days:30}
  });
  assert.equal(grant.response.status,201,JSON.stringify(grant.data));
  const inviteToken=new URL(grant.data.activation_url).searchParams.get("invite");
  const accepted=await call(env,"/api/customer/accept-invite",{
    method:"POST",body:{invite_token:inviteToken,password,name,company}
  });
  assert.equal(accepted.response.status,201,JSON.stringify(accepted.data));
  return {email,inviteToken,token:accepted.data.token,workspace:accepted.data.workspace};
}

test("customer lifecycle is complete and tenant-isolated across activation, recovery, suspension and deletion",async()=>{
  const {sqlite,env}=await createEnvironment();
  try{
    const alpha=await createCustomer(env,"alpha@example.com","Alpha Owner","Alpha Ltd","Alpha-password-2026!");
    const beta=await createCustomer(env,"beta@example.com","Beta Owner","Beta Ltd","Beta-password-2026!");

    const replay=await call(env,"/api/customer/accept-invite",{
      method:"POST",body:{invite_token:alpha.inviteToken,password:"Another-password-2026!",name:"Replay"}
    });
    assert.equal(replay.response.status,410,"single-use invitations must not be replayable");

    const alphaWorkspace=await call(env,"/api/customer/workspace",{token:alpha.token});
    const betaWorkspace=await call(env,"/api/customer/workspace",{token:beta.token});
    assert.equal(alphaWorkspace.response.status,200);
    assert.equal(betaWorkspace.response.status,200);
    assert.notEqual(alphaWorkspace.data.workspace.id,betaWorkspace.data.workspace.id);

    const alphaLead=await call(env,"/api/customer/sales/leads",{
      method:"POST",token:alpha.token,body:{name:"Alpha Buyer",company:"Alpha Buyer Co",need:"Wholesale supply",stage:"qualified",deal_value:12000,currency:"USD"}
    });
    const betaLead=await call(env,"/api/customer/sales/leads",{
      method:"POST",token:beta.token,body:{name:"Beta Buyer",company:"Beta Buyer Co",need:"Distribution services",stage:"new",deal_value:7000,currency:"USD"}
    });
    assert.equal(alphaLead.response.status,201,JSON.stringify(alphaLead.data));
    assert.equal(betaLead.response.status,201,JSON.stringify(betaLead.data));

    const outcomePayload={
      lead_id:alphaLead.data.id,outcome_type:"won",recorded_value:12000,currency:"USD",
      occurred_at:new Date().toISOString(),evidence_note:"Operator recorded customer-confirmed purchase order.",
      idempotency_key:"alpha-outcome-0001"
    };
    const outcome=await call(env,"/api/customer/sales/outcomes",{
      method:"POST",token:alpha.token,body:outcomePayload
    });
    assert.equal(outcome.response.status,201,JSON.stringify(outcome.data));
    assert.equal(outcome.data.outcome.verification_status,"operator_recorded");
    const duplicateOutcome=await call(env,"/api/customer/sales/outcomes",{
      method:"POST",token:alpha.token,body:outcomePayload
    });
    assert.equal(duplicateOutcome.response.status,200);
    assert.equal(duplicateOutcome.data.idempotent,true);
    const conflictingOutcome=await call(env,"/api/customer/sales/outcomes",{
      method:"POST",token:alpha.token,body:{...outcomePayload,outcome_type:"lost"}
    });
    assert.equal(conflictingOutcome.response.status,409);
    const crossTenantOutcome=await call(env,"/api/customer/sales/outcomes",{
      method:"POST",token:beta.token,body:{...outcomePayload,idempotency_key:"beta-outcome-0001"}
    });
    assert.equal(crossTenantOutcome.response.status,404);
    const betaOutcomes=await call(env,"/api/customer/sales/outcomes",{token:beta.token});
    assert.deepEqual(betaOutcomes.data.outcomes,[]);

    const betaLeads=await call(env,"/api/customer/sales/leads",{token:beta.token});
    assert.deepEqual(betaLeads.data.leads.map(x=>x.id),[betaLead.data.id]);

    const crossTenantUpdate=await call(env,"/api/customer/sales/leads",{
      method:"PATCH",token:beta.token,body:{id:alphaLead.data.id,stage:"won"}
    });
    assert.equal(crossTenantUpdate.response.status,404);

    const crossTenantActivity=await call(env,"/api/customer/sales/activities",{
      method:"POST",token:beta.token,body:{lead_id:alphaLead.data.id,activity_type:"customer_call",body:"Cross-tenant probe"}
    });
    assert.equal(crossTenantActivity.response.status,404);

    const alphaExport=await call(env,"/api/customer/export",{token:alpha.token});
    assert.equal(alphaExport.response.status,200);
    assert.deepEqual(alphaExport.data.sales.opportunities.map(x=>x.id),[alphaLead.data.id]);
    assert.deepEqual(alphaExport.data.sales.outcomes.map(x=>x.id),[outcome.data.outcome.id]);
    assert.equal(alphaExport.data.sales.outcomes[0].verification_status,"operator_recorded");
    assert.equal(JSON.stringify(alphaExport.data).includes("Beta Buyer"),false);

    const resetGrant=await call(env,"/api/admin/customer-password-resets",{
      method:"POST",token:"test-founder-secret",body:{email:alpha.email}
    });
    assert.equal(resetGrant.response.status,201,JSON.stringify(resetGrant.data));
    const resetToken=new URL(resetGrant.data.reset_url).searchParams.get("reset");
    const reset=await call(env,"/api/customer/reset-password",{
      method:"POST",body:{reset_token:resetToken,password:"Alpha-new-password-2026!"}
    });
    assert.equal(reset.response.status,200,JSON.stringify(reset.data));

    const oldSession=await call(env,"/api/customer/workspace",{token:alpha.token});
    assert.equal(oldSession.response.status,401,"password recovery must revoke existing sessions");
    const oldPasswordLogin=await call(env,"/api/customer/login",{
      method:"POST",body:{email:alpha.email,password:"Alpha-password-2026!"}
    });
    assert.equal(oldPasswordLogin.response.status,401);
    const newPasswordLogin=await call(env,"/api/customer/login",{
      method:"POST",body:{email:alpha.email,password:"Alpha-new-password-2026!"}
    });
    assert.equal(newPasswordLogin.response.status,200,JSON.stringify(newPasswordLogin.data));

    const suspend=await call(env,"/api/admin/customer-workspaces",{
      method:"PATCH",token:"test-founder-secret",body:{workspace_id:alpha.workspace.id,status:"suspended"}
    });
    assert.equal(suspend.response.status,200,JSON.stringify(suspend.data));
    const suspendedAccess=await call(env,"/api/customer/workspace",{token:newPasswordLogin.data.token});
    assert.equal(suspendedAccess.response.status,401);

    const reactivate=await call(env,"/api/admin/customer-workspaces",{
      method:"PATCH",token:"test-founder-secret",body:{workspace_id:alpha.workspace.id,status:"active"}
    });
    assert.equal(reactivate.response.status,200);
    const reLogin=await call(env,"/api/customer/login",{
      method:"POST",body:{email:alpha.email,password:"Alpha-new-password-2026!"}
    });
    assert.equal(reLogin.response.status,200);

    const deletion=await call(env,"/api/admin/customer-workspaces/delete",{
      method:"POST",token:"test-founder-secret",body:{
        workspace_id:alpha.workspace.id,confirm_email:alpha.email,reason:"Verified customer deletion request"
      }
    });
    assert.equal(deletion.response.status,200,JSON.stringify(deletion.data));
    assert.equal(deletion.data.deleted,true);

    const alphaAccountCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_accounts WHERE lower(email)=lower(?)").get(alpha.email).n;
    const alphaWorkspaceCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_workspaces WHERE id=?").get(alpha.workspace.id).n;
    const alphaLeadCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_sales_leads WHERE workspace_id=?").get(alpha.workspace.id).n;
    const alphaInvitationCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_invitations WHERE lower(email)=lower(?)").get(alpha.email).n;
    const deletionAuditCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_account_events WHERE workspace_ref=? AND event_type='account_deleted'").get(alpha.workspace.id).n;
    assert.equal(alphaAccountCount,0);
    assert.equal(alphaWorkspaceCount,0);
    assert.equal(alphaLeadCount,0);
    assert.equal(alphaInvitationCount,0,"account deletion must purge stale invitation tokens and their email");
    assert.equal(deletionAuditCount,1,"deletion audit must survive without retaining the account identity");

    const betaStillActive=await call(env,"/api/customer/workspace",{token:beta.token});
    assert.equal(betaStillActive.response.status,200,"deleting one workspace must not affect another tenant");
    const betaStillHasLead=await call(env,"/api/customer/sales/leads",{token:beta.token});
    assert.deepEqual(betaStillHasLead.data.leads.map(x=>x.id),[betaLead.data.id]);
  }finally{sqlite.close();}
});


test("specialist orchestration persists reviewable assets and enforces tenant isolation",async()=>{
  const {sqlite,env}=await createEnvironment();
  env.AI={async run(model,request){
    const prompt=request.messages[0].content;
    const portfolio=prompt.includes("Produce an executive revenue-operations memo");
    const assetType=prompt.includes("Diagnose operational")?"pipeline_exception_report":
      prompt.includes("Create specific opportunity")?"opportunity_action_brief":
      prompt.includes("Prepare internal follow-up")?"follow_up_preparation_brief":"revenue_operations_memo";
    const leadId=JSON.parse(request.messages[1].content).leads[0]?.id;
    return {response:JSON.stringify({
      summary:"Evidence-linked internal review.",
      findings:[{title:"Review recorded opportunity",detail:"Verify the source record before acting.",priority:"normal",lead_id:leadId,source_refs:[{lead_id:leadId,field:"company"}]}],
      assets:[{asset_type:assetType,title:"Operator review brief",content_markdown:"Review the recorded company context and decide the next internal step.",lead_id:portfolio?null:leadId,source_refs:[{lead_id:leadId,field:"company"}]}]
    })};
  }};
  try{
    const alpha=await createCustomer(env,"alpha-specialists@example.com","Alpha Owner","Alpha Ltd","Alpha-password-2026!");
    const beta=await createCustomer(env,"beta-specialists@example.com","Beta Owner","Beta Ltd","Beta-password-2026!");
    const alphaLead=await call(env,"/api/customer/sales/leads",{method:"POST",token:alpha.token,body:{name:"Alpha Buyer",company:"Alpha Buyer Co",need:"Wholesale supply",stage:"qualified"}});
    const betaLead=await call(env,"/api/customer/sales/leads",{method:"POST",token:beta.token,body:{name:"Beta Buyer",company:"Beta Buyer Co",need:"Distribution services",stage:"new"}});
    assert.equal(alphaLead.response.status,201,JSON.stringify(alphaLead.data));
    assert.equal(betaLead.response.status,201,JSON.stringify(betaLead.data));
    const run=await call(env,"/api/customer/sales/agent/orchestrate",{method:"POST",token:alpha.token,body:{objective:"Prepare the most useful internal review work for the active opportunity."}});
    assert.equal(run.response.status,201,JSON.stringify(run.data));
    assert.equal(run.data.status,"completed");
    assert.equal(run.data.completed_agents,4);
    assert.equal(run.data.assets.length,4);
    assert.ok(run.data.assets.every(asset=>asset.lead_id===alphaLead.data.id||(asset.lead_id===null&&asset.asset_type==="revenue_operations_memo")));
    assert.ok(run.data.assets.every(asset=>asset.provenance.source_refs.every(ref=>ref.lead_id===alphaLead.data.id)));
    const alphaJobs=await call(env,"/api/customer/sales/agent/jobs",{token:alpha.token});
    const betaJobs=await call(env,"/api/customer/sales/agent/jobs",{token:beta.token});
    assert.equal(alphaJobs.data.jobs.length,1);
    assert.deepEqual(betaJobs.data.jobs,[]);
    const alphaAssets=await call(env,"/api/customer/sales/agent/assets",{token:alpha.token});
    const betaAssets=await call(env,"/api/customer/sales/agent/assets",{token:beta.token});
    assert.equal(alphaAssets.data.assets.length,4);
    assert.ok(alphaAssets.data.assets.some(asset=>asset.asset_type==="revenue_operations_memo"&&asset.lead_id===null));
    assert.deepEqual(betaAssets.data.assets,[]);
    const ownedAsset=alphaAssets.data.assets.find(asset=>asset.lead_id===alphaLead.data.id);
    const foreignReview=await call(env,"/api/customer/sales/agent/assets",{method:"PATCH",token:beta.token,body:{id:ownedAsset.id,review_status:"accepted"}});
    assert.equal(foreignReview.response.status,404);
    const accepted=await call(env,"/api/customer/sales/agent/assets",{method:"PATCH",token:alpha.token,body:{id:ownedAsset.id,review_status:"accepted"}});
    assert.equal(accepted.response.status,200);
    assert.equal(accepted.data.review_status,"accepted");
    const persisted=sqlite.prepare("SELECT status FROM customer_agent_jobs WHERE workspace_id=?").get(alpha.workspace.id);
    const stepCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_steps WHERE workspace_id=?").get(alpha.workspace.id).n;
    const assetCount=sqlite.prepare("SELECT COUNT(*) AS n FROM customer_agent_assets WHERE workspace_id=?").get(alpha.workspace.id).n;
    assert.equal(persisted.status,"completed");
    assert.equal(stepCount,4);
    assert.equal(assetCount,4);
  }finally{sqlite.close();}
});
