"use client";
import {useState} from "react";

type Result={
 illustrative:boolean;generatedAt:string;sampleSize:Record<string,number>;
 agents?:{name:string;status:string;summary:string}[];
 recommendations:{findingId:string;title:string;rationale:string;suggestedAction:string;priority:string;priorityScore:number;priorityBreakdown:{impact:number;urgency:number;confidence:number;evidenceStrength:number;expectedOutcome:number;learningAdjustment:number;total:number};confidence:number;verificationReason:string;alternativeExplanation:string;evidence:{sourceTable:string;sourceId:string;sourceField:string;observedValue:unknown}}[];
};
const stages=["Business records","Business memory","Opportunity and risk review","Priority ranking","Evidence verification","Operations feed"];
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
  <div className="demo-heading"><div><div className="eyebrow">THE NODUS SYSTEM / ISOLATED DEMONSTRATION</div><h2>See the business picture take shape.</h2><p className="muted">Run the actual analysis and verification packages against a fictional service business. No customer workspace is accessed or changed.</p></div><button className="cta" onClick={run} disabled={busy}>{busy?"Reviewing business records…":"Run the NODUS demonstration"}</button></div>
  <div className="demo-grid">
   <div className="demo-panel"><div className="panel-head"><span className="eyebrow">CENTRAL INTELLIGENCE</span><span className={busy?"status-running":result?"status-idle":"status-idle"}>{busy?"WORKING":result?"REVIEW COMPLETE":"READY"}</span></div><div className="pipeline">{stages.map((step,i)=><div className="pipeline-step" key={step}><span className="step-no">0{i+1}</span><span>{step}</span>{i!==5&&<span className="step-arrow">→</span>}</div>)}</div><div className="sample-counts">{Object.entries(result?.sampleSize??{clients:1,projects:1,tasks:1,opportunities:1}).map(([k,v])=><div key={k}><strong>{v}</strong><span>{k}</span></div>)}</div></div>
   <div className="demo-panel"><div className="panel-head"><span className="eyebrow">OPERATING STATUS</span><span className="muted">{result?"6 / 6 stages reviewed":"System standing by"}</span></div>{stages.map((stage,i)=><div className="agent-row" key={stage}><span className={result?"agent-dot done":"agent-dot"}></span><div><strong>{stage}</strong><p>{i===0?"Load the available business records.":i===1?"Organize source-linked business context.":i===2?"Inspect follow-ups, inactivity and operational exposure.":i===3?"Rank findings by business importance.":i===4?"Reload source records and challenge each candidate.":"Publish only findings that pass verification."}</p></div><span className="muted">{result?"REVIEWED":busy?"IN PROGRESS":"READY"}</span></div>)}</div>
  </div>
  {error&&<p className="error-text">{error}</p>}
  {result&&<div className="results-panel"><div className="panel-head"><div><div className="eyebrow">VERIFIED OPERATIONS FEED</div><h3>{result.recommendations.length} accepted recommendation(s)</h3></div><span className="muted">Fictional data · {new Date(result.generatedAt).toLocaleTimeString()}</span></div>{result.recommendations.length?result.recommendations.map(r=><article className="finding" key={r.findingId}><div className="finding-top"><span className="eyebrow">{r.priority} PRIORITY · {r.priorityScore}/100</span><span className="confidence">{Math.round(r.confidence*100)}% evidence confidence</span></div><h4>{r.title}</h4><p>{r.rationale}</p><div className="action-line"><span className="eyebrow">SUGGESTED ACTION</span><p>{r.suggestedAction}</p></div><details><summary>Inspect verification evidence</summary><p className="muted">{r.evidence.sourceTable}.{r.evidence.sourceField} = {JSON.stringify(r.evidence.observedValue)}</p><p className="muted">Source record: {r.evidence.sourceId}</p><p className="muted">Priority factors — impact {r.priorityBreakdown.impact}, urgency {r.priorityBreakdown.urgency}, confidence {r.priorityBreakdown.confidence}, evidence {r.priorityBreakdown.evidenceStrength}, expected outcome {r.priorityBreakdown.expectedOutcome}, learning {r.priorityBreakdown.learningAdjustment}.</p><p className="muted">Verification: {r.verificationReason}</p><p className="muted"><strong>Alternative explanation:</strong> {r.alternativeExplanation}</p></details></article>):<p className="muted">No recommendations passed verification. NODUS does not invent findings to fill the feed.</p>}<p className="disclaimer">This demonstration uses fictional records and the same analysis packages as the workspace. It is not a live connection to a prospect’s business systems.</p></div>}
 </section>;
}
