import Link from "next/link";
import {PublicHome} from "./public-home";
import {WorkspaceNav} from "@/components/workspace-nav";
import {IntelligenceChat} from "./intelligence-chat";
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
          supabase.from("operations_feed").select("published_at,recommendations(id,title,rationale,suggested_action,priority,priority_score,confidence,status,source_finding_type,published_at,recommendation_evidence(source_table,source_id,source_field,observed_value,explanation))").eq("organization_id",organization.id).order("published_at",{ascending:false}).limit(100),
          supabase.from("orchestration_cycles").select("id,status,current_stage,executive_summary,created_at,trigger_type").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(5)
        ]);
        feed=(f.data??[]).map((x:any)=>x.recommendations).filter((r:any)=>r&&r.status==="published").sort((a:any,b:any)=>(b.priority_score??0)-(a.priority_score??0)); cycles=c.data??[];
      }
    }
  }catch(e){error=e instanceof Error?e.message:"The workspace could not be loaded."}
  if(!user)return <PublicHome/>;
  const latest=cycles[0];
  const priorityCount=feed.filter((r:any)=>r.priority==="high"||r.priority==="urgent").length;
  const opportunityCount=feed.filter((r:any)=>String(r.source_finding_type??"").includes("opportunity")).length;
  const riskCount=feed.filter((r:any)=>["overdue_task","neglected_client","stalled_project"].includes(String(r.source_finding_type))).length;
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
        <div className="eyebrow">{organization.access_status==="active"?(String(organization.plan).toUpperCase()+" SUBSCRIPTION ACTIVE"):organization.access_status==="free"?"FREE WORKSPACE":"INTELLIGENCE ACCESS INACTIVE"}</div>
      </section>
      {error&&<p className="error-text">{error}</p>}
      <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginTop:24}}>
        {[[ "PRIORITIES",String(priorityCount),"High and urgent findings"],["OPPORTUNITIES",String(opportunityCount),"Verified commercial signals"],["RISKS",String(riskCount),"Verified operational exposure"],["RECOMMENDED ACTIONS",String(feed.length),"Published after verification"]].map(([k,v,d])=><div className="panel" key={k} style={{padding:18}}><div className="eyebrow">{k}</div><div style={{fontSize:30,marginTop:10}}>{v}</div><p className="muted" style={{fontSize:11,margin:"6px 0 0"}}>{d}</p></div>)}
      </section>
      <IntelligenceChat plan={organization.plan??"free"} accessStatus={organization.access_status??"free"}/>
      <section style={{display:"grid",gridTemplateColumns:"minmax(0,1.2fr) minmax(260px,.8fr)",gap:16,marginTop:16}}>
        <div className="panel" style={{padding:22}}>
          <div className="eyebrow">VERIFIED BUSINESS INTELLIGENCE</div><h2 style={{fontSize:23,margin:"8px 0 16px"}}>What deserves your attention</h2>
          {feed.length?feed.slice(0,8).map((r:any)=><article key={r.id} style={{borderTop:"1px solid var(--line)",padding:"16px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{r.title}</strong><span className="eyebrow">{r.priority} · {r.priority_score??0}/100</span></div><p className="muted" style={{fontSize:13,lineHeight:1.65}}>{r.rationale}</p><p style={{fontSize:13}}>{r.suggested_action}</p><details><summary className="muted">Inspect evidence</summary>{(r.recommendation_evidence??[]).map((e:any)=><p key={e.id} className="muted" style={{fontSize:11}}>{e.source_table}.{e.source_field}: {JSON.stringify(e.observed_value)} — {e.explanation}</p>)}</details></article>):<p className="muted" style={{fontSize:13,lineHeight:1.7}}>No verified findings yet. NODUS will not invent business activity to fill this space. Add or import business records, then assign an objective.</p>}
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
