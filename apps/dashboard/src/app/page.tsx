import Link from "next/link";
import {PublicHome} from "./public-home";
import {WorkspaceNav} from "@/components/workspace-nav";
import {createClient} from "@/lib/supabase/server";

export default async function Home(){
  let user:any=null, organization:any=null, feed:any[] = [], cycles:any[] = [], error="";
  try{
    const supabase=await createClient();
    const auth=await supabase.auth.getUser(); user=auth.data.user;
    if(user){
      const membership=await supabase.from("organization_members").select("organization_id,role,organizations(id,name,industry,plan,access_status)").eq("user_id",user.id).limit(1).maybeSingle();
      organization=(membership.data as any)?.organizations??null;
      if(organization){
        const [f,c]=await Promise.all([
          supabase.from("operations_feed").select("published_at,recommendations(id,title,rationale,suggested_action,priority,confidence,status,recommendation_evidence(source_table,source_id,source_field,observed_value,explanation))").eq("organization_id",organization.id).order("published_at",{ascending:false}).limit(8),
          supabase.from("orchestration_cycles").select("id,status,current_stage,executive_summary,created_at,trigger_type").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(5)
        ]);
        feed=(f.data??[]).map((x:any)=>x.recommendations).filter((r:any)=>r&&r.status==="published"); cycles=c.data??[];
      }
    }
  }catch(e){error=e instanceof Error?e.message:"The workspace could not be loaded."}
  if(!user)return <PublicHome/>;
  const latest=cycles[0];
  const canAssign=organization?.access_status==="active"||(organization?.plan==="free"&&organization?.access_status==="free");
  return <main className="shell">
    <WorkspaceNav active="overview"/>
    {!organization?<section className="panel" style={{padding:30,marginTop:32,maxWidth:720}}>
      <div className="eyebrow">NODUS · FIRST SETUP</div><h1 style={{fontSize:34}}>Establish your business.</h1>
      <p className="muted">Central Intelligence needs a reliable business context before it can identify opportunities, risks or actions.</p>
      <form action="/api/organizations" method="post" style={{display:"grid",gap:12,marginTop:22}}>
        <input className="field" name="name" placeholder="Business name" required/>
        <select className="field" name="industry"><option value="recruitment">Recruitment agency</option><option value="marketing_agency">Marketing agency</option><option value="web_agency">Web agency</option><option value="consulting">Consulting</option><option value="service_business">Other service business</option></select>
        <button className="button primary">Create business workspace</button>
      </form>
    </section>:<>
      <section style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:20,flexWrap:"wrap",marginTop:16}}>
        <div><div className="eyebrow">YOUR BUSINESS · CENTRAL INTELLIGENCE</div><h1 style={{fontSize:36,margin:"8px 0 4px"}}>{organization.name}</h1><p className="muted" style={{margin:0}}>Your business, understood. Work, coordinated. Outcomes, verified.</p></div>
        <div className="eyebrow">{canAssign?(organization.plan==="free"?"FREE · ONE OBJECTIVE PER DAY":"ADVANCED INTELLIGENCE ACTIVE"):"INTELLIGENCE ACCESS INACTIVE"}</div>
      </section>
      {error&&<p className="error-text">{error}</p>}
      <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginTop:24}}>
        {[[ "LATEST CYCLE",latest?.status??"No cycle yet"],["CURRENT STAGE",latest?.current_stage??"Awaiting objective"],["VERIFIED FINDINGS",String(feed.length)],["OPERATING MODE","Supervised autonomy"]].map(([k,v])=><div className="panel" key={k} style={{padding:18}}><div className="eyebrow">{k}</div><div style={{fontSize:20,marginTop:12}}>{v}</div></div>)}
      </section>
      <section className="panel" style={{padding:26,marginTop:16,display:"grid",gridTemplateColumns:"minmax(0,1.4fr) minmax(240px,.6fr)",gap:24}}>
        <div>
          <div className="eyebrow">CENTRAL INTELLIGENCE · YOUR OPERATING PARTNER</div>
          <h2 style={{fontSize:29,lineHeight:1.12,margin:"10px 0"}}>What does your business need to achieve?</h2>
          <p className="muted" style={{lineHeight:1.7}}>Give Central Intelligence an outcome, a business problem or a decision that needs attention. It interprets the need, plans bounded work, coordinates the factory and returns verified findings. You do not manage the specialists.</p>
          {canAssign?<form action="/api/analyze" method="post" style={{display:"grid",gap:12,marginTop:18}}>
            <textarea className="field" name="objective" rows={4} maxLength={1200} required placeholder="Example: Find client relationships at risk, identify the most recoverable opportunities, and prepare a prioritised recovery plan. Include the evidence behind each recommendation." style={{resize:"vertical",lineHeight:1.6}}/>
            <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><span className="muted" style={{fontSize:11}}>{organization.plan==="free"?"Free access · one bounded objective per UTC day.":"Advanced access · subject to configured usage limits."}</span><button className="button primary">Assign objective to NODUS ↗</button></div>
          </form>:<div className="panel" style={{padding:16,marginTop:18}}><strong>Intelligence access is not active.</strong><p className="muted" style={{fontSize:13}}>You can prepare your business records while access is reviewed.</p><Link className="button" href="/billing">View access</Link></div>}
        </div>
        <aside style={{borderLeft:"1px solid var(--line)",paddingLeft:22}}>
          <div className="eyebrow">THE FACTORY</div><h3 style={{fontSize:20,margin:"10px 0"}}>One point of contact. A coordinated workforce.</h3>
          <p className="muted" style={{fontSize:13,lineHeight:1.7}}>Central Intelligence is the only customer-facing intelligence. Specialist systems work behind it on memory, opportunities, risks, recommendations and verification.</p>
          <div style={{display:"grid",gap:8,marginTop:18}}>
            {["Business context","Objective planning","Micro-operation orchestration","Independent verification","Safe delivery"].map((x,i)=><div key={x} style={{display:"flex",gap:10,alignItems:"center",fontSize:12}}><span className="eyebrow">0{i+1}</span>{x}</div>)}
          </div>
        </aside>
      </section>
      <section style={{display:"grid",gridTemplateColumns:"minmax(0,1.2fr) minmax(260px,.8fr)",gap:16,marginTop:16}}>
        <div className="panel" style={{padding:22}}>
          <div className="eyebrow">VERIFIED BUSINESS INTELLIGENCE</div><h2 style={{fontSize:23,margin:"8px 0 16px"}}>What deserves your attention</h2>
          {feed.length?feed.map((r:any)=><article key={r.id} style={{borderTop:"1px solid var(--line)",padding:"16px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{r.title}</strong><span className="eyebrow">{r.priority}</span></div><p className="muted" style={{fontSize:13,lineHeight:1.65}}>{r.rationale}</p><p style={{fontSize:13}}>{r.suggested_action}</p><details><summary className="muted">Inspect evidence</summary>{(r.recommendation_evidence??[]).map((e:any)=><p key={e.id} className="muted" style={{fontSize:11}}>{e.source_table}.{e.source_field}: {JSON.stringify(e.observed_value)} — {e.explanation}</p>)}</details></article>):<p className="muted" style={{fontSize:13,lineHeight:1.7}}>No verified findings yet. NODUS will not invent business activity to fill this space. Add or import business records, then assign an objective.</p>}
          <Link className="button" href="/deliverables">View all deliverables</Link>
        </div>
        <div className="panel" style={{padding:22}}>
          <div className="eyebrow">CENTRAL INTELLIGENCE · DELIVERY RECORD</div><h2 style={{fontSize:22,margin:"8px 0 16px"}}>Recent work</h2>
          {cycles.length?cycles.map((c:any)=><div key={c.id} style={{borderTop:"1px solid var(--line)",padding:"13px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:8}}><strong style={{textTransform:"capitalize"}}>{c.status.replace("_"," ")}</strong><span className="eyebrow">{c.trigger_type}</span></div><p className="muted" style={{fontSize:11,margin:"5px 0"}}>{c.current_stage} · {new Date(c.created_at).toLocaleString()}</p>{c.executive_summary&&<p style={{fontSize:12,lineHeight:1.6}}>{c.executive_summary}</p>}</div>):<p className="muted" style={{fontSize:13}}>Your first completed objective will appear here.</p>}
          <Link className="button" href="/operations">Inspect work history</Link>
        </div>
      </section>
      <section style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:18}}><Link className="button" href="/business">Business memory</Link><Link className="button" href="/operations">Work history</Link><Link className="button" href="/deliverables">Deliverables</Link><Link className="button" href="/billing">Usage and access</Link></section>
    </>}
  </main>;
}
