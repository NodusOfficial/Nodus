(()=>{"use strict";
const cfg=window.NODUS_SUPABASE_CONFIG;
const $=s=>document.querySelector(s);
const state={sb:null,user:null,orgs:[],orgId:null,role:null,rows:[],findings:[],runs:[],timer:null,busy:false};
const types=["invoices","payments","contracts","commitments"];
const kindOf={invoices:"invoice",payments:"payment",contracts:"contract",commitments:"commitment"};
const say=m=>{$("#status").textContent=m;};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function parseCSV(source){
 const rows=[];let row=[],cell="",quoted=false;
 source=String(source).replace(/^\uFEFF/,"");
 for(let i=0;i<source.length;i++){const ch=source[i],next=source[i+1];
  if(ch==='"'&&quoted&&next==='"'){cell+='"';i++;}
  else if(ch==='"')quoted=!quoted;
  else if(ch===","&&!quoted){row.push(cell);cell="";}
  else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&next==="\n")i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}
  else cell+=ch;
 }
 if(quoted)throw new Error("CSV contains an unclosed quoted field.");
 row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
 if(!rows.length)return [];
 const headers=rows.shift().map(v=>v.trim().toLowerCase().replace(/[ -]+/g,"_"));
 if(new Set(headers).size!==headers.length)throw new Error("CSV contains duplicate headers.");
 if(!headers.includes("id"))throw new Error("Each CSV needs an id column.");
 return rows.map(values=>Object.fromEntries(headers.map((key,i)=>[key,(values[i]??"").trim()])));
}
function validateRows(kind,rows){
 const required={invoice:["id","amount","currency","issued_at","due_at"],payment:["id","amount","currency","received_at"],contract:["id","renewal_at"],commitment:["id","due_at","status"]}[kind];
 for(const [i,row] of rows.entries()){
  for(const field of required)if(!row[field])throw new Error(kind+" row "+(i+2)+" is missing "+field+".");
  if(kind==="invoice"||kind==="payment"){const amount=Number(row.amount);if(!Number.isFinite(amount)||amount<0||(kind==="payment"&&amount===0))throw new Error(kind+" row "+(i+2)+" has an invalid amount.");if(!/^[A-Z]{3}$/i.test(row.currency))throw new Error(kind+" row "+(i+2)+" has an invalid currency code.");}
  if(kind==="invoice"&&(!Number.isFinite(Date.parse(row.issued_at))||!Number.isFinite(Date.parse(row.due_at))))throw new Error("Invoice row "+(i+2)+" has an invalid date.");
  if(kind==="payment"&&!Number.isFinite(Date.parse(row.received_at)))throw new Error("Payment row "+(i+2)+" has an invalid received_at date.");
  if(kind==="contract"&&!Number.isFinite(Date.parse(row.renewal_at)))throw new Error("Contract row "+(i+2)+" has an invalid renewal_at date.");
  if(kind==="commitment"&&!Number.isFinite(Date.parse(row.due_at)))throw new Error("Commitment row "+(i+2)+" has an invalid due_at date.");
 }
 const ids=rows.map(r=>r.id);if(new Set(ids).size!==ids.length)throw new Error(kind+" CSV contains duplicate ids.");
 if(rows.length>20000)throw new Error(kind+" CSV exceeds 20,000 records.");
}
async function db(q){const {data,error}=await q;if(error)throw error;return data;}
function setReady(ready){const canEdit=ready&&["owner","admin","editor"].includes(state.role);$("#csv-files").disabled=!canEdit;$("#import").disabled=!canEdit;$("#scan").disabled=!ready;$("#refresh").disabled=!ready;$("#org-select").disabled=!ready;if(ready&&!canEdit)say("Read access is active. Ask a workspace administrator or editor to import records.");}
async function loadWorkspaces(){
 const memberships=await db(state.sb.from("organization_members").select("organization_id,role").eq("user_id",state.user.id).order("created_at",{ascending:true}));
 if(!memberships.length){$("#account-state").textContent="No workspace is attached to this account.";$("#auth-copy").textContent="Create a workspace to begin.";$("#workspace-setup").hidden=false;return;}
 const ids=[...new Set(memberships.map(m=>m.organization_id))];
 const orgs=await db(state.sb.from("organizations").select("id,name,industry").in("id",ids));
 state.orgs=orgs.map(org=>({...org,role:memberships.find(m=>m.organization_id===org.id)?.role||"member"}));
 const select=$("#org-select");select.replaceChildren(...state.orgs.map(org=>{const o=document.createElement("option");o.value=org.id;o.textContent=org.name+" · "+org.role;return o;}));
 state.orgId=state.orgs[0].id;state.role=state.orgs[0].role;select.value=state.orgId;
 $("#org-name").textContent=state.orgs[0].name;$("#account-state").textContent=state.user.email+" · "+state.role;
 $("#auth-copy").textContent="Authenticated. Data access is scoped to your workspace.";
 $("#workspace-setup").hidden=true;$("#auth-panel").hidden=true;$("#signout").hidden=false;$("#signout").onclick=async()=>{await state.sb.auth.signOut();location.reload();};setReady(true);await refresh();
}
async function refresh(){
 if(!state.orgId)return;
 try{
  const [findings,runs]=await Promise.all([
   db(state.sb.from("operational_findings").select("id,finding_key,category,severity,priority_score,title,summary,evidence,calculation,recommended_resolution,detection_state,workflow_status,first_seen_at,last_seen_at,occurrence_count,resolution_verified,assigned_worker,required_capability,operation_objective,work_steps,acceptance_criteria,authority_boundary").eq("organization_id",state.orgId).order("priority_score",{ascending:false}).limit(500)),
   db(state.sb.from("operational_monitor_runs").select("id,status,source_counts,finding_counts,started_at,completed_at,error").eq("organization_id",state.orgId).order("started_at",{ascending:false}).limit(12))
  ]);
  state.findings=findings||[];state.runs=runs||[];render();
 }catch(e){say("Could not refresh workspace records: "+e.message);}
}
function metric(label,value){const d=document.createElement("div"),s=document.createElement("strong"),t=document.createElement("span");s.textContent=String(value);t.textContent=label;d.append(s,t);return d;}
function render(){
 const active=state.findings.filter(f=>f.detection_state==="active");
 $("#metrics").replaceChildren(metric("ACTIVE FINDINGS",active.length),metric("CRITICAL",active.filter(f=>f.severity==="critical").length),metric("HIGH PRIORITY",active.filter(f=>f.severity==="high").length),metric("NO LONGER DETECTED",state.findings.filter(f=>f.detection_state==="no_longer_detected").length));
 $("#queue-state").textContent=active.length+" ACTIVE · "+state.findings.filter(f=>f.detection_state==="no_longer_detected").length+" NOT DETECTED";
 const root=$("#operations");root.replaceChildren();
 if(!active.length){const p=document.createElement("p");p.className="empty";p.textContent=state.runs.length?"No configured exceptions were detected in the latest stored run. This is not proof that no other business risks exist.":"No server scan has completed for this workspace.";root.append(p);}
 for(const f of active){
  const card=document.createElement("article");card.className="operation";
  const head=document.createElement("div");head.className="operation-head";
  const tag=document.createElement("span");tag.className="tag";tag.textContent=f.severity+" / "+f.category.replaceAll("_"," ");
  const status=document.createElement("small");status.textContent=f.workflow_status.replaceAll("_"," ").toUpperCase();head.append(tag,status);
  const title=document.createElement("h4");title.textContent=f.title;
  const summary=document.createElement("p");summary.textContent=f.summary;
  const worker=document.createElement("p");worker.textContent="ASSIGNED WORKER · "+(f.assigned_worker||"unassigned")+" · CAPABILITY · "+(f.required_capability||"not specified");
  const objective=document.createElement("p");objective.textContent="OBJECTIVE · "+(f.operation_objective||f.recommended_resolution);
  const steps=document.createElement("ol");steps.className="steps";
  for(const item of f.work_steps||[]){const li=document.createElement("li");li.textContent=item;steps.append(li);}
  const criteria=document.createElement("ul");criteria.className="steps";
  for(const item of f.acceptance_criteria||[]){const li=document.createElement("li");li.textContent="VERIFY · "+item;criteria.append(li);}
  const calc=document.createElement("p");calc.textContent="CALCULATION · "+JSON.stringify(f.calculation);
  const evidence=document.createElement("p");evidence.textContent="EVIDENCE · "+(f.evidence||[]).map(e=>e.record_type+":"+e.record_id).join(" · ");
  const boundary=document.createElement("p");boundary.textContent="AUTHORITY · "+(f.authority_boundary||"Human review required; no external action is authorised.");
  const action=document.createElement("p");action.textContent="RECOMMENDED NEXT STEP · "+f.recommended_resolution;
  const meta=document.createElement("small");meta.textContent="FIRST SEEN "+new Date(f.first_seen_at).toLocaleString()+" · LAST SEEN "+new Date(f.last_seen_at).toLocaleString()+" · DETECTED "+f.occurrence_count+" SCAN(S)";
  card.append(head,title,summary,worker,objective,steps,criteria,calc,evidence,action,boundary,meta);root.append(card);
 }
 const ev=$("#events");ev.replaceChildren();
 if(!state.runs.length){const p=document.createElement("p");p.className="empty";p.textContent="No monitoring history yet.";ev.append(p);}
 for(const run of state.runs){const card=document.createElement("article");card.className="event";const head=document.createElement("div");head.className="event-head";const tag=document.createElement("span");tag.className="tag";tag.textContent=run.status.toUpperCase()+" / "+run.id.slice(0,8);const time=document.createElement("small");time.textContent=new Date(run.started_at).toLocaleString();head.append(tag,time);const p=document.createElement("p");p.textContent="Sources "+JSON.stringify(run.source_counts)+" · Findings "+JSON.stringify(run.finding_counts);card.append(head,p);if(run.error){const err=document.createElement("p");err.textContent="Error: "+run.error;card.append(err);}ev.append(card);}
 if(state.runs[0]){$("#last-scan").textContent="Last server scan "+new Date(state.runs[0].started_at).toLocaleString();$("#schedule-state").textContent="SERVER SCHEDULE: EVERY 5 MINUTES · "+state.runs[0].status.toUpperCase();}
 $("#export").disabled=!state.runs.length;
}
async function runNow(){
 if(!state.orgId||state.busy)return;state.busy=true;$("#scan").disabled=true;say("Running the workspace-scoped operational analysis…");
 try{const result=await db(state.sb.rpc("run_operational_monitor_now",{p_organization_id:state.orgId}));say("Analysis completed. Findings are persisted in your workspace.");await refresh();}
 catch(e){say("Analysis failed: "+e.message);}
 finally{state.busy=false;$("#scan").disabled=false;}
}
async function importFiles(){
 if(!state.orgId||state.busy)return;const files=[...$("#csv-files").files];if(!files.length){say("Choose at least one CSV file.");return;}
 state.busy=true;$("#import").disabled=true;
 try{
  const parsed=[];
  for(const file of files){if(file.size>800000)throw new Error(file.name+" exceeds the 800 KB per-file limit.");const name=file.name.toLowerCase();const key=types.find(t=>name===t+".csv");if(!key)throw new Error("Unsupported filename: "+file.name+". Use invoices.csv, payments.csv, contracts.csv or commitments.csv.");const kind=kindOf[key];const rows=parseCSV(await file.text());if(!rows.length)throw new Error(file.name+" contains no records; empty imports are not accepted.");validateRows(kind,rows);parsed.push({key,kind,rows});}
  for(const item of parsed){const result=await db(state.sb.rpc("replace_operational_source_records",{p_organization_id:state.orgId,p_record_type:item.kind,p_rows:item.rows}));say("Imported "+result.records_replaced+" "+item.kind+" records.");}
  state.busy=false;
  await runNow();
 }catch(e){say("Import stopped: "+e.message);}
 finally{state.busy=false;$("#import").disabled=false;}
}
function exportReport(){
 const payload={workspace_id:state.orgId,generated_at:new Date().toISOString(),latest_run:state.runs[0]||null,findings:state.findings,history:state.runs,interpretation_limit:"This report contains deterministic checks over imported records only. A finding disappearing from a later scan is not proof of resolution. No external action was executed."};
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="vishn-operational-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function init(){
 if(!cfg||!window.supabase){say("Supabase client configuration is unavailable.");return;}
 state.sb=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
 $("#login-form").addEventListener("submit",async e=>{
  e.preventDefault();const email=$("#login-email").value.trim();say("Sending a secure sign-in link…");
  const {error}=await state.sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true,data:{}}});
  say(error?"Sign-in request failed: "+error.message:"Sign-in link sent. Open it in this browser to continue.");
 });
 const {data,error}=await state.sb.auth.getSession();if(error)throw error;
 if(!data.session){$("#auth-copy").textContent="Sign in to access persistent monitoring." ;$("#account-state").textContent="Not authenticated.";$("#auth-panel").hidden=false;say("Sign in to access your secure workspace.");return;}
 state.user=data.session.user;
 $("#workspace-form").addEventListener("submit",async e=>{
  e.preventDefault();const name=$("#business-name").value.trim(),industry=$("#business-industry").value;
  if(name.length<2){say("Enter a valid business name.");return;}
  say("Creating your workspace…");
  const slug=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)+"-"+Math.random().toString(36).slice(2,6);
  const {error}=await state.sb.rpc("create_organization",{p_name:name,p_slug:slug,p_industry:industry});
  if(error){say("Workspace creation failed: "+error.message);return;}
  $("#workspace-setup").hidden=true;await loadWorkspaces();say("Workspace created. Import your operational records.");
 });
 await loadWorkspaces();
 state.timer=setInterval(refresh,60000);
}
$("#org-select").addEventListener("change",async e=>{const org=state.orgs.find(o=>o.id===e.target.value);if(!org)return;state.orgId=org.id;state.role=org.role;$("#org-name").textContent=org.name;$("#account-state").textContent=state.user.email+" · "+org.role;await refresh();});
$("#import").addEventListener("click",importFiles);
$("#scan").addEventListener("click",runNow);
$("#refresh").addEventListener("click",refresh);
$("#export").addEventListener("click",exportReport);
window.addEventListener("beforeunload",()=>{if(state.timer)clearInterval(state.timer);});
init().catch(e=>say("Initialization failed: "+e.message));
})();