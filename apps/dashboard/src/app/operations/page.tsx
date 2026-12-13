import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";

export default async function OperationsPage(){
  const db=await createClient();const {data:{user}}=await db.auth.getUser();
  if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
  const {data:membership}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
  if(!membership)return <main className="shell">Create a business workspace first.</main>;
  const [cycles,feed]=await Promise.all([
    db.from("orchestration_cycles").select("id,status,current_stage,trigger_type,executive_summary,error,created_at,completed_at").eq("organization_id",membership.organization_id).order("created_at",{ascending:false}).limit(30),
    db.from("operations_feed").select("published_at,recommendations(title,priority,status)").eq("organization_id",membership.organization_id).order("published_at",{ascending:false}).limit(30)
  ]);
  return <main className="shell"><WorkspaceNav active="operations"/>
    <div className="eyebrow" style={{marginTop:24}}>CENTRAL INTELLIGENCE · WORK IN PROGRESS</div>
    <h1 style={{fontSize:38,margin:"8px 0"}}>Operations</h1>
    <p className="muted" style={{maxWidth:760,lineHeight:1.7}}>This is the customer-facing record of work Central Intelligence has planned, coordinated and delivered. Specialist execution stays inside the factory; you receive one coherent operational view.</p>
    <section className="panel" style={{padding:22,marginTop:24}}>
      <div className="eyebrow">OBJECTIVE CYCLES</div>
      {(cycles.data??[]).length?(cycles.data??[]).map((c:any)=><article key={c.id} style={{borderTop:"1px solid var(--line)",padding:"18px 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong style={{textTransform:"capitalize"}}>{c.status.replace("_"," ")}</strong><span className="eyebrow">{c.current_stage??"queued"}</span></div>
        <p className="muted" style={{fontSize:11}}>{c.trigger_type} · {new Date(c.created_at).toLocaleString()}</p>
        {c.executive_summary&&<p style={{fontSize:13,lineHeight:1.7}}>{c.executive_summary}</p>}
        {c.error&&<p className="error-text">This run needs attention. Central Intelligence recorded an execution failure.</p>}
      </article>):<p className="muted">No work has been assigned yet. Give Central Intelligence a business objective from your workspace.</p>}
    </section>
    <section className="panel" style={{padding:22,marginTop:16}}>
      <div className="eyebrow">DELIVERED FINDINGS</div>
      {(feed.data??[]).length?(feed.data??[]).map((item:any,i:number)=>{const r=item.recommendations;return r?<div key={i} style={{borderTop:"1px solid var(--line)",padding:"13px 0",display:"flex",justifyContent:"space-between",gap:12}}><span>{r.title}</span><span className="eyebrow">{r.priority}</span></div>:null;}):<p className="muted">Verified deliverables will appear here.</p>}
    </section>
  </main>;
}
