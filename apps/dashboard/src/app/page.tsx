import Link from "next/link";
import {redirect} from "next/navigation";
import {WorkspaceNav} from "@/components/workspace-nav";
import {HealthGauge} from "@/components/health-gauge";
import {RecommendationCard} from "@/components/recommendation-card";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export default async function Home(){
 let user:any=null,organization:any=null,feed:any[] = [],cycles:any[] = [],health:any=null,recentEvents:any[] = [],probabilities:any[] = [],feedback:any[] = [],outcomes:any[] = [],error="";
 try{
  const supabase=await createClient();const auth=await supabase.auth.getUser();user=auth.data.user;
  if(user){
   const membership=await supabase.from("organization_members").select("organization_id,role,organizations(id,name,industry,plan,access_tier,access_status,access_expires_at)").eq("user_id",user.id).limit(1).maybeSingle();
   organization=(membership.data as any)?.organizations??null;
   if(organization){
    const[f,c,h,ev,p,fb,po]=await Promise.all([
     supabase.from("operations_feed").select("published_at,recommendations(id,title,rationale,suggested_action,priority,priority_score,priority_breakdown,confidence,confidence_basis,verification_result,status,source_finding_type,published_at,recommendation_evidence(id,source_table,source_id,source_field,observed_value,explanation))").eq("organization_id",organization.id).order("published_at",{ascending:false}).limit(100),
     supabase.from("orchestration_cycles").select("id,status,current_stage,executive_summary,created_at,trigger_type").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(5),
     supabase.from("business_health_snapshots").select("id,cycle_id,overall_score,dimensions,probability_summary,model_version,calibration_status,created_at").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
     supabase.from("events").select("id,entity_type,event_type,created_at").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(8),
     supabase.from("entity_probability_estimates").select("entity_type,entity_id,metric,prior_probability,updated_probability,evidence,created_at").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(500),
     supabase.from("recommendation_feedback").select("feedback_status,created_at").eq("organization_id",organization.id).order("created_at",{ascending:false}).limit(200),
     supabase.from("probability_outcomes").select("brier_score,source_status,evaluated_at").eq("organization_id",organization.id).not("brier_score","is",null).order("evaluated_at",{ascending:false}).limit(200)
    ]);
    const results=[f,c,h,ev,p,fb,po];const failed=results.find(x=>x.error);if(failed)error=failed.error?.message??"Some intelligence data could not be loaded.";
    feed=(f.data??[]).map((x:any)=>x.recommendations).filter((r:any)=>r&&r.status==="published").sort((a:any,b:any)=>(b.priority_score??0)-(a.priority_score??0));
    cycles=c.data??[];health=h.data??null;recentEvents=ev.data??[];probabilities=p.data??[];feedback=fb.data??[];outcomes=po.data??[];
   }
  }
 }catch(e){error=e instanceof Error?e.message:"The workspace could not be loaded."}
 if(!user)redirect("/login");
 if(!organization)return <main className="shell"><WorkspaceNav active="overview"/><section className="panel briefing-empty-state"><div className="eyebrow">BUSINESS CONTEXT REQUIRED</div><h1>Give NODUS a business to understand.</h1><p className="muted">Complete the business assessment. NODUS will create the workspace, establish its first memory and begin observing the records you connect.</p><Link className="button primary" href="/signup?plan=free">Continue business assessment ↗</Link></section></main>;
 const latest=cycles[0];const now=Date.now();const termActive=!organization.access_expires_at||Date.parse(organization.access_expires_at)>now;const accessActive=organization.plan==="free"?organization.access_status==="free":organization.access_status==="active"&&termActive;
 const opportunities=feed.filter((r:any)=>String(r.source_finding_type??"").toLowerCase().includes("opportunity"));
 const risks=feed.filter((r:any)=>["overdue_task","neglected_client","stalled_project"].includes(String(r.source_finding_type)));
 const highPriority=feed.filter((r:any)=>["high","urgent"].includes(r.priority));
 const feedbackCounts={accepted:feedback.filter(x=>x.feedback_status==="accepted").length,ignored:feedback.filter(x=>x.feedback_status==="ignored").length,rejected:feedback.filter(x=>x.feedback_status==="rejected").length,completed:feedback.filter(x=>x.feedback_status==="completed").length};
 const validBrier=outcomes.map(x=>Number(x.brier_score)).filter(Number.isFinite);const avgBrier=validBrier.length?validBrier.reduce((a,b)=>a+b,0)/validBrier.length:null;
 const probabilityFor=(r:any)=>{const ids=new Set((r.recommendation_evidence??[]).map((e:any)=>e.source_id));return probabilities.find(p=>ids.has(p.entity_id));};
 const card=(r:any)=><RecommendationCard key={r.id} recommendation={r} probability={probabilityFor(r)}/>;
 return <main className="shell briefing-shell">
  <WorkspaceNav active="overview"/>
  <section className="briefing-heading"><div><div className="eyebrow">OPERATING CONTEXT · {organization.access_tier==="growth"?"GROWTH":organization.access_tier==="starter"?"STARTER":"FREE"}</div><h1>Operational briefing.</h1><p className="muted">{organization.name} <span>·</span> What matters, why it matters, and what should happen next.</p></div><div className={accessActive?"briefing-status active":"briefing-status"}><i/>{accessActive?"INTELLIGENCE ACTIVE":"ACCESS REQUIRES REVIEW"}</div></section>
  {error&&<p className="error-text">{error}</p>}
  <div className="briefing-layout">
   <div className="briefing-primary-column">
    <section className="briefing-health-panel panel"><div className="briefing-health-main"><div><div className="eyebrow">BUSINESS HEALTH</div><h2>Operating condition</h2><p className="muted">{health?"Evidence-based view across clients, delivery, opportunities and relationships.":"Waiting for enough verified business signals to calculate health."}</p><div className="briefing-health-caption">{health?.calibration_status==="calibrated"?"CALIBRATED MODEL":"HEURISTIC ESTIMATE · NOT EMPIRICALLY CALIBRATED"}</div></div><HealthGauge score={health?.overall_score??null}/></div>
     <div className="briefing-health-dimensions">{health?Object.entries(health.dimensions??{}).map(([key,value]:[string,any])=><div key={key}><span>{key.replaceAll("_"," ")}</span><strong>{value.score===null?"—":value.score}</strong><small>{value.sampleSize} records</small></div>):["client","project","opportunity","task","relationship"].map(key=><div key={key}><span>{key} health</span><strong>—</strong><small>Awaiting evidence</small></div>)}</div>
     {health&&<p className="briefing-health-note">Probability estimates use explicit heuristic priors and likelihood ratios. They are not yet empirically calibrated. <Link href="/health">Inspect probabilities and evidence ↗</Link></p>}
    </section>
    <section className="briefing-signal-strip"><div><span>PRIORITY NOW</span><strong>{highPriority.length}</strong><small>High-impact findings</small></div><div><span>OPPORTUNITIES</span><strong>{opportunities.length}</strong><small>Verified commercial signals</small></div><div><span>RISKS</span><strong>{risks.length}</strong><small>Operational exposure</small></div><div><span>ACTIONS</span><strong>{feed.length}</strong><small>Ready for review</small></div></section>
    <section className="briefing-triad">
     <div className="briefing-lane"><div className="briefing-lane-heading"><div className="eyebrow">01 / OPPORTUNITIES</div><span>{opportunities.length.toString().padStart(2,"0")}</span></div>{opportunities.length?opportunities.slice(0,3).map(card):<p className="muted briefing-lane-empty">No verified opportunity needs attention right now. NODUS will not invent one.</p>}</div>
     <div className="briefing-lane"><div className="briefing-lane-heading"><div className="eyebrow">02 / RISKS</div><span>{risks.length.toString().padStart(2,"0")}</span></div>{risks.length?risks.slice(0,3).map(card):<p className="muted briefing-lane-empty">No verified operational risk is currently above the publication threshold.</p>}</div>
     <div className="briefing-lane"><div className="briefing-lane-heading"><div className="eyebrow">03 / RECOMMENDED ACTIONS</div><span>{feed.length.toString().padStart(2,"0")}</span></div>{feed.length?feed.slice(0,4).map(card):<p className="muted briefing-lane-empty">No action is published. Add current business signals or assign an objective.</p>}</div>
    </section>
    <section className="briefing-bottom-actions"><Link className="button primary" href="/operations">Review operating priorities ↗</Link><Link className="button" href="/memory">Inspect business memory</Link><Link className="button" href="/business">Relationship intelligence</Link><Link className="button" href="/access">Access and renewal</Link></section>
   </div>
   <aside className="briefing-right-rail">
    <section className="briefing-rail-panel"><div className="briefing-lane-heading"><div className="eyebrow">RECENT CHANGES</div><span>{recentEvents.length.toString().padStart(2,"0")}</span></div>{recentEvents.length?recentEvents.slice(0,7).map((event:any)=><div className="briefing-event" key={event.id}><span>{new Date(event.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</span><strong>{String(event.event_type).replaceAll("_"," ")}</strong><small>{event.entity_type}</small></div>):<p className="muted">No business changes recorded yet.</p>}</section>
    <section className="briefing-rail-panel"><div className="eyebrow">INTELLIGENCE UPDATES</div>{cycles.length?cycles.slice(0,4).map((cycle:any)=><div className="briefing-cycle" key={cycle.id}><div><strong>{cycle.status==="completed"?"Cycle complete":cycle.status==="partial"?"Cycle partial":"Cycle running"}</strong><span>{new Date(cycle.created_at).toLocaleDateString()}</span></div><p>{cycle.executive_summary??cycle.current_stage}</p></div>):<p className="muted">The first intelligence cycle will appear here.</p>}<Link href="/operations">Inspect cycle history ↗</Link></section>
    <section className="briefing-rail-panel"><div className="eyebrow">SYSTEM LEARNING</div><div className="learning-total"><strong>{feedback.length}</strong><span>recorded outcomes</span></div><div className="learning-breakdown"><span>Accepted <b>{feedbackCounts.accepted}</b></span><span>Completed <b>{feedbackCounts.completed}</b></span><span>Ignored <b>{feedbackCounts.ignored}</b></span><span>Wrong <b>{feedbackCounts.rejected}</b></span></div><div className="learning-forecast"><span>FORECAST ERROR · BRIER</span><strong>{avgBrier===null?"—":avgBrier.toFixed(3)}</strong><small>{avgBrier===null?"Awaiting observed outcomes":"Lower is better · "+validBrier.length+" evaluated forecasts"}</small></div><Link href="/insights">Inspect learning and forecast performance ↗</Link></section>
   </aside>
  </div>
 </main>;
}
