import { summariseOperations, verifyFinding } from "../../engine/intelligence.js";
import { orchestrateBusinessIntelligence } from "../../engine/orchestrator.js";
import { persistRecommendations } from "../../engine/recommendation-store.js";

const DAY = 86_400_000;
const encoder = new TextEncoder();
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), { status, headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store", ...headers } });
const id = () => crypto.randomUUID();
const hex = value => [...new Uint8Array(value)].map(x=>x.toString(16).padStart(2,"0")).join("");
const digest = async value => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
const base64Url = bytes => { let binary=""; for(const byte of bytes)binary+=String.fromCharCode(byte); return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); };
const randomSecret = (bytes=32) => { const value=new Uint8Array(bytes); crypto.getRandomValues(value); return base64Url(value); };
const token = () => randomSecret(32);
const passwordHash = async (password,salt) => {
  const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  return base64Url(new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt:encoder.encode(salt),iterations:120000,hash:"SHA-256"},key,256)));
};
const safeEqual = (left,right) => { const a=encoder.encode(String(left)),b=encoder.encode(String(right)); if(a.length!==b.length)return false; let diff=0; for(let i=0;i<a.length;i++)diff|=a[i]^b[i]; return diff===0; };
const cookie = (value,age=7*86400) => "nodus_session="+value+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age="+age;
const readCookie = (request,name) => ((request.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))||"").slice(name.length+1);
const readSessionToken = request => readCookie(request,"nodus_session") || ((request.headers.get("authorization")||"").startsWith("Bearer ")?request.headers.get("authorization").slice(7).trim():"");
const body = async request => { if(!(request.headers.get("content-type")||"").includes("application/json"))throw Error("Send application/json."); const text=await request.text(); if(text.length>100000)throw Error("Request too large."); return JSON.parse(text||"{}"); };
const validOrigin = request => !request.headers.get("origin") || request.headers.get("origin")===new URL(request.url).origin;
const dbOf = env => { const db=env.LEADS_DB||env.NODUS_DB; if(!db)throw Error("LEADS_DB binding is missing."); return db; };
const failure = error => {
  console.error("NODUS API request failed",error);
  if(error instanceof SyntaxError)return json({error:"Invalid JSON request body."},400);
  if(error?.message==="Send application/json.")return json({error:"Send application/json."},415);
  if(error?.message==="Request too large.")return json({error:"Request too large."},413);
  return json({error:"NODUS could not complete this request. Try again."},500);
};

async function rateAllowed(db,key,now,limit=10) {
  const nowSeconds=Math.floor(Date.now()/1000),windowStart=nowSeconds-900,bucket=await digest("nodus-auth:"+key);
  await db.prepare("INSERT INTO request_rate_limits(bucket_key,window_started_at,request_count,updated_at) VALUES(?,?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET request_count=CASE WHEN window_started_at<? THEN 1 ELSE request_count+1 END,window_started_at=CASE WHEN window_started_at<? THEN ? ELSE window_started_at END,updated_at=excluded.updated_at")
    .bind(bucket,nowSeconds,now,windowStart,windowStart,now).run();
  const row=await db.prepare("SELECT request_count FROM request_rate_limits WHERE bucket_key=?").bind(bucket).first();
  return Number(row?.request_count||0)<=limit;
}
async function authorize(context) {
  const db=dbOf(context.env),sessionToken=readSessionToken(context.request);
  if(!sessionToken)return {error:json({error:"Sign in required."},401)};
  const now=new Date().toISOString(),hash=await digest(sessionToken);
  const user=await db.prepare("SELECT s.id AS session_id,a.id AS account_id,a.email,a.workspace_id,w.display_name,w.company,w.status AS workspace_status FROM customer_sessions s JOIN customer_accounts a ON a.id=s.account_id JOIN customer_workspaces w ON w.id=a.workspace_id WHERE s.token_hash=? AND s.expires_at>?")
    .bind(hash,now).first();
  if(!user)return {error:json({error:"Session expired. Sign in again."},401)};
  if(user.workspace_status!=="active")return {error:json({error:"This workspace is not active. Contact NODUS support."},403)};
  const entitlement=await db.prepare("SELECT id FROM customer_entitlements WHERE lower(customer_email)=lower(?) AND entitlement='nodus_workspace' AND status='active' AND starts_at<=? AND (ends_at='' OR ends_at>?) ORDER BY starts_at DESC LIMIT 1")
    .bind(user.email,now,now).first();
  if(!entitlement)return {error:json({error:"Workspace access is not active. Contact NODUS support."},403)};
  await db.prepare("UPDATE customer_sessions SET last_seen_at=? WHERE id=?").bind(now,user.session_id).run();
  return {db,user,workspaceId:user.workspace_id};
}
async function getRows(db,table,workspaceId) {
  const result=await db.prepare("SELECT * FROM "+table+" WHERE workspace_id=? ORDER BY updated_at DESC").bind(workspaceId).all();
  return result.results||[];
}
const TABLES={clients:"nodus_clients",projects:"nodus_projects",tasks:"nodus_tasks",opportunities:"nodus_opportunities",interactions:"nodus_interactions",documents:"nodus_documents"};

