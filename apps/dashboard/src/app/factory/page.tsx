import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {FactoryAccessControls} from "./access-controls";
import {PaymentReview} from "./payment-review";

export const dynamic="force-dynamic";

export default async function FactorySupervision(){
  const session=await createClient();const {data:{user}}=await session.auth.getUser();
  const configured=process.env.NODUS_ADMIN_EMAIL?.trim().toLowerCase();
  if(!user||!configured||user.email?.toLowerCase()!==configured)return <main className="shell"><div className="eyebrow">NODUS · RESTRICTED</div><h1>Access denied</h1><p className="muted">This supervisory route is private.</p></main>;
  const db=createAdminClient();
  const [orgs,cycles,tasks,payments]=await Promise.all([
    db.from("organizations").select("id,name,industry,plan,access_status,created_at").order("created_at",{ascending:false}).limit(100),
    db.from("orchestration_cycles").select("id,organization_id,status,current_stage,trigger_type,executive_summary,error,created_at,completed_at").order("created_at",{ascending:false}).limit(50),
    db.from("agent_tasks").select("id,organization_id,cycle_id,agent_name,objective,status,attempt,error,created_at,completed_at").order("created_at",{ascending:false}).limit(150),
    db.from("manual_payment_requests").select("id,organization_id,requested_plan,amount,currency,payer_email,transaction_reference,customer_note,created_at,organizations(name)").eq("status","pending").order("created_at",{ascending:true}).limit(100)
  ]);
  const organizations=orgs.data??[],runs=cycles.data??[],microtasks=tasks.data??[],paymentRequests=payments.data??[];
  const failed=runs.filter((x:any)=>x.status==="failed").length,needsReview=runs.filter((x:any)=>x.status==="needs_review"||x.status==="partial").length;
  return <main className="shell">
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:20,borderBottom:"1px solid var(--line)",paddingBottom:18}}><div><div className="eyebrow">NODUS · FACTORY SUPERVISION</div><h1 style={{fontSize:34,margin:"8px 0"}}>System oversight</h1><p className="muted">Restricted operator console. Central Intelligence is accountable to this supervisory layer.</p></div><span className="eyebrow">PRIVATE · ADMIN</span></header>
    <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginTop:24}}>
      {[[ "BUSINESSES",organizations.length],[ "RECENT CYCLES",runs.length],[ "FAILED CYCLES",failed],[ "PARTIAL / REVIEW",needsReview],[ "MICRO-OPERATIONS",microtasks.length]].map(([k,v])=><div className="panel" key={k} style={{padding:18}}><div className="eyebrow">{k}</div><div style={{fontSize:28,marginTop:10}}>{v}</div></div>)}
    </section>
    <PaymentReview requests={paymentRequests as any}/>
    <section className="panel" style={{padding:22,marginTop:18}}><div className="eyebrow">BUSINESS TENANTS</div><h2 style={{fontSize:22}}>Customer workspaces</h2>{organizations.map((o:any)=><div key={o.id} style={{borderTop:"1px solid var(--line)",padding:"12px 0",display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><strong>{o.name}</strong><div className="muted" style={{fontSize:11}}>{o.industry} · {o.id}</div></div><FactoryAccessControls organizationId={o.id} plan={o.plan??"free"} status={o.access_status??"unknown"}/></div>)}</section>
    <section className="panel" style={{padding:22,marginTop:18}}><div className="eyebrow">CENTRAL INTELLIGENCE · SUPERVISORY AUDIT</div><h2 style={{fontSize:22}}>Recent execution cycles</h2>{runs.map((c:any)=><article key={c.id} style={{borderTop:"1px solid var(--line)",padding:"15px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{organizations.find((o:any)=>o.id===c.organization_id)?.name??c.organization_id}</strong><span className="eyebrow">{c.status} · {c.current_stage??"unknown"}</span></div><p className="muted" style={{fontSize:11}}>{c.trigger_type} · {new Date(c.created_at).toLocaleString()} · Cycle {c.id}</p>{c.executive_summary&&<p style={{fontSize:13,lineHeight:1.65}}>{c.executive_summary}</p>}{c.error&&<pre style={{whiteSpace:"pre-wrap",fontSize:11,color:"#d6a29a"}}>{JSON.stringify(c.error,null,2)}</pre>}
      <details><summary className="muted">Inspect assigned micro-operations</summary>{microtasks.filter((t:any)=>t.cycle_id===c.id).map((t:any)=><div key={t.id} style={{borderTop:"1px solid var(--line)",padding:"10px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:12}}><strong style={{textTransform:"capitalize"}}>{t.agent_name} specialist</strong><span className="eyebrow">{t.status} · attempt {t.attempt}</span></div><p className="muted" style={{fontSize:11}}>{t.objective}</p>{t.error&&<pre style={{whiteSpace:"pre-wrap",fontSize:11,color:"#d6a29a"}}>{JSON.stringify(t.error,null,2)}</pre>}</div>)}</details>
    </article>)}</section>
  </main>;
}
