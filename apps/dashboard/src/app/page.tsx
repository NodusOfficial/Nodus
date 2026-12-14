import Link from "next/link";
import {redirect} from "next/navigation";
import {WorkspaceNav} from "@/components/workspace-nav";
import {createClient} from "@/lib/supabase/server";
import {RecommendationFeedback} from "@/components/recommendation-feedback";

export default async function Home(){
  let user:any=null, organization:any=null, feed:any[] = [], cycles:any[] = [], health:any=null, recentEvents:any[] = [], error="";
  try{
    const supabase=await createClient();
    const auth=await supabase.auth.getUser(); user=auth.data.user;
    if(user){
      const membership=await supabase.from("organization_members").select("organization_id,role,organizations(id,name,industry,plan,access_status)").eq("user_id",user.id).limit(1).maybeSingle();
      organization=(membership.data as any)?.organizations??null;
      if(organization){
        const [f,c,h,ev]=await Promise.all([
          supabase.from("operations_feed").select("published_at,recommendations(id,title,rationale,suggested_action,priority,priority_score,priority_breakdown,confidence,confidence_basis,verification_result,status,source_finding_type,published_at,recommendation_evidence(source_table,source_id,source_field,observed_value,explanation))").eq("organization_id",organization.id).order("published_at",{ascending:false}).limit(100),
          supabase.from("orchestration_cycles").select("id,status,current_stage,executive_summary,created_at,trigger_type").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(5),
          supabase.from("business_health_snapshots").select("id,cycle_id,overall_score,dimensions,probability_summary,model_version,calibration_status,created_at").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
          supabase.from("events").select("id,entity_type,event_type,created_at").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(6)
        ]);
        feed=(f.data??[]).map((x:any)=>x.recommendations).filter((r:any)=>r&&r.status==="published").sort((a:any,b:any)=>(b.priority_score??0)-(a.priority_score??0)); cycles=c.data??[]; health=h.data??null; recentEvents=ev.data??[];
      }
    }
  }catch(e){error=e instanceof Error?e.message:"The workspace could not be loaded."}
  if(!user)redirect("/login");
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
        <label className="eyebrow" htmlFor="business-name">BUSINESS NAME</label><input id="business-name" className="field" name="name" placeholder="Business name" maxLength={100} required/>
        <label className="eyebrow" htmlFor="business-industry">BUSINESS TYPE</label><select id="business-industry" className="field" name="industry"><option value="recruitment">Recruitment agency</option><option value="marketing_agency">Marketing agency</option><option value="web_agency">Web agency</option><option value="consulting">Consulting</option><option value="service_business">Other service business</option></select>
        <label className="eyebrow" htmlFor="business-services">SERVICES</label><textarea id="business-services" className="field" name="services" rows={2} placeholder="One service per line. Example: Executive search, paid media, web development."/>
        <label className="eyebrow" htmlFor="business-clients">CURRENT CLIENTS</label><textarea id="business-clients" className="field" name="initial_clients" rows={3} placeholder="One client or company per line."/>
        <label className="eyebrow" htmlFor="business-projects">CURRENT PROJECTS</label><textarea id="business-projects" className="field" name="initial_projects" rows={3} placeholder="One active engagement per line."/>
        <label className="eyebrow" htmlFor="business-challenges">CURRENT OPERATIONAL CHALLENGES</label><textarea id="business-challenges" className="field" name="current_challenges" rows={3} placeholder="Missed follow-ups, delayed delivery, neglected accounts…"/>
        <p className="muted" style={{fontSize:11}}>This information becomes your first Business Memory snapshot. NODUS uses only the records you provide.</p>
        <button className="button primary">Create business workspace</button>
      </form>
    </section>:<>
      <section style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:20,flexWrap:"wrap",marginTop:16}}>
        <div><div className="eyebrow">YOUR BUSINESS · CENTRAL INTELLIGENCE</div><h1 style={{fontSize:36,margin:"8px 0 4px"}}>Operational briefing</h1><p className="muted" style={{margin:0}}>{organization.name} · What matters now, what changed, and what should happen next.</p></div>
        <div className="eyebrow">{organization.access_status==="active"?(String(organization.plan)==="manual"?"PRIVATE ACCESS ACTIVE":String(organization.plan).toUpperCase()+" ACCESS ACTIVE"):organization.access_status==="free"?"FREE WORKSPACE":"INTELLIGENCE ACCESS INACTIVE"}</div>
      </section>
      {error&&<p className="error-text">{error}</p>}
      <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginTop:24}}>
        {[[ "PRIORITIES",String(priorityCount),"High and urgent findings"],["OPPORTUNITIES",String(opportunityCount),"Verified commercial signals"],["RISKS",String(riskCount),"Verified operational exposure"],["RECOMMENDED ACTIONS",String(feed.length),"Published after verification"]].map(([k,v,d])=><div className="panel" key={k} style={{padding:18}}><div className="eyebrow">{k}</div><div style={{fontSize:30,marginTop:10}}>{v}</div><p className="muted" style={{fontSize:11,margin:"6px 0 0"}}>{d}</p></div>)}
      </section>
      {health&&<section className="panel" style={{padding:22,marginTop:16}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><div><div className="eyebrow">BUSINESS HEALTH · MODEL ESTIMATE</div><h2 style={{fontSize:22,margin:"7px 0"}}>Operating condition</h2></div><div style={{fontSize:36,fontWeight:650}}>{health.overall_score===null?"—":health.overall_score}<span className="muted" style={{fontSize:13}}>/100</span></div></div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginTop:12}}>{Object.entries(health.dimensions??{}).map(([key,value]:[string,any])=><div key={key} style={{borderTop:"1px solid var(--line)",paddingTop:10}}><div className="eyebrow">{key.replaceAll("_"," ")}</div><strong style={{fontSize:22}}>{value.score===null?"—":value.score}</strong><div className="muted" style={{fontSize:10}}>{value.sampleSize} records</div></div>)}</div>
        <p className="muted" style={{fontSize:10,lineHeight:1.6,marginTop:14}}>Transparent Bayesian-style estimates using explicit heuristic priors and likelihood ratios. Not yet empirically calibrated. <Link href="/health" style={{color:"var(--gold)"}}>Inspect probabilities and evidence →</Link></p>
      </section>}
      <section style={{display:"grid",gridTemplateColumns:"minmax(0,1.2fr) minmax(260px,.8fr)",gap:16,marginTop:16}}>
        <div className="panel" style={{padding:22}}>
          <div className="eyebrow">VERIFIED BUSINESS INTELLIGENCE</div><h2 style={{fontSize:23,margin:"8px 0 16px"}}>What deserves your attention</h2>
          {feed.length?feed.slice(0,8).map((r:any)=><article key={r.id} style={{borderTop:"1px solid var(--line)",padding:"16px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><strong>{r.title}</strong><span className="eyebrow">{r.priority} · {r.priority_score??0}/100 · {Math.round(Number(r.confidence??0)*100)}% evidence confidence</span></div><p className="muted" style={{fontSize:13,lineHeight:1.65}}>{r.rationale}</p><p style={{fontSize:13}}>{r.suggested_action}</p><RecommendationFeedback id={r.id}/><details><summary className="muted">Inspect evidence</summary>{(r.recommendation_evidence??[]).map((e:any)=><p key={e.id} className="muted" style={{fontSize:11}}>{e.source_table}.{e.source_field}: {JSON.stringify(e.observed_value)} — {e.explanation}</p>)}</details><details style={{marginTop:8}}><summary className="muted">Priority factors</summary><p className="muted" style={{fontSize:11}}>Impact {r.priority_breakdown?.impact??"—"} · Urgency {r.priority_breakdown?.urgency??"—"} · Evidence confidence {r.priority_breakdown?.confidence??"—"} · Evidence strength {r.priority_breakdown?.evidenceStrength??"—"} · Expected outcome {r.priority_breakdown?.expectedOutcome??"—"} · Learning adjustment {r.priority_breakdown?.learningAdjustment??0}</p></details><details style={{marginTop:8}}><summary className="muted">Verification and alternative explanation</summary><p className="muted" style={{fontSize:11}}>{r.verification_result?.reason??"Verification record unavailable."}</p><p className="muted" style={{fontSize:11}}><strong>Alternative:</strong> {r.verification_result?.alternative_explanation??"No alternative explanation recorded."}</p></details></article>):<p className="muted" style={{fontSize:13,lineHeight:1.7}}>No verified findings yet. NODUS will not invent business activity to fill this space. Add or import business records, then assign an objective.</p>}
          <Link className="button" href="/deliverables">View all deliverables</Link>
        </div>
        <div className="panel" style={{padding:22}}>
          <div className="eyebrow">CENTRAL INTELLIGENCE · DELIVERY RECORD</div><h2 style={{fontSize:22,margin:"8px 0 16px"}}>Recent work</h2>
          {cycles.length?cycles.map((c:any)=><div key={c.id} style={{borderTop:"1px solid var(--line)",padding:"13px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:8}}><strong style={{textTransform:"capitalize"}}>{c.status.replace("_"," ")}</strong><span className="eyebrow">{c.trigger_type}</span></div><p className="muted" style={{fontSize:11,margin:"5px 0"}}>{c.current_stage} · {new Date(c.created_at).toLocaleString()}</p>{c.executive_summary&&<p style={{fontSize:12,lineHeight:1.6}}>{c.executive_summary}</p>}</div>):<p className="muted" style={{fontSize:13}}>Your first completed objective will appear here.</p>}
          <Link className="button" href="/operations">Inspect work history</Link>
        </div>
      </section>
      <section className="panel" style={{padding:20,marginTop:16}}><div className="eyebrow">RECENT CHANGES</div>{recentEvents.length?recentEvents.map((event:any)=><div key={event.id} style={{borderTop:"1px solid var(--line)",padding:"10px 0",display:"flex",justifyContent:"space-between",gap:12}}><span style={{fontSize:12}}>{String(event.event_type).replaceAll("_"," ")} · {event.entity_type}</span><span className="muted" style={{fontSize:10}}>{new Date(event.created_at).toLocaleString()}</span></div>):<p className="muted" style={{fontSize:12}}>No business changes have been recorded yet.</p>}</section>
      <section style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:18}}><Link className="button primary" href="/operations">Assign an objective</Link><Link className="button" href="/memory">Business memory</Link><Link className="button" href="/business">Manage records</Link><Link className="button" href="/operations">Work history</Link><Link className="button" href="/deliverables">Deliverables</Link><Link className="button" href="/billing">Usage and access</Link></section>
    </>}
  </main>;
}
