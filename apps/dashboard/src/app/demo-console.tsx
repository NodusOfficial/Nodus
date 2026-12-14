"use client";
import {useState} from "react";

type Result={
 illustrative:boolean;generatedAt:string;sampleSize:Record<string,number>;
 agents:{name:string;status:string;summary:string}[];
 recommendations:{findingId:string;title:string;rationale:string;suggestedAction:string;priority:string;priorityScore:number;priorityBreakdown:{impact:number;urgency:number;confidence:number;evidenceStrength:number;expectedOutcome:number;learningAdjustment:number;total:number};confidence:number;verificationReason:string;alternativeExplanation:string;evidence:{sourceTable:string;sourceId:string;sourceField:string;observedValue:unknown}}[];
};
const names=["Memory","Opportunity","Risk","Recommendation","Verification"];
export function DemoConsole(){
 const [result,setResult]=useState<Result|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 async function run(){
  setBusy(true);setError("");setResult(null);
  try{const response=await fetch("/api/demo",{method:"POST"});const data=await response.json();if(!response.ok)throw new Error(data.error??"The demonstration could not run.");setResult(data as Result);}
  catch(e){setError(e instanceof Error?e.message:"The demonstration could not run.");}
  finally{setBusy(false);}
 }
 return <section id="live-demo" className="demo-shell">
  <div className="demo-heading"><div><div className="eyebrow">THE NODUS OPERATOR / LIVE SANDBOX</div><h2>Watch intelligence become action.</h2><p className="muted">Run the actual deterministic specialist engines against a small, isolated example business. No customer workspace is accessed or changed.</p></div><button className="cta" onClick={run} disabled={busy}>{busy?"Executing system…":"Run the NODUS system"}</button></div>
  <div className="demo-grid">
   <div className="demo-panel"><div className="panel-head"><span className="eyebrow">CENTRAL INTELLIGENCE</span><span className={busy?"status-running":"status-idle"}>{busy?"RUNNING":result?"CYCLE COMPLETE":"STANDBY"}</span></div><div className="pipeline">{["Business records","Business memory","Specialist analysis","Recommendation","Independent verification","Operations feed"].map((step,i)=><div className="pipeline-step" key={step}><span className="step-no">0{i+1}</span><span>{step}</span>{i!==5&&<span className="step-arrow">→</span>}</div>)}</div><div className="sample-counts">{Object.entries(result?.sampleSize??{clients:1,projects:1,tasks:1,opportunities:1}).map(([k,v])=><div key={k}><strong>{v}</strong><span>{k}</span></div>)}</div></div>
   <div className="demo-panel"><div className="panel-head"><span className="eyebrow">SPECIALIST OPERATORS</span><span className="muted">{result?"5 / 5 complete":"5 registered"}</span></div>{names.map(name=>{const agent=result?.agents.find(a=>a.name===name);return <div className="agent-row" key={name}><span className={agent?"agent-dot done":"agent-dot"}></span><div><strong>{name} Agent</strong><p>{agent?.summary??(name==="Memory"?"Builds tenant-scoped business context.":name==="Opportunity"?"Finds follow-up and expansion signals.":name==="Risk"?"Detects overdue and neglected work.":name==="Recommendation"?"Ranks evidence-backed next actions.":"Challenges findings before publication.")}</p></div><span className="muted">{agent?"DONE":"READY"}</span></div>})}</div>
  </div>
  {error&&<p className="error-text">{error}</p>}
  {result&&<div className="results-panel"><div className="panel-head"><div><div className="eyebrow">VERIFIED OPERATIONS FEED</div><h3>{result.recommendations.length} accepted recommendation(s)</h3></div><span className="muted">Illustrative data · {new Date(result.generatedAt).toLocaleTimeString()}</span></div>{result.recommendations.length?result.recommendations.map((r,i)=><article className="finding" key={r.findingId}><div className="finding-top"><span className="eyebrow">{r.priority} PRIORITY · {r.priorityScore}/100</span><span className="confidence">{Math.round(r.confidence*100)}% evidence confidence</span></div><h4>{r.title}</h4><p>{r.rationale}</p><div className="action-line"><span className="eyebrow">SUGGESTED ACTION</span><p>{r.suggestedAction}</p></div><details><summary>Inspect verification evidence</summary><p className="muted">{r.evidence.sourceTable}.{r.evidence.sourceField} = {JSON.stringify(r.evidence.observedValue)}</p><p className="muted">Source record: {r.evidence.sourceId}</p><p className="muted">Priority factors — impact {r.priorityBreakdown.impact}, urgency {r.priorityBreakdown.urgency}, confidence {r.priorityBreakdown.confidence}, evidence {r.priorityBreakdown.evidenceStrength}, expected outcome {r.priorityBreakdown.expectedOutcome}, learning {r.priorityBreakdown.learningAdjustment}.</p><p className="muted">Verification: {r.verificationReason}</p><p className="muted"><strong>Alternative explanation:</strong> {r.alternativeExplanation}</p></details></article>):<p className="muted">No recommendations passed verification for this sample. The system does not invent an output to fill the feed.</p>}<p className="disclaimer">This demonstration uses fictional sample records and executes the shared specialist packages. It is not a live connection to a prospect’s business systems.</p></div>}
 </section>;
}
