import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
export const dynamic="force-dynamic";
const metrics=["client_churn","project_delay","opportunity_conversion","task_completion"];
const label=(value:string)=>value.replaceAll("_"," ");
const pct=(n:number)=>Math.round(n*100)+"%";
export default async function InsightsPage(){
 const db=await createClient();const{data:{user}}=await db.auth.getUser();if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:member}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();if(!member)return <main className="shell">Create a workspace first.</main>;
 const org=member.organization_id;
 const[estimates,outcomes,recommendations]=await Promise.all([
  db.from("entity_probability_estimates").select("id,metric,updated_probability,calibration_status,created_at").eq("organization_id",org).order("created_at",{ascending:false}).limit(2000),
  db.from("probability_outcomes").select("metric,predicted_probability,observed_outcome,brier_score,evaluation_method,observed_at").eq("organization_id",org).order("evaluated_at",{ascending:false}).limit(2000),
  db.from("recommendation_outcomes").select("outcome,created_at").eq("organization_id",org).order("created_at",{ascending:false}).limit(2000)
 ]);
 const ps=estimates.data??[],po=outcomes.data??[],ro=recommendations.data??[];
 const overallBrier=po.length?po.reduce((sum,x)=>sum+Number(x.brier_score),0)/po.length:null;
 const metricStats=metrics.map(metric=>{const rows=po.filter(x=>x.metric===metric);return{metric,count:rows.length,brier:rows.length?rows.reduce((sum,x)=>sum+Number(x.brier_score),0)/rows.length:null};});
 const outcomeCounts={accepted:ro.filter(x=>x.outcome==="accepted").length,completed:ro.filter(x=>x.outcome==="completed").length,rejected:ro.filter(x=>x.outcome==="rejected").length,ignored:ro.filter(x=>x.outcome==="ignored").length};
 const total=ro.length,actioned=outcomeCounts.accepted+outcomeCounts.completed;
 const completedRate=actioned?outcomeCounts.completed/actioned:null,positiveRate=total?actioned/total:null;
 return <main className="shell"><WorkspaceNav active="insights"/>
  <div className="eyebrow" style={{marginTop:24}}>LEARNING AND PERFORMANCE</div><h1 style={{fontSize:38,margin:"8px 0"}}>What the system gets right.</h1><p className="muted" style={{maxWidth:760,lineHeight:1.7}}>Observed outcomes are compared with prior probability estimates. Recommendation feedback changes future ranking. Forecasts remain labelled heuristic until enough observed outcomes exist for empirical calibration.</p>
  <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10,marginTop:22}}>
   <div className="panel" style={{padding:18}}><div className="eyebrow">FORECASTS STORED</div><strong style={{fontSize:30}}>{ps.length}</strong><p className="muted" style={{fontSize:10}}>Probability estimates</p></div>
   <div className="panel" style={{padding:18}}><div className="eyebrow">OUTCOMES OBSERVED</div><strong style={{fontSize:30}}>{po.length}</strong><p className="muted" style={{fontSize:10}}>Terminal or time-horizon results</p></div>
   <div className="panel" style={{padding:18}}><div className="eyebrow">MEAN BRIER SCORE</div><strong style={{fontSize:30}}>{overallBrier===null?"—":overallBrier.toFixed(3)}</strong><p className="muted" style={{fontSize:10}}>Lower is better · 0 is perfect</p></div>
   <div className="panel" style={{padding:18}}><div className="eyebrow">RECOMMENDATION SIGNALS</div><strong style={{fontSize:30}}>{total}</strong><p className="muted" style={{fontSize:10}}>Recorded user outcomes</p></div>
  </section>
  <section className="panel" style={{padding:22,marginTop:18}}><div className="eyebrow">PROBABILITY FORECAST PERFORMANCE</div><h2 style={{fontSize:21}}>Observed Brier scores</h2><p className="muted" style={{fontSize:11}}>Each score compares a stored forecast with a later observable business outcome. Relationship-strength estimates are excluded because they do not yet have a reliable binary ground truth.</p>{metricStats.map(x=><div key={x.metric} style={{borderTop:"1px solid var(--line)",padding:"13px 0",display:"grid",gridTemplateColumns:"minmax(150px,1fr) minmax(80px,auto) minmax(100px,auto)",gap:12,alignItems:"center"}}><strong style={{fontSize:12,textTransform:"capitalize"}}>{label(x.metric)}</strong><span className="muted" style={{fontSize:11}}>{x.count} evaluated</span><strong style={{fontSize:14}}>{x.brier===null?"Not evaluated":x.brier.toFixed(3)}</strong></div>)}{!po.length&&<p className="muted" style={{fontSize:12,marginTop:12}}>No forecast has reached an observable outcome window yet. The system records the forecast first, then scores it when the business outcome becomes known.</p>}</section>
  <section className="panel" style={{padding:22,marginTop:18}}><div className="eyebrow">RECOMMENDATION PERFORMANCE</div><h2 style={{fontSize:21}}>Feedback and follow-through</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:12,marginTop:14}}>{Object.entries(outcomeCounts).map(([name,count])=><div key={name}><div className="eyebrow">{name}</div><strong style={{fontSize:25}}>{count}</strong></div>)}</div><div style={{borderTop:"1px solid var(--line)",marginTop:16,paddingTop:14,display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}><div><div className="eyebrow">ACCEPTED OR COMPLETED</div><strong style={{fontSize:22}}>{positiveRate===null?"—":pct(positiveRate)}</strong><p className="muted" style={{fontSize:10}}>Share of recorded recommendation outcomes</p></div><div><div className="eyebrow">COMPLETION AFTER ACCEPTANCE</div><strong style={{fontSize:22}}>{completedRate===null?"—":pct(completedRate)}</strong><p className="muted" style={{fontSize:10}}>Completed divided by accepted plus completed</p></div></div><p className="muted" style={{fontSize:10,marginTop:14}}>Acceptance and completion are engagement signals, not proof that a recommendation caused revenue. They are used to adjust future prioritization, not presented as causal accuracy.</p></section>
 </main>;
}
