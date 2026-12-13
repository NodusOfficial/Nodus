import {buildVerifiedRecommendations,summariseOperations} from "../../engine/intelligence.js";
import { persistRecommendations } from "../../engine/recommendation-store.js";
const enc=new TextEncoder(),DAY=86400000;
const json=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...h}});
const id=()=>crypto.randomUUID(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const digest=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const token=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const passwordHash=async(p,s)=>{const k=await crypto.subtle.importKey("raw",enc.encode(p),"PBKDF2",false,["deriveBits"]);return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(s),iterations:310000,hash:"SHA-256"},k,256));};
const cookie=(v,age=30*86400)=>"nodus_session="+v+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age="+age;
const readCookie=(r,n)=>((r.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(n+"="))||"").slice(n.length+1);
const body=async r=>{if(!(r.headers.get("content-type")||"").includes("application/json"))throw Error("Send application/json.");const t=await r.text();if(t.length>100000)throw Error("Request too large.");return JSON.parse(t||"{}");};
const validOrigin=r=>!r.headers.get("origin")||r.headers.get("origin")===new URL(r.url).origin;
const dbOf=e=>{const d=e.LEADS_DB||e.NODUS_DB;if(!d)throw Error("LEADS_DB binding is missing.");return d;};
async function rateAllowed(d,key,now){const start=new Date(Date.now()-15*60*1000).toISOString(),kh=await digest(key);await d.prepare("INSERT INTO nodus_rate_limits(key_hash,window_started_at,request_count) VALUES(?,?,1) ON CONFLICT(key_hash) DO UPDATE SET request_count=CASE WHEN window_started_at<? THEN 1 ELSE request_count+1 END,window_started_at=CASE WHEN window_started_at<? THEN ? ELSE window_started_at END").bind(kh,now,start,start,now).run();const row=await d.prepare("SELECT request_count FROM nodus_rate_limits WHERE key_hash=?").bind(kh).first();return Number(row?.request_count||0)<=10;}
async function auth(c){const d=dbOf(c.env),t=readCookie(c.request,"nodus_session");if(!t)return{error:json({error:"Sign in required."},401)};const u=await d.prepare("SELECT s.id session_id,u.id user_id,u.email,u.role,o.id organization_id,o.name organization_name FROM nodus_sessions s JOIN nodus_users u ON u.id=s.user_id JOIN nodus_organizations o ON o.id=u.organization_id WHERE s.token_hash=? AND s.expires_at>?").bind(await digest(t),new Date().toISOString()).first();return u?{db:d,user:u,org:u.organization_id}:{error:json({error:"Session expired. Sign in again."},401)};}
const fail=e=>json({error:e?.message||"Request failed."},400);
const all=async(d,table,org)=>{const r=await d.prepare("SELECT * FROM "+table+" WHERE organization_id=? ORDER BY updated_at DESC").bind(org).all();return r.results||[];};
export async function onRequest(c){
 const {request,env}=c,url=new URL(request.url),p=url.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),m=request.method;
 if(!validOrigin(request)&&m!=="GET")return json({error:"Invalid request origin."},403);
 try{
  const d=dbOf(env),now=new Date().toISOString();
  if(p[0]==="auth"&&["login","register","activate"].includes(p[1])&&m==="POST"){const rb=await body(request.clone()),email=String(rb.email||"").trim().toLowerCase(),ip=request.headers.get("CF-Connecting-IP")||"unknown";if(!await rateAllowed(d,ip+"|"+email,now))return json({error:"Too many attempts. Wait 15 minutes and try again."},429);}
  if(p[0]==="health"&&m==="GET")return json({ok:true,service:"nodus-operational-intelligence",database:!!(env.LEADS_DB||env.NODUS_DB)});
  if(p[0]==="admin"&&p[1]==="invitations"&&m==="POST"){
   const header=request.headers.get("authorization")||"",secret=env.NODUS_ADMIN_TOKEN||"";
   if(!secret||!header.startsWith("Bearer ")||await digest(header.slice(7))!==await digest(secret))return json({error:"Unauthorized."},401);
   const b=await body(request),email=String(b.email||"").trim().toLowerCase(),organization=String(b.organization||"").trim();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Enter a valid customer email."},422);
   if(!organization||organization.length>120)return json({error:"Enter an organization name."},422);
   const inviteToken=token(),inviteId=id(),expires=new Date(Date.now()+7*DAY).toISOString();
   await d.prepare("INSERT INTO nodus_invitations(id,email,organization_name,token_hash,expires_at,accepted_at,created_at) VALUES(?,?,?,?,?,'',?)").bind(inviteId,email,organization,await digest(inviteToken),expires,now).run();
   return json({invitation:{id:inviteId,email,organization,expires_at:expires,url:new URL("/app/?invite="+inviteToken,request.url).toString()}},201);
  }
  if(p[0]==="auth"&&p[1]==="activate"&&m==="POST"){
   const b=await body(request),email=String(b.email||"").trim().toLowerCase(),pw=String(b.password||""),inviteToken=String(b.invite_token||"");
   if(pw.length<12)return json({error:"Password must contain at least 12 characters."},422);
   const invitation=await d.prepare("SELECT * FROM nodus_invitations WHERE token_hash=? AND accepted_at='' AND expires_at>?").bind(await digest(inviteToken),now).first();
   if(!invitation)return json({error:"This invitation is invalid, expired or already used."},410);
   if(email!==String(invitation.email).toLowerCase())return json({error:"Use the email address this invitation was issued to."},403);
   const existing=await d.prepare("SELECT id FROM nodus_users WHERE email=?").bind(email).first();
   if(existing)return json({error:"An account already exists for this email. Sign in instead."},409);
   const oid=id(),uid=id(),sid=id(),sessionToken=token(),salt=token(),hash=await passwordHash(pw,salt);
   await d.batch([
    d.prepare("INSERT INTO nodus_organizations(id,name,created_at) VALUES(?,?,?)").bind(oid,invitation.organization_name,now),
    d.prepare("INSERT INTO nodus_users(id,organization_id,email,password_hash,password_salt,role,created_at) VALUES(?,?,?,?,?,'owner',?)").bind(uid,oid,email,hash,salt,now),
    d.prepare("INSERT INTO nodus_sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(sid,uid,await digest(sessionToken),new Date(Date.now()+30*DAY).toISOString(),now),
    d.prepare("UPDATE nodus_invitations SET accepted_at=? WHERE id=? AND accepted_at=''").bind(now,invitation.id)
   ]);
   return json({user:{id:uid,email,role:"owner"},organization:{id:oid,name:invitation.organization_name}},201,{"set-cookie":cookie(sessionToken)});
  }
  if(p[0]==="auth"&&p[1]==="register"&&m==="POST"){
   if(env.NODUS_ALLOW_SELF_SIGNUP!=="true")return json({error:"Self-service registration is disabled. Request a workspace invitation."},403);
   const b=await body(request),email=String(b.email||"").trim().toLowerCase(),pw=String(b.password||""),org=String(b.organization||"").trim();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Enter a valid email."},422);
   if(pw.length<12)return json({error:"Password must contain at least 12 characters."},422);
   if(!org||org.length>120)return json({error:"Enter an organization name."},422);
   const oid=id(),uid=id(),sid=id(),t=token(),salt=token(),hash=await passwordHash(pw,salt);
   await d.batch([d.prepare("INSERT INTO nodus_organizations(id,name,created_at) VALUES(?,?,?)").bind(oid,org,now),d.prepare("INSERT INTO nodus_users(id,organization_id,email,password_hash,password_salt,role,created_at) VALUES(?,?,?,?,?,'owner',?)").bind(uid,oid,email,hash,salt,now),d.prepare("INSERT INTO nodus_sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(sid,uid,await digest(t),new Date(Date.now()+30*DAY).toISOString(),now)]);
   return json({user:{id:uid,email,role:"owner"},organization:{id:oid,name:org}},201,{"set-cookie":cookie(t)});
  }
  if(p[0]==="auth"&&p[1]==="login"&&m==="POST"){
   const b=await body(request),email=String(b.email||"").trim().toLowerCase(),pw=String(b.password||""),u=await d.prepare("SELECT * FROM nodus_users WHERE email=?").bind(email).first();
   if(!u||await passwordHash(pw,u.password_salt)!==u.password_hash)return json({error:"Email or password is incorrect."},401);
   const t=token(),org=await d.prepare("SELECT id,name FROM nodus_organizations WHERE id=?").bind(u.organization_id).first();
   await d.prepare("INSERT INTO nodus_sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(id(),u.id,await digest(t),new Date(Date.now()+30*DAY).toISOString(),now).run();
   return json({user:{id:u.id,email:u.email,role:u.role},organization:org},200,{"set-cookie":cookie(t)});
  }
  if(p[0]==="auth"&&p[1]==="logout"&&m==="POST"){const t=readCookie(request,"nodus_session");if(t)await d.prepare("DELETE FROM nodus_sessions WHERE token_hash=?").bind(await digest(t)).run();return json({ok:true},200,{"set-cookie":cookie("",0)});}
  const a=await auth(c);if(a.error)return a.error;
  if(p[0]==="auth"&&p[1]==="session"&&m==="GET")return json({user:{id:a.user.user_id,email:a.user.email,role:a.user.role},organization:{id:a.org,name:a.user.organization_name}});
  const tables={clients:"nodus_clients",projects:"nodus_projects",tasks:"nodus_tasks",opportunities:"nodus_opportunities"};
  if(p[0]==="overview"&&m==="GET"){
   const [clients,projects,tasks,opportunities,recommendations,memory]=await Promise.all([...Object.entries(tables).map(([k,t])=>all(d,t,a.org)),d.prepare("SELECT * FROM nodus_recommendations WHERE organization_id=? AND status='open' ORDER BY priority_score DESC LIMIT 50").bind(a.org).all(),d.prepare("SELECT * FROM nodus_business_memory WHERE organization_id=?").bind(a.org).first()]);
   const records={clients,projects,tasks,opportunities,recommendations:recommendations.results||[]};return json({summary:summariseOperations(records),...records,memory:memory||{}});
  }
  if(p[0]==="intelligence"&&p[1]==="run"&&m==="POST"){
   const [clients,projects,tasks,opportunities]=await Promise.all(Object.entries(tables).map(([k,t])=>all(d,t,a.org)));
   const records={clients,projects,tasks,opportunities},findings=buildVerifiedRecommendations(records,now);
   const persistence=await persistRecommendations(d,a.org,findings,now);const saved=await d.prepare("SELECT * FROM nodus_recommendations WHERE organization_id=? AND status='open' ORDER BY priority_score DESC LIMIT 50").bind(a.org).all();
   return json({analysed_at:now,records_analysed:Object.values(records).reduce((n,x)=>n+x.length,0),recommendations_created_or_refreshed:persistence.refreshed,recommendations_closed_as_stale:persistence.staleClosed,recommendations:saved.results||[]});
  }
  if(p[0]==="memory"&&m==="GET"){const memory=await d.prepare("SELECT * FROM nodus_business_memory WHERE organization_id=?").bind(a.org).first();return json({memory:memory||{}});}
  if(p[0]==="memory"&&m==="PUT"){const b=await body(request),fields=["company_summary","industry","services","ideal_customer","delivery_process","operating_principles","success_metrics"],v=fields.map(k=>String(b[k]||"").trim().slice(0,3000));const current=await d.prepare("SELECT created_at FROM nodus_business_memory WHERE organization_id=?").bind(a.org).first();await d.prepare("INSERT INTO nodus_business_memory(organization_id,company_summary,industry,services,ideal_customer,delivery_process,operating_principles,success_metrics,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(organization_id) DO UPDATE SET company_summary=excluded.company_summary,industry=excluded.industry,services=excluded.services,ideal_customer=excluded.ideal_customer,delivery_process=excluded.delivery_process,operating_principles=excluded.operating_principles,success_metrics=excluded.success_metrics,updated_at=excluded.updated_at").bind(a.org,...v,current?.created_at||now,now).run();return json({ok:true,updated_at:now});}
  if(p[0]==="recommendations"&&m==="GET"){const r=await d.prepare("SELECT * FROM nodus_recommendations WHERE organization_id=? ORDER BY priority_score DESC,updated_at DESC LIMIT 100").bind(a.org).all();return json({recommendations:r.results||[]});}
  if(p[0]==="recommendations"&&m==="PATCH"){const b=await body(request);if(!b.id||!["open","completed","dismissed"].includes(b.status))return json({error:"Invalid recommendation update."},422);const r=await d.prepare("UPDATE nodus_recommendations SET status=?,updated_at=? WHERE id=? AND organization_id=?").bind(b.status,now,b.id,a.org).run();return json({ok:(r.meta?.changes||0)>0});}
  const table=tables[p[0]];if(!table)return json({error:"Route not found."},404);
  if(m==="GET"&&p.length===1)return json({[p[0]]:await all(d,table,a.org)});
  if(m==="POST"&&p.length===1){
   const b=await body(request),name=String(b.name||b.title||"").trim();if(!name)return json({error:"A name or title is required."},422);
   if(b.client_id){const c1=await d.prepare("SELECT id FROM nodus_clients WHERE id=? AND organization_id=?").bind(b.client_id,a.org).first();if(!c1)return json({error:"Client is outside this workspace."},422);}if(b.project_id){const p1=await d.prepare("SELECT id FROM nodus_projects WHERE id=? AND organization_id=?").bind(b.project_id,a.org).first();if(!p1)return json({error:"Project is outside this workspace."},422);}
   const rid=id(),base={id:rid,organization_id:a.org,created_at:now,updated_at:now};
   let sql,values;
   if(p[0]==="clients"){sql="INSERT INTO nodus_clients(id,organization_id,name,company,email,status,last_contacted_at,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)";values=[rid,a.org,name,String(b.company||""),String(b.email||""),["active","prospect","inactive"].includes(b.status)?b.status:"active",String(b.last_contacted_at||""),String(b.notes||""),now,now];}
   if(p[0]==="projects"){sql="INSERT INTO nodus_projects(id,organization_id,client_id,name,description,status,due_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)";values=[rid,a.org,b.client_id||null,name,String(b.description||""),["planned","active","blocked","completed","cancelled"].includes(b.status)?b.status:"active",String(b.due_at||""),now,now];}
   if(p[0]==="tasks"){sql="INSERT INTO nodus_tasks(id,organization_id,client_id,project_id,title,description,status,priority,due_at,owner_name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)";values=[rid,a.org,b.client_id||null,b.project_id||null,name,String(b.description||""),["open","in_progress","blocked","completed","cancelled"].includes(b.status)?b.status:"open",["low","normal","high","urgent"].includes(b.priority)?b.priority:"normal",String(b.due_at||""),String(b.owner_name||""),now,now];}
   if(p[0]==="opportunities"){sql="INSERT INTO nodus_opportunities(id,organization_id,client_id,title,description,stage,value_amount,currency,next_step,last_activity_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)";values=[rid,a.org,b.client_id||null,name,String(b.description||""),["new","qualified","proposal","negotiation","won","lost"].includes(b.stage)?b.stage:"new",Number.isFinite(Number(b.value_amount))?Number(b.value_amount):null,String(b.currency||"USD").toUpperCase(),String(b.next_step||""),String(b.last_activity_at||now),now,now];}
   await d.prepare(sql).bind(...values).run();return json({record:{id:rid,name}},201);
  }
  if(p.length===2&&m==="PATCH"){
   const b=await body(request),rid=p[1],row=await d.prepare("SELECT * FROM "+table+" WHERE id=? AND organization_id=?").bind(rid,a.org).first();if(!row)return json({error:"Record not found."},404);
   let sql,values;
   if(p[0]==="clients"){sql="UPDATE nodus_clients SET name=?,company=?,email=?,status=?,last_contacted_at=?,notes=?,updated_at=? WHERE id=? AND organization_id=?";values=[String(b.name??row.name),String(b.company??row.company),String(b.email??row.email),["active","prospect","inactive"].includes(b.status)?b.status:row.status,String(b.last_contacted_at??row.last_contacted_at),String(b.notes??row.notes),now,rid,a.org];}
   if(p[0]==="projects"){sql="UPDATE nodus_projects SET name=?,description=?,status=?,due_at=?,updated_at=? WHERE id=? AND organization_id=?";values=[String(b.name??row.name),String(b.description??row.description),["planned","active","blocked","completed","cancelled"].includes(b.status)?b.status:row.status,String(b.due_at??row.due_at),now,rid,a.org];}
   if(p[0]==="tasks"){sql="UPDATE nodus_tasks SET status=?,priority=?,due_at=?,updated_at=? WHERE id=? AND organization_id=?";values=[["open","in_progress","blocked","completed","cancelled"].includes(b.status)?b.status:row.status,["low","normal","high","urgent"].includes(b.priority)?b.priority:row.priority,String(b.due_at??row.due_at),now,rid,a.org];}
   if(p[0]==="opportunities"){sql="UPDATE nodus_opportunities SET stage=?,next_step=?,last_activity_at=?,updated_at=? WHERE id=? AND organization_id=?";values=[["new","qualified","proposal","negotiation","won","lost"].includes(b.stage)?b.stage:row.stage,String(b.next_step??row.next_step),String(b.last_activity_at??row.last_activity_at),now,rid,a.org];}
   await d.prepare(sql).bind(...values).run();return json({ok:true});
  }
  if(p.length===2&&m==="DELETE"){const r=await d.prepare("DELETE FROM "+table+" WHERE id=? AND organization_id=?").bind(p[1],a.org).run();return json({ok:(r.meta?.changes||0)>0});}
  return json({error:"Method not allowed."},405);
 }catch(e){if(String(e?.message||"").includes("UNIQUE"))return json({error:"An account with this email already exists."},409);return fail(e);}
}
