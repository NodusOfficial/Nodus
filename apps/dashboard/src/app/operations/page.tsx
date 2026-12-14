import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";

export default async function OperationsPage(){
  const db=await createClient();const {data:{user}}=await db.auth.getUser();
  if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
  const {data:membership}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
  if(!membership)return <main className="shell">Create a business workspace first.</main>;
  const [requests,feed]=await Promise.all([
    db.from("work_requests").select("id,objective,status,plan,result,error,created_at,started_at,completed_at").eq("organization_id",membership.organization_id).order("created_at",{ascending:false}).limit(30),
    db.from("operations_feed").select("published_at,recommendations(title,priority,status)").eq("organization_id",membership.organization_id).order("published_at",{ascending:false}).limit(30)
  ]);
  return <main className="shell"><WorkspaceNav active="operations"/>
    <div className="eyebrow" style={{marginTop:24}}>CENTRAL INTELLIGENCE · WORK IN PROGRESS</div>
    <h1 style={{fontSize:38,margin:"8px 0"}}>Operations</h1>
    <p className="muted" style={{maxWidth:760,lineHeight:1.7}}>This is the customer-facing record of what Central Intelligence understood, planned, coordinated and delivered. Internal specialist execution stays inside the factory.</p>
    <section className="panel" style={{padding:22,marginTop:24}}>
      <div className="eyebrow">DIRECT THE OPERATING SYSTEM</div><h2 style={{fontSize:22,margin:"8px 0"}}>Set a business objective.</h2>
      <p className="muted" style={{fontSize:12,lineHeight:1.7}}>NODUS will inspect the connected business graph, build a verified execution plan and return only findings supported by current records.</p>
      <form action="/api/analyze" method="post" style={{display:"grid",gap:10,marginTop:14}}>
       <textarea className="field" name="objective" rows={3} minLength={10} maxLength={1200} required placeholder="Example: Identify the client relationships and active opportunities that need attention this week. Explain the evidence and rank the next actions."/>
       <button className="button primary" style={{justifySelf:"start"}}>Run objective through Central Intelligence</button>
      </form>
    </section>
    <section className="panel" style={{padding:22,marginTop:24}}>
      <div className="eyebrow">OBJECTIVES AND WORK RECORDS</div>
      {(requests.data??[]).length?(requests.data??[]).map((w:any)=><article key={w.id} style={{borderTop:"1px solid var(--line)",padding:"18px 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong style={{fontSize:16}}>{w.objective}</strong><span className="eyebrow">{w.status.replace("_"," ")}</span></div>
        <p className="muted" style={{fontSize:11}}>{new Date(w.created_at).toLocaleString()} · Request {w.id.slice(0,8)}</p>
        {w.plan?.desiredOutcome&&<p style={{fontSize:13,lineHeight:1.65}}><strong>Intended outcome:</strong> {w.plan.desiredOutcome}</p>}
        {Array.isArray(w.plan?.successCriteria)&&w.plan.successCriteria.length>0&&<details><summary className="muted">How Central Intelligence will judge the result</summary><ul className="muted" style={{fontSize:12,lineHeight:1.7}}>{w.plan.successCriteria.map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></details>}
        {Array.isArray(w.plan?.assumptions)&&w.plan.assumptions.length>0&&<details><summary className="muted">Assumptions and limitations</summary><ul className="muted" style={{fontSize:12,lineHeight:1.7}}>{w.plan.assumptions.map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></details>}
        {w.result?.summary&&<p style={{fontSize:13,lineHeight:1.7}}>{w.result.summary}</p>}
        {w.error&&<p className="error-text">This objective needs review. Central Intelligence recorded an execution failure.</p>}
        <div style={{display:"flex",gap:14,flexWrap:"wrap",fontSize:11}}><span className="muted">Started: {w.started_at?new Date(w.started_at).toLocaleString():"—"}</span><span className="muted">Completed: {w.completed_at?new Date(w.completed_at).toLocaleString():"—"}</span></div>
      </article>):<p className="muted">No objectives have been assigned. Give Central Intelligence a business outcome from your workspace.</p>}
    </section>
    <section className="panel" style={{padding:22,marginTop:16}}>
      <div className="eyebrow">DELIVERED FINDINGS</div>
      {(feed.data??[]).length?(feed.data??[]).map((item:any,i:number)=>{const r=item.recommendations;return r?<div key={i} style={{borderTop:"1px solid var(--line)",padding:"13px 0",display:"flex",justifyContent:"space-between",gap:12}}><span>{r.title}</span><span className="eyebrow">{r.priority}</span></div>:null;}):<p className="muted">Verified deliverables will appear here.</p>}
    </section>
  </main>;
}
