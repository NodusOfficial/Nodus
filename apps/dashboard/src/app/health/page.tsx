import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";

const labels:Record<string,string>={client_churn:"Client churn",project_delay:"Project delay",opportunity_conversion:"Opportunity conversion",relationship_strength:"Relationship strength",task_completion:"Task completion"};
const pct=(value:number)=>Math.round(value*100)+"%";
export default async function HealthPage(){
 const db=await createClient();const{data:{user}}=await db.auth.getUser();
 if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:membership}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(!membership)return <main className="shell"><WorkspaceNav active="health"/><p className="muted">Create a business workspace first.</p></main>;
 const{data:snapshot}=await db.from("business_health_snapshots").select("*").eq("organization_id",membership.organization_id).order("created_at",{ascending:false}).limit(1).maybeSingle();
 const{data:estimates}=snapshot?await db.from("entity_probability_estimates").select("entity_type,entity_id,metric,prior_probability,updated_probability,evidence,evidence_strength,model_version,created_at").eq("organization_id",membership.organization_id).eq("cycle_id",snapshot.cycle_id).order("updated_probability",{ascending:false}).limit(150):{data:[]};
 const dimensions=snapshot?.dimensions??{};
 const grouped=Object.keys(labels).map(metric=>({metric,items:(estimates??[]).filter((x:any)=>x.metric===metric)}));
 return <main className="shell"><WorkspaceNav active="health"/>
  <div className="eyebrow" style={{marginTop:24}}>BUSINESS HEALTH · PROBABILITY MODEL</div>
  <section style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:20,flexWrap:"wrap"}}><div><h1 style={{fontSize:38,margin:"8px 0"}}>What the evidence suggests.</h1><p className="muted" style={{maxWidth:760,lineHeight:1.7}}>Entity-level estimates show the prior, observed signals and updated probability. These are directional Bayesian-style estimates, not empirically calibrated forecasts.</p></div><div className="panel" style={{padding:"16px 22px",minWidth:150}}><div className="eyebrow">BUSINESS HEALTH</div><div style={{fontSize:38,fontWeight:650}}>{snapshot?.overall_score??"—"}<span className="muted" style={{fontSize:13}}>/100</span></div><div className="muted" style={{fontSize:10}}>Latest verified cycle</div></div></section>
  {!snapshot?<section className="panel" style={{padding:24,marginTop:20}}><strong>No health model has run yet.</strong><p className="muted">Add real business records and run the first intelligence cycle. NODUS will not manufacture a health score from empty data.</p><Link className="button" href="/">Return to operational briefing</Link></section>:<>
   <section className="panel" style={{padding:22,marginTop:20}}><div className="eyebrow">HEALTH DIMENSIONS</div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:14,marginTop:16}}>{Object.entries(dimensions).map(([key,value]:[string,any])=><div key={key} style={{borderTop:"1px solid var(--line)",paddingTop:12}}><div className="eyebrow">{key}</div><strong style={{fontSize:28}}>{value.score===null?"—":value.score}</strong><div className="muted" style={{fontSize:10}}>{value.sampleSize} records · {value.basis}</div></div>)}</div></section>
   <div className="muted" style={{fontSize:11,margin:"14px 0"}}>Model {snapshot.model_version} · {snapshot.calibration_status==="heuristic_unvalidated"?"Heuristic priors and likelihood ratios; not empirically calibrated.":"Empirically calibrated."} · Snapshot {new Date(snapshot.created_at).toLocaleString()}</div>
   {grouped.map(group=><section key={group.metric} className="panel" style={{padding:22,marginTop:14}}><div className="eyebrow">{labels[group.metric]} · {group.items.length} ESTIMATES</div>
    {group.items.length?group.items.slice(0,30).map((item:any)=><article key={item.entity_type+item.entity_id+item.metric} style={{borderTop:"1px solid var(--line)",padding:"16px 0",marginTop:12}}>
     <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><strong>{item.entity_type[0].toUpperCase()+item.entity_type.slice(1)} · {item.entity_id.slice(0,8)}</strong><div className="muted" style={{fontSize:10}}>Evidence breadth {Math.round(Number(item.evidence_strength)*100)}%</div></div><div style={{textAlign:"right"}}><span className="muted" style={{fontSize:11}}>Prior {pct(Number(item.prior_probability))}</span><div style={{fontSize:24,fontWeight:650}}>{pct(Number(item.updated_probability))}</div><div className="eyebrow">UPDATED PROBABILITY</div></div></div>
     <div style={{display:"grid",gap:7,marginTop:12}}>{(Array.isArray(item.evidence)?item.evidence:[]).map((ev:any,i:number)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"start",fontSize:12}}><div><strong>{ev.signal?.replaceAll("_"," ")}</strong><div className="muted">{ev.description}</div></div><span className="eyebrow">LR {Number(ev.likelihoodRatio).toFixed(2)}</span></div>)}</div>
     {!item.evidence?.length&&<p className="muted" style={{fontSize:11}}>No adjustment signals. The estimate remains at its stated prior.</p>}
    </article>):<p className="muted" style={{fontSize:12}}>No eligible records for this estimate.</p>}
   </section>)}
   <p className="muted" style={{fontSize:11,lineHeight:1.7,marginTop:18}}>Likelihood ratios in v1 are explicit engineering assumptions. NODUS records future outcomes so these assumptions can later be tested, recalibrated and replaced with validated estimates. Evidence breadth is not model accuracy.</p>
  </>}
 </main>;
}