async function executeWorkspaceCycle(context,workspaceId,now=new Date().toISOString()){
 const db=dbOf(context.env);
 const [clients,projects,tasks,opportunities,interactions,documents,memory,feedback]=await Promise.all([
  ...Object.entries(TABLES).map(([key,table])=>getRows(db,table,workspaceId)),
  db.prepare("SELECT * FROM customer_business_profiles WHERE workspace_id=?").bind(workspaceId).first(),
  db.prepare("SELECT category,feedback_type,created_at FROM nodus_recommendation_feedback WHERE workspace_id=? ORDER BY created_at DESC LIMIT 50").bind(workspaceId).all()
 ]);
 const records={clients,projects,tasks,opportunities,interactions,documents,memory:memory||{},feedback:feedback.results||[]};
 const orchestration=await orchestrateBusinessIntelligence(records,now,context.env.AI);
 const freshCollections=await Promise.all(Object.entries(TABLES).map(async([key,table])=>[key,await getRows(db,table,workspaceId)]));
 const freshRecords=Object.fromEntries(freshCollections);
 const staleFindings=orchestration.findings.filter(finding=>!verifyFinding(finding,freshRecords).verified);
 orchestration.final_source_recheck={status:staleFindings.length?"failed":"completed",checked:orchestration.findings.length,rejected:staleFindings.length,
  method:"independent-recheck-against-current-database-records"};
 for(const execution of orchestration.executions.filter(item=>item.task)){
  execution.task.checks.final_source_recheck=staleFindings.length?"failed":"completed";
  if(staleFindings.length){
   execution.task.checks.cross_check="failed";
   execution.task.checks.publishable=false;
   execution.task.delivery_gate_reason="The final database recheck found source evidence changed during analysis. No findings from this cycle are delivered.";
  }
 }
 if(staleFindings.length){
  orchestration.delivery_status="held";
  orchestration.status="partial";
  orchestration.findings=[];
  orchestration.tasks_completed=0;
  orchestration.tasks_held=orchestration.tasks_assigned;
 }
 const persistence=orchestration.delivery_status==="approved"?await persistRecommendations(db,workspaceId,orchestration.findings,now):{refreshed:0,staleClosed:0};
 await db.prepare("INSERT INTO nodus_orchestration_runs(id,workspace_id,status,agents_total,agents_completed,agents_failed,candidates_generated,findings_verified,findings_rejected,execution_json,started_at,completed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
  .bind(orchestration.orchestration_id,workspaceId,orchestration.status,orchestration.agents_total,orchestration.agents_completed,orchestration.agents_failed,orchestration.candidates_generated,orchestration.findings_verified,orchestration.findings_rejected,JSON.stringify(orchestration.executions),orchestration.started_at,orchestration.completed_at).run();
 for(const execution of orchestration.executions){
  await db.prepare("INSERT INTO nodus_agent_runs(id,orchestration_id,workspace_id,agent_id,agent_version,domain,status,duration_ms,findings_generated,metrics_json,error_message,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
   .bind(id(),orchestration.orchestration_id,workspaceId,execution.agent_id,execution.version,execution.domain,execution.status,execution.duration_ms,execution.findings_generated,JSON.stringify(execution.metrics||{}),execution.error||"",now).run();
 }
 for(const execution of orchestration.executions.filter(item=>item.task)){
  const task=execution.task;
  await db.prepare("INSERT INTO nodus_agent_tasks(id,orchestration_id,workspace_id,agent_id,agent_version,objective,input_types_json,input_counts_json,input_snapshot_hash,output_snapshot_hash,execution_status,verification_status,cross_check_status,delivery_status,findings_generated,findings_verified,findings_rejected,execution_json,assigned_at,started_at,completed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
   .bind(task.task_id,orchestration.orchestration_id,workspaceId,execution.agent_id,execution.version,task.objective,JSON.stringify(task.input_types),JSON.stringify(task.input_record_counts),task.input_snapshot_hash,task.output_snapshot_hash,task.execution_status,
    task.checks.independent_verification,task.checks.cross_check,task.checks.publishable?"approved":"held",task.findings_generated,task.findings_verified,task.findings_rejected,JSON.stringify(task),task.assigned_at,task.started_at,task.completed_at).run();
 }
 const saved=await db.prepare("SELECT * FROM nodus_recommendations WHERE workspace_id=? AND status='open' ORDER BY priority_score DESC LIMIT 50").bind(workspaceId).all();
 return{orchestration,persistence,records_analysed:Object.values(records).filter(Array.isArray).reduce((n,items)=>n+items.length,0),recommendations:saved.results||[]};
}
async function drainWorkspaceAnalysisQueue(context,workspaceId){
 await new Promise(resolve=>setTimeout(resolve,1200));
 const db=dbOf(context.env);
 for(let cycle=0;cycle<3;cycle++){
  const lease=id(),now=new Date().toISOString(),leaseUntil=new Date(Date.now()+120000).toISOString();
  const acquired=await db.prepare("UPDATE nodus_analysis_queue SET status='running',lease_token=?,lease_until=?,attempts=attempts+1,updated_at=? WHERE workspace_id=? AND (status='pending' OR (status='running' AND lease_until<?))")
   .bind(lease,leaseUntil,now,workspaceId,now).run();
  if(!(acquired.meta?.changes||0))return;
  const request=await db.prepare("SELECT requested_at FROM nodus_analysis_queue WHERE workspace_id=? AND lease_token=?").bind(workspaceId,lease).first();
  const requestedAt=request?.requested_at||now;
  try{
   await executeWorkspaceCycle(context,workspaceId,new Date().toISOString());
   const settled=await db.prepare("UPDATE nodus_analysis_queue SET status='idle',lease_token='',lease_until='',last_error='',updated_at=? WHERE workspace_id=? AND lease_token=? AND requested_at=?")
    .bind(new Date().toISOString(),workspaceId,lease,requestedAt).run();
   if((settled.meta?.changes||0))return;
   await db.prepare("UPDATE nodus_analysis_queue SET status='pending',lease_token='',lease_until='',updated_at=? WHERE workspace_id=? AND lease_token=?")
    .bind(new Date().toISOString(),workspaceId,lease).run();
  }catch(error){
   await db.prepare("UPDATE nodus_analysis_queue SET status='pending',lease_token='',lease_until='',last_error=?,updated_at=? WHERE workspace_id=? AND lease_token=?")
    .bind(String(error?.message||"Background analysis failed").slice(0,500),new Date().toISOString(),workspaceId,lease).run();
   return;
  }
 }
}
async function enqueueWorkspaceAnalysis(context,workspaceId,now){
 const db=dbOf(context.env);
 await db.prepare("INSERT INTO nodus_analysis_queue(workspace_id,requested_at,status,updated_at) VALUES(?,?,'pending',?) ON CONFLICT(workspace_id) DO UPDATE SET requested_at=excluded.requested_at,status=CASE WHEN nodus_analysis_queue.status='running' THEN 'running' ELSE 'pending' END,updated_at=excluded.updated_at")
  .bind(workspaceId,now,now).run();
 if(typeof context.waitUntil==="function")context.waitUntil(drainWorkspaceAnalysisQueue(context,workspaceId).catch(()=>{}));
}

export async function onRequest(context) {
  const {request,env}=context,url=new URL(request.url),path=url.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),method=request.method;
  if(!validOrigin(request)&&method!=="GET")return json({error:"Invalid request origin."},403);
  try {
    const db=dbOf(env),now=new Date().toISOString();
    if(path[0]==="health"&&method==="GET"){
      const [probe,tables]=await Promise.all([
        db.prepare("SELECT 1 AS ok").first(),
        db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()
      ]);
      const available=new Set((tables.results||[]).map(row=>row.name));
      const required=["customer_accounts","customer_entitlements","customer_workspaces","request_rate_limits","nodus_recommendations","nodus_orchestration_runs","nodus_agent_tasks"];
      const missing=required.filter(name=>!available.has(name));
      const databaseReady=Number(probe?.ok)===1,schemaReady=missing.length===0,aiAvailable=!!env.AI&&typeof env.AI.run==="function",operatorReady=String(env.NODUS_ADMIN_TOKEN||"").length>=48;
      const ready=databaseReady&&schemaReady&&aiAvailable&&operatorReady;
      return json({ok:ready,service:"nodus-operational-intelligence",database:databaseReady,schema:{ok:schemaReady,missing},workers_ai:aiAvailable,operator_console:operatorReady},ready?200:503);
    }
    if(path[0]==="demo"&&path[1]==="intelligence"&&method==="POST") {
      const ip=request.headers.get("CF-Connecting-IP")||"unknown";
      if(!await rateAllowed(db,"public-demo:"+ip,now,12))return json({error:"Demo analysis limit reached. Try again in 15 minutes."},429);
      const ago=days=>new Date(Date.parse(now)-days*DAY).toISOString();
      const records={
        memory:{company:"Northstar Studio",industry:"Creative and digital services",revenue_model:"Monthly retainers and fixed-scope projects",products_services:"Brand strategy, web design and ongoing digital support",target_customers:"Growing B2B service companies",sales_process:"Discovery call, proposal, review, signed engagement",pain_points:"Inconsistent follow-up and delivery visibility"},
        clients:[{id:"demo-client-01",name:"Maya Chen",company:"Northstar Studio",status:"active",last_contacted_at:ago(23),notes:"Retainer client; quarterly review pending."}],
        projects:[{id:"demo-project-01",name:"Brand delivery",status:"active",due_at:ago(5),updated_at:ago(2)}],
        tasks:[{id:"demo-task-01",title:"Send revised scope",status:"open",due_at:ago(4),owner_name:""}],
        opportunities:[{id:"demo-opportunity-01",title:"Quarterly advisory retainer",stage:"proposal",last_activity_at:ago(16),updated_at:ago(16),next_step:"",value_amount:12000,currency:"USD",client_id:"demo-client-01"}],
        interactions:[{id:"demo-interaction-01",title:"Scope review call",client_id:"demo-client-01",opportunity_id:"demo-opportunity-01",channel:"meeting",direction:"inbound",occurred_at:ago(3),summary:"Client agreed that the revised scope will be sent by Friday.",outcome:""}],
        documents:[{id:"demo-document-01",title:"Retainer proposal notes",document_type:"proposal",client_id:"demo-client-01",content_text:"Quarterly advisory retainer proposal. Revised scope requested by the client; delivery date and final approval are not yet recorded.",source_name:"proposal-notes.txt"}]
      };
      const orchestration=await orchestrateBusinessIntelligence(records,now,env.AI);
      return json({demo:true,records_analysed:6,orchestration});
    }
    if(path[0]==="auth"&&["login","activate"].includes(path[1])&&method==="POST") {
      const attempt=await body(request.clone()),email=String(attempt.email||"").trim().toLowerCase(),ip=request.headers.get("CF-Connecting-IP")||"unknown";
      if(!await rateAllowed(db,ip+"|"+email,now))return json({error:"Too many attempts. Wait 15 minutes and try again."},429);
    }
    if(path[0]==="access-requests"&&method==="POST") {
      const attempt=await body(request.clone()),email=String(attempt.email||"").trim().toLowerCase(),ip=request.headers.get("CF-Connecting-IP")||"unknown";
      if(!await rateAllowed(db,ip+"|"+email,now))return json({error:"Too many requests. Try again later."},429);
    }

    if(path[0]==="access-requests"&&method==="POST") {
      const input=await body(request);
      if(String(input.website_trap||"").trim())return json({ok:true});
      const name=String(input.name||"").trim().slice(0,120),company=String(input.company||"").trim().slice(0,160),email=String(input.email||"").trim().toLowerCase();
      const challenge=String(input.challenge||"").trim().slice(0,2000),businessType=String(input.business_type||"").trim().slice(0,100);
      if(!name||!company||!challenge||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))return json({error:"Complete your name, company, valid email and current challenge."},422);
      const requestId=id();
      await db.prepare("INSERT INTO nodus_access_requests(id,name,company,email,website,industry,business_type,team_size,tools,current_process,challenge,audit_json,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'pending',?,?)")
        .bind(requestId,name,company,email,String(input.website||"").slice(0,240),String(input.industry||"").slice(0,120),businessType,String(input.team_size||"").slice(0,40),String(input.tools||"").slice(0,500),String(input.current_process||"").slice(0,2000),challenge,String(input.audit_json||"").slice(0,6000),now,now).run();
      return json({ok:true,request_id:requestId,message:"Your request has been received."},201);
    }

    // Operator console API. The secret is never exposed to the browser.
    if(path[0]==="admin") {
      const header=request.headers.get("authorization")||"",secret=env.NODUS_ADMIN_TOKEN||"";
      if(!secret||!header.startsWith("Bearer ")||!safeEqual(header.slice(7),secret))return json({error:"Unauthorized."},401);
      if(path[1]==="overview"&&method==="GET") {
        const [workspaces,entitlements,recommendations,analysis,requests]=await Promise.all([
          db.prepare("SELECT COUNT(*) AS total FROM customer_workspaces").first(),
          db.prepare("SELECT COUNT(DISTINCT customer_email) AS total FROM customer_entitlements WHERE entitlement='nodus_workspace' AND status='active' AND starts_at<=? AND (ends_at='' OR ends_at>?)").bind(now,now).first(),
          db.prepare("SELECT COUNT(*) AS total FROM nodus_recommendations WHERE status='open'").first(),
          db.prepare("SELECT MAX(completed_at) AS latest FROM nodus_analysis_runs").first(),
          db.prepare("SELECT COUNT(*) AS total FROM nodus_access_requests WHERE status='pending'").first()
        ]);
        return json({stats:{workspaces:Number(workspaces?.total||0),activeEntitlements:Number(entitlements?.total||0),openRecommendations:Number(recommendations?.total||0),pendingRequests:Number(requests?.total||0),lastAnalysis:analysis?.latest||null}});
      }
      if(path[1]==="invitations"&&method==="GET") {
        const result=await db.prepare("SELECT id,email,expires_at,accepted_at,created_at FROM customer_invitations ORDER BY created_at DESC LIMIT 50").all();
        return json({invitations:result.results||[]});
      }
      if(path[1]==="invitations"&&method==="POST") {
        const input=await body(request),email=String(input.email||"").trim().toLowerCase();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Enter a valid customer email."},422);
        const inviteToken=token(),inviteId=id(),expires=new Date(Date.now()+7*DAY).toISOString();
        await db.batch([
          db.prepare("INSERT INTO customer_invitations(id,email,token_hash,expires_at,accepted_at,created_by,created_at) VALUES(?,?,?,?, '', 'founder', ?)").bind(inviteId,email,await digest(inviteToken),expires,now),
          db.prepare("INSERT INTO customer_entitlements(id,customer_email,source_type,source_id,entitlement,status,starts_at,ends_at,created_at) VALUES(?,?, 'manual', ?, 'nodus_workspace', 'active', ?, '', ?)").bind(id(),email,inviteId,now,now)
        ]);
        return json({invitation:{id:inviteId,email,expires_at:expires,url:new URL("/app/?invite="+inviteToken,request.url).toString()}},201);
      }
      if(path[1]==="access-requests"&&method==="GET") {
        const result=await db.prepare("SELECT id,name,company,email,website,industry,business_type,team_size,tools,current_process,challenge,audit_json,status,created_at FROM nodus_access_requests ORDER BY created_at DESC LIMIT 50").all();
        return json({requests:result.results||[]});
      }
      if(path[1]==="access-requests"&&path.length===4&&method==="POST"&&path[3]==="approve") {
        const requestId=path[2],record=await db.prepare("SELECT * FROM nodus_access_requests WHERE id=? AND status='pending'").bind(requestId).first();
        if(!record)return json({error:"Pending access request not found."},404);
        const existing=await db.prepare("SELECT id FROM customer_accounts WHERE lower(email)=lower(?)").bind(record.email).first();
        if(existing)return json({error:"This email already has an account. Manage its entitlement instead."},409);
        const inviteToken=token(),inviteId=id(),expires=new Date(Date.now()+7*DAY).toISOString();
        await db.batch([
          db.prepare("INSERT INTO customer_invitations(id,email,token_hash,expires_at,accepted_at,created_by,created_at) VALUES(?,?,?,?, '', 'founder', ?)").bind(inviteId,record.email,await digest(inviteToken),expires,now),
          db.prepare("INSERT INTO customer_entitlements(id,customer_email,source_type,source_id,entitlement,status,starts_at,ends_at,created_at) VALUES(?,?, 'manual', ?, 'nodus_workspace', 'active', ?, '', ?)").bind(id(),record.email,inviteId,now,now),
          db.prepare("UPDATE nodus_access_requests SET status='approved',updated_at=? WHERE id=? AND status='pending'").bind(now,requestId)
        ]);
        return json({invitation:{id:inviteId,email:record.email,expires_at:expires,url:new URL("/app/?invite="+inviteToken,request.url).toString()}},201);
      }
      if(path[1]==="access-requests"&&path.length===4&&method==="POST"&&path[3]==="decline") {
        const requestId=path[2],result=await db.prepare("UPDATE nodus_access_requests SET status='declined',updated_at=? WHERE id=? AND status='pending'").bind(now,requestId).run();
        return json({ok:(result.meta?.changes||0)>0});
      }
      if(path[1]==="invitations"&&path.length===3&&method==="DELETE") {
        const invitation=await db.prepare("SELECT id FROM customer_invitations WHERE id=? AND accepted_at=''").bind(path[2]).first();
        if(!invitation)return json({error:"Pending invitation not found."},404);
        await db.batch([
          db.prepare("UPDATE customer_invitations SET accepted_at='revoked' WHERE id=? AND accepted_at=''").bind(path[2]),
          db.prepare("UPDATE customer_entitlements SET status='revoked' WHERE source_type='manual' AND source_id=? AND entitlement='nodus_workspace'").bind(path[2])
        ]);
        return json({ok:true});
      }
      return json({error:"Admin route not found."},404);
    }

    // Activate a workspace only with a valid, single-use operator invitation.
    if(path[0]==="auth"&&path[1]==="activate"&&method==="POST") {
      const input=await body(request),email=String(input.email||"").trim().toLowerCase(),password=String(input.password||""),company=String(input.company||"").trim().slice(0,160),inviteToken=String(input.invite_token||"");
      if(password.length<12)return json({error:"Password must contain at least 12 characters."},422);
      if(!company)return json({error:"Enter your company name."},422);
      const invitation=await db.prepare("SELECT * FROM customer_invitations WHERE token_hash=? AND email=? AND accepted_at='' AND expires_at>?").bind(await digest(inviteToken),email,now).first();
      if(!invitation)return json({error:"This invitation is invalid, expired or already used."},410);
      const existing=await db.prepare("SELECT id FROM customer_accounts WHERE email=?").bind(email).first();
      if(existing)return json({error:"An account already exists for this email. Sign in instead."},409);
      const entitlement=await db.prepare("SELECT id FROM customer_entitlements WHERE lower(customer_email)=lower(?) AND source_type='manual' AND source_id=? AND entitlement='nodus_workspace' AND status='active'").bind(email,invitation.id).first();
      if(!entitlement)return json({error:"No active workspace entitlement is attached to this invitation."},403);
      const accountId=id(),workspaceId=id(),sessionId=id(),sessionToken=token(),salt=randomSecret(16),hash=await passwordHash(password,salt),expires=new Date(Date.now()+7*DAY).toISOString();
      await db.batch([
        db.prepare("INSERT INTO customer_accounts(id,email,password_hash,password_salt,workspace_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)").bind(accountId,email,hash,salt,workspaceId,now,now),
        db.prepare("INSERT INTO customer_workspaces(id,account_id,display_name,company,status,created_at,updated_at) VALUES(?,?,?,?, 'active',?,?)").bind(workspaceId,accountId,company,company,now,now),
        db.prepare("INSERT INTO customer_business_profiles(workspace_id,company,created_at,updated_at) VALUES(?,?,?,?)").bind(workspaceId,company,now,now),
        db.prepare("INSERT INTO customer_sessions(id,account_id,token_hash,expires_at,created_at,last_seen_at) VALUES(?,?,?,?,?,?)").bind(sessionId,accountId,await digest(sessionToken),expires,now,now),
        db.prepare("UPDATE customer_invitations SET accepted_at=? WHERE id=? AND accepted_at=''").bind(now,invitation.id)
      ]);
      return json({user:{id:accountId,email},workspace:{id:workspaceId,display_name:company,company}},201,{"set-cookie":cookie(sessionToken)});
    }

    if(path[0]==="auth"&&path[1]==="register"&&method==="POST")return json({error:"Self-service registration is disabled. Request a workspace invitation."},403);
    if(path[0]==="auth"&&path[1]==="login"&&method==="POST") {
      const input=await body(request),email=String(input.email||"").trim().toLowerCase(),password=String(input.password||"");
      const account=await db.prepare("SELECT * FROM customer_accounts WHERE email=?").bind(email).first();
      if(!account||!safeEqual(await passwordHash(password,account.password_salt),account.password_hash))return json({error:"Email or password is incorrect."},401);
      const workspace=await db.prepare("SELECT id,display_name,company,status FROM customer_workspaces WHERE id=?").bind(account.workspace_id).first();
      if(!workspace||workspace.status!=="active")return json({error:"This workspace is not active. Contact NODUS support."},403);
      const entitlement=await db.prepare("SELECT id FROM customer_entitlements WHERE lower(customer_email)=lower(?) AND entitlement='nodus_workspace' AND status='active' AND starts_at<=? AND (ends_at='' OR ends_at>?) LIMIT 1").bind(email,now,now).first();
      if(!entitlement)return json({error:"Workspace access is not active. Contact NODUS support."},403);
      const sessionToken=token(),expires=new Date(Date.now()+7*DAY).toISOString();
      await db.prepare("INSERT INTO customer_sessions(id,account_id,token_hash,expires_at,created_at,last_seen_at) VALUES(?,?,?,?,?,?)").bind(id(),account.id,await digest(sessionToken),expires,now,now).run();
      return json({user:{id:account.id,email},workspace},200,{"set-cookie":cookie(sessionToken)});
    }
    if(path[0]==="auth"&&path[1]==="logout"&&method==="POST") {
      const sessionToken=readSessionToken(request);
      if(sessionToken)await db.prepare("DELETE FROM customer_sessions WHERE token_hash=?").bind(await digest(sessionToken)).run();
      return json({ok:true},200,{"set-cookie":cookie("",0)});
    }

    const auth=await authorize(context);if(auth.error)return auth.error;
    const {workspaceId}=auth;
    if(path[0]==="auth"&&path[1]==="session"&&method==="GET")return json({user:{id:auth.user.account_id,email:auth.user.email},workspace:{id:workspaceId,display_name:auth.user.display_name,company:auth.user.company}});
    if(path[0]==="overview"&&method==="GET") {
      const [clients,projects,tasks,opportunities,interactions,documents,recommendations,memory,lastRun]=await Promise.all([
        ...Object.entries(TABLES).map(([key,table])=>getRows(db,table,workspaceId)),
        db.prepare("SELECT * FROM nodus_recommendations WHERE workspace_id=? AND status='open' ORDER BY priority_score DESC LIMIT 50").bind(workspaceId).all(),
        db.prepare("SELECT * FROM customer_business_profiles WHERE workspace_id=?").bind(workspaceId).first(),
        db.prepare("SELECT id,status,agents_total,agents_completed,agents_failed,candidates_generated,findings_verified,findings_rejected,started_at,completed_at FROM nodus_orchestration_runs WHERE workspace_id=? ORDER BY started_at DESC LIMIT 1").bind(workspaceId).first()
      ]);
      const records={clients,projects,tasks,opportunities,interactions,documents,recommendations:recommendations.results||[]};
      let lastOrchestration=null;
      if(lastRun){
        const [agentRuns,taskRuns]=await Promise.all([
          db.prepare("SELECT agent_id,agent_version,domain,status,duration_ms,findings_generated,metrics_json,error_message FROM nodus_agent_runs WHERE workspace_id=? AND orchestration_id=? ORDER BY created_at ASC").bind(workspaceId,lastRun.id).all(),
          db.prepare("SELECT agent_id,execution_json,delivery_status FROM nodus_agent_tasks WHERE workspace_id=? AND orchestration_id=?").bind(workspaceId,lastRun.id).all()
        ]);
        const tasksByAgent=new Map((taskRuns.results||[]).map(row=>{let task={};try{task=JSON.parse(row.execution_json||"{}");}catch{}return[row.agent_id,{...task,checks:task.checks||{},delivery_status:row.delivery_status}];}));
        const tasks=taskRuns.results||[];
        const tasksCompleted=tasks.filter(x=>x.delivery_status==="approved").length;
        lastOrchestration={...lastRun,delivery_status:tasksCompleted===tasks.length?"approved":"held",tasks_assigned:tasks.length,tasks_completed:tasksCompleted,tasks_held:tasks.length-tasksCompleted,
          executions:(agentRuns.results||[]).map(x=>{let metrics={};try{metrics=JSON.parse(x.metrics_json||"{}");}catch{}return{agent_id:x.agent_id,version:x.agent_version,domain:x.domain,status:x.status,duration_ms:x.duration_ms,findings_generated:x.findings_generated,metrics,error:x.error_message||"",...(tasksByAgent.has(x.agent_id)?{task:tasksByAgent.get(x.agent_id)}:{})};})};
      }
      return json({summary:summariseOperations(records),...records,memory:memory||{},lastOrchestration});
    }
    if(path[0]==="memory"&&method==="GET") {
      const memory=await db.prepare("SELECT * FROM customer_business_profiles WHERE workspace_id=?").bind(workspaceId).first();
      return json({memory:memory||{}});
    }
    if(path[0]==="memory"&&method==="PUT") {
      const input=await body(request),keys=["company","website","industry","revenue_model","products_services","target_customers","lead_sources","sales_process","average_deal_value","monthly_lead_volume","monthly_revenue_range","pain_points"];
      const values=keys.map(key=>String(input[key]||"").trim().slice(0,3000));
      const company=values[0].slice(0,160),complete=!!(company&&values[2]&&values[4]&&values[5]&&values[7]),profileStatus=complete?"complete":"incomplete";
      await db.prepare("INSERT INTO customer_business_profiles(workspace_id,company,website,industry,revenue_model,products_services,target_customers,lead_sources,sales_process,average_deal_value,monthly_lead_volume,monthly_revenue_range,pain_points,profile_status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET company=excluded.company,website=excluded.website,industry=excluded.industry,revenue_model=excluded.revenue_model,products_services=excluded.products_services,target_customers=excluded.target_customers,lead_sources=excluded.lead_sources,sales_process=excluded.sales_process,average_deal_value=excluded.average_deal_value,monthly_lead_volume=excluded.monthly_lead_volume,monthly_revenue_range=excluded.monthly_revenue_range,pain_points=excluded.pain_points,profile_status=excluded.profile_status,updated_at=excluded.updated_at")
        .bind(workspaceId,...values,profileStatus,now,now).run();
      await db.prepare("UPDATE customer_workspaces SET company=?,updated_at=? WHERE id=?").bind(company,now,workspaceId).run();
      await enqueueWorkspaceAnalysis(context,workspaceId,now);
      return json({ok:true,profile_status:profileStatus,updated_at:now,analysis_queued:true});
    }
    if(path[0]==="intelligence"&&path[1]==="run"&&method==="POST") {
      const result=await executeWorkspaceCycle(context,workspaceId,now),orchestration=result.orchestration;
      return json({
        analysed_at:now,records_analysed:result.records_analysed,
        recommendations_created_or_refreshed:result.persistence.refreshed,
        recommendations_closed_as_stale:result.persistence.staleClosed,
        orchestration:{id:orchestration.orchestration_id,status:orchestration.status,delivery_status:orchestration.delivery_status,tasks_assigned:orchestration.tasks_assigned,tasks_completed:orchestration.tasks_completed,tasks_held:orchestration.tasks_held,final_source_recheck:orchestration.final_source_recheck,agents_total:orchestration.agents_total,agents_completed:orchestration.agents_completed,agents_failed:orchestration.agents_failed,candidates_generated:orchestration.candidates_generated,findings_verified:orchestration.findings_verified,findings_rejected:orchestration.findings_rejected,executions:orchestration.executions,supervision:orchestration.supervision},
        recommendations:result.recommendations
      });
    }
    if(path[0]==="intelligence"&&path[1]==="runs"&&method==="GET") {
      const runs=await db.prepare("SELECT id,status,agents_total,agents_completed,agents_failed,candidates_generated,findings_verified,findings_rejected,started_at,completed_at FROM nodus_orchestration_runs WHERE workspace_id=? ORDER BY started_at DESC LIMIT 20").bind(workspaceId).all();
      return json({runs:runs.results||[]});
    }
    if(path[0]==="recommendations"&&method==="GET") {
      const result=await db.prepare("SELECT * FROM nodus_recommendations WHERE workspace_id=? ORDER BY priority_score DESC,updated_at DESC LIMIT 100").bind(workspaceId).all();
      return json({recommendations:result.results||[]});
    }
    if(path[0]==="recommendations"&&method==="PATCH") {
      const input=await body(request);if(!input.id||!["open","completed","dismissed"].includes(input.status))return json({error:"Invalid recommendation update."},422);
      const recommendation=await db.prepare("SELECT id,fingerprint,category FROM nodus_recommendations WHERE id=? AND workspace_id=?").bind(input.id,workspaceId).first();
      if(!recommendation)return json({error:"Recommendation not found in this workspace."},404);
      const result=await db.prepare("UPDATE nodus_recommendations SET status=?,updated_at=? WHERE id=? AND workspace_id=?").bind(input.status,now,input.id,workspaceId).run();
      const feedbackType=["completed","not_relevant","incorrect"].includes(input.feedback_type)?input.feedback_type:(input.status==="completed"?"completed":"not_relevant");
      await db.prepare("INSERT INTO nodus_recommendation_feedback(id,workspace_id,recommendation_id,fingerprint,category,feedback_type,note,created_at) VALUES(?,?,?,?,?,?,?,?)")
        .bind(id(),workspaceId,recommendation.id,recommendation.fingerprint,recommendation.category,feedbackType,String(input.note||"").slice(0,500),now).run();
      await enqueueWorkspaceAnalysis(context,workspaceId,now);
      return json({ok:(result.meta?.changes||0)>0,feedback_recorded:true,analysis_queued:true});
    }

    if(path[0]==="recommendations"&&path[2]==="convert"&&method==="POST") {
      const recommendationId=path[1];
      const recommendation=await db.prepare("SELECT * FROM nodus_recommendations WHERE id=? AND workspace_id=? AND status='open' AND verification_status='verified'").bind(recommendationId,workspaceId).first();
      if(!recommendation)return json({error:"An open, verified recommendation in this workspace is required."},404);
      const existing=await db.prepare("SELECT a.id,a.task_id,t.title,t.status,t.priority,t.due_at FROM nodus_recommendation_actions a JOIN nodus_tasks t ON t.id=a.task_id WHERE a.recommendation_id=? AND a.workspace_id=?").bind(recommendationId,workspaceId).first();
      if(existing)return json({ok:true,already_converted:true,action:existing},200);
      const taskId=id(),actionId=id(),score=Math.max(0,Math.min(100,Number(recommendation.priority_score)||0));
      const priority=score>=85?"urgent":score>=65?"high":"normal";
      const dueAt=new Date(Date.now()+48*60*60*1000).toISOString().slice(0,10);
      const evidence=String(recommendation.evidence_json||"[]").slice(0,12000);
      const description=[
        "Created from a NODUS verified recommendation.",
        "Reasoning: "+String(recommendation.rationale||"").slice(0,3000),
        "Recommended action: "+String(recommendation.next_action||"").slice(0,2000),
        "Evidence snapshot: "+evidence,
        "Source: "+String(recommendation.source_type||"")+" / "+String(recommendation.source_id||""),
        "Recommendation ID: "+recommendation.id
      ].join("\\n\\n").slice(0,12000);
      await db.batch([
        db.prepare("INSERT INTO nodus_tasks(id,workspace_id,title,description,status,priority,due_at,owner_name,created_at,updated_at) VALUES(?,?,?,?,'open',?,?, '',?,?)").bind(taskId,workspaceId,"NODUS action: "+String(recommendation.title||"Review recommendation").slice(0,130),description,priority,dueAt,now,now),
        db.prepare("INSERT INTO nodus_recommendation_actions(id,workspace_id,recommendation_id,task_id,action_type,status,created_at) VALUES(?,?,?,?,'create_task','created',?)").bind(actionId,workspaceId,recommendationId,taskId,now),
        db.prepare("INSERT INTO nodus_activity_log(id,workspace_id,actor_account_id,entity_type,entity_id,action,detail_json,created_at) VALUES(?,?,?,'task',?,'created_from_recommendation',?,?)").bind(id(),workspaceId,auth.user.account_id,taskId,JSON.stringify({recommendation_id:recommendationId,action_id:actionId,priority_score:score}),now)
      ]);
      await enqueueWorkspaceAnalysis(context,workspaceId,now);
      return json({ok:true,already_converted:false,action:{id:actionId,task_id:taskId,title:"NODUS action: "+recommendation.title,status:"open",priority,due_at:dueAt},message:"Recommendation converted into a tracked workspace task. No external message or third-party action was sent."},201);
    }

    const table=TABLES[path[0]];if(!table)return json({error:"Route not found."},404);
    if(method==="GET"&&path.length===1)return json({[path[0]]:await getRows(db,table,workspaceId)});
    if(method==="POST"&&path.length===1) {
      const input=await body(request),name=String(input.name||input.title||"").trim().slice(0,160);
      if(!name)return json({error:"A name or title is required."},422);
      if(input.client_id) {
        const client=await db.prepare("SELECT id FROM nodus_clients WHERE id=? AND workspace_id=?").bind(input.client_id,workspaceId).first();
        if(!client)return json({error:"Client is outside this workspace."},422);
      }
      if(input.project_id) {
        const project=await db.prepare("SELECT id FROM nodus_projects WHERE id=? AND workspace_id=?").bind(input.project_id,workspaceId).first();
        if(!project)return json({error:"Project is outside this workspace."},422);
      }
      if(input.opportunity_id) {
        const opportunity=await db.prepare("SELECT id FROM nodus_opportunities WHERE id=? AND workspace_id=?").bind(input.opportunity_id,workspaceId).first();
        if(!opportunity)return json({error:"Opportunity is outside this workspace."},422);
      }
      const recordId=id();let sql,values;
      if(path[0]==="clients"){sql="INSERT INTO nodus_clients(id,workspace_id,name,company,email,status,last_contacted_at,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)";values=[recordId,workspaceId,name,String(input.company||"").slice(0,160),String(input.email||"").slice(0,200),["active","prospect","inactive"].includes(input.status)?input.status:"active",String(input.last_contacted_at||""),String(input.notes||"").slice(0,4000),now,now];}
      if(path[0]==="projects"){sql="INSERT INTO nodus_projects(id,workspace_id,client_id,name,description,status,due_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)";values=[recordId,workspaceId,input.client_id||null,name,String(input.description||"").slice(0,4000),["planned","active","blocked","completed","cancelled"].includes(input.status)?input.status:"active",String(input.due_at||""),now,now];}
      if(path[0]==="tasks"){sql="INSERT INTO nodus_tasks(id,workspace_id,client_id,project_id,title,description,status,priority,due_at,owner_name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)";values=[recordId,workspaceId,input.client_id||null,input.project_id||null,name,String(input.description||"").slice(0,4000),["open","in_progress","blocked","completed","cancelled"].includes(input.status)?input.status:"open",["low","normal","high","urgent"].includes(input.priority)?input.priority:"normal",String(input.due_at||""),String(input.owner_name||"").slice(0,160),now,now];}
      if(path[0]==="opportunities"){const amount=input.value_amount===""||input.value_amount===undefined?null:Number(input.value_amount);if(amount!==null&&(!Number.isFinite(amount)||amount<0))return json({error:"Opportunity value must be a non-negative number."},422);sql="INSERT INTO nodus_opportunities(id,workspace_id,client_id,title,description,stage,value_amount,currency,next_step,last_activity_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)";values=[recordId,workspaceId,input.client_id||null,name,String(input.description||"").slice(0,4000),["new","qualified","proposal","negotiation","won","lost"].includes(input.stage)?input.stage:"new",amount,String(input.currency||"USD").toUpperCase(),String(input.next_step||"").slice(0,1000),String(input.last_activity_at||now),now,now];}
      if(path[0]==="interactions"){sql="INSERT INTO nodus_interactions(id,workspace_id,client_id,opportunity_id,title,channel,direction,occurred_at,summary,outcome,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)";values=[recordId,workspaceId,input.client_id||null,input.opportunity_id||null,name,["email","call","meeting","whatsapp","other"].includes(input.channel)?input.channel:"other",["inbound","outbound","internal"].includes(input.direction)?input.direction:"internal",String(input.occurred_at||now),String(input.summary||name).slice(0,4000),String(input.outcome||"").slice(0,2000),now,now];}
      if(path[0]==="documents"){sql="INSERT INTO nodus_documents(id,workspace_id,client_id,project_id,title,document_type,content_text,source_name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)";values=[recordId,workspaceId,input.client_id||null,input.project_id||null,name,String(input.document_type||"note").slice(0,60),String(input.content_text||"").slice(0,12000),String(input.source_name||"").slice(0,240),now,now];}
      await db.prepare(sql).bind(...values).run();
      await db.prepare("INSERT INTO nodus_activity_log(id,workspace_id,actor_account_id,entity_type,entity_id,action,detail_json,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id(),workspaceId,auth.user.account_id,path[0],recordId,"created",JSON.stringify({name}),now).run();
      await enqueueWorkspaceAnalysis(context,workspaceId,now);
      return json({record:{id:recordId,name},analysis_queued:true},201);
    }
    if(path.length===2&&method==="PATCH") {
      const input=await body(request),recordId=path[1],existing=await db.prepare("SELECT * FROM "+table+" WHERE id=? AND workspace_id=?").bind(recordId,workspaceId).first();
      if(!existing)return json({error:"Record not found."},404);
      let sql,values;
      if(path[0]==="clients"){sql="UPDATE nodus_clients SET name=?,company=?,email=?,status=?,last_contacted_at=?,notes=?,updated_at=? WHERE id=? AND workspace_id=?";values=[String(input.name??existing.name).trim(),String(input.company??existing.company),String(input.email??existing.email),["active","prospect","inactive"].includes(input.status)?input.status:existing.status,String(input.last_contacted_at??existing.last_contacted_at),String(input.notes??existing.notes),now,recordId,workspaceId];}
      if(path[0]==="projects"){sql="UPDATE nodus_projects SET name=?,description=?,status=?,due_at=?,updated_at=? WHERE id=? AND workspace_id=?";values=[String(input.name??existing.name).trim(),String(input.description??existing.description),["planned","active","blocked","completed","cancelled"].includes(input.status)?input.status:existing.status,String(input.due_at??existing.due_at),now,recordId,workspaceId];}
      if(path[0]==="tasks"){sql="UPDATE nodus_tasks SET status=?,priority=?,due_at=?,updated_at=? WHERE id=? AND workspace_id=?";values=[["open","in_progress","blocked","completed","cancelled"].includes(input.status)?input.status:existing.status,["low","normal","high","urgent"].includes(input.priority)?input.priority:existing.priority,String(input.due_at??existing.due_at),now,recordId,workspaceId];}
      if(path[0]==="opportunities"){sql="UPDATE nodus_opportunities SET stage=?,next_step=?,last_activity_at=?,updated_at=? WHERE id=? AND workspace_id=?";values=[["new","qualified","proposal","negotiation","won","lost"].includes(input.stage)?input.stage:existing.stage,String(input.next_step??existing.next_step),String(input.last_activity_at??existing.last_activity_at),now,recordId,workspaceId];}
      if(path[0]==="interactions"){sql="UPDATE nodus_interactions SET title=?,channel=?,direction=?,occurred_at=?,summary=?,outcome=?,updated_at=? WHERE id=? AND workspace_id=?";values=[String(input.title??existing.title).slice(0,160),["email","call","meeting","whatsapp","other"].includes(input.channel)?input.channel:existing.channel,["inbound","outbound","internal"].includes(input.direction)?input.direction:existing.direction,String(input.occurred_at??existing.occurred_at),String(input.summary??existing.summary).slice(0,4000),String(input.outcome??existing.outcome).slice(0,2000),now,recordId,workspaceId];}
      if(path[0]==="documents"){sql="UPDATE nodus_documents SET title=?,document_type=?,content_text=?,source_name=?,updated_at=? WHERE id=? AND workspace_id=?";values=[String(input.title??existing.title).slice(0,160),String(input.document_type??existing.document_type).slice(0,60),String(input.content_text??existing.content_text).slice(0,12000),String(input.source_name??existing.source_name).slice(0,240),now,recordId,workspaceId];}
      await db.prepare(sql).bind(...values).run();
      await db.prepare("INSERT INTO nodus_activity_log(id,workspace_id,actor_account_id,entity_type,entity_id,action,detail_json,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id(),workspaceId,auth.user.account_id,path[0],recordId,"updated",JSON.stringify(input),now).run();
      await enqueueWorkspaceAnalysis(context,workspaceId,now);
      return json({ok:true,analysis_queued:true});
    }
    if(path.length===2&&method==="DELETE") {
      const result=await db.prepare("DELETE FROM "+table+" WHERE id=? AND workspace_id=?").bind(path[1],workspaceId).run();
      if((result.meta?.changes||0)>0){await db.prepare("INSERT INTO nodus_activity_log(id,workspace_id,actor_account_id,entity_type,entity_id,action,detail_json,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id(),workspaceId,auth.user.account_id,path[0],path[1],"deleted","{}",now).run();await enqueueWorkspaceAnalysis(context,workspaceId,now);}
      return json({ok:(result.meta?.changes||0)>0,analysis_queued:(result.meta?.changes||0)>0});
    }
    return json({error:"Method not allowed."},405);
  } catch(error) {
    if(String(error?.message||"").includes("UNIQUE"))return json({error:"A record with that unique identifier already exists."},409);
    return failure(error);
  }
}
