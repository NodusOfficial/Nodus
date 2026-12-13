const $=s=>document.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels={"stalled-opportunity-agent":"Opportunity analysis","opportunity-next-step-agent":"Next-step integrity","client-engagement-agent":"Client engagement","project-risk-agent":"Project risk","task-deadline-agent":"Deadline analysis","task-ownership-agent":"Ownership integrity","pipeline-quality-agent":"Pipeline quality","portfolio-pattern-agent":"Portfolio patterns","business-knowledge-agent":"Business knowledge","evidence-verification":"Evidence verification","central-supervisory-intelligence":"NODUS supervision"};
function render(result){
 const executions=result.executions||[];
 $("#agent-count").textContent=result.agents_completed+"/"+result.agents_total;
 $("#finding-count").textContent=result.findings_verified;
 $("#candidate-count").textContent=result.candidates_generated;
 $("#agents").innerHTML=executions.map(x=>{
  const method=x.metrics?.reasoning_mode==="model-assisted"?"Specialist reasoning":x.metrics?.method==="model-supervised"?"Challenge + prioritisation":x.metrics?.method==="exact-source-field-match"?"Exact source validation":x.metrics?.method==="deterministic-fallback"?"Deterministic fallback":x.metrics?.method||"Deterministic analysis";
  return '<article class="agent-card"><div class="agent-status">'+(x.status==="completed"?"COMPLETED":"FAILED")+'</div><b>'+esc(labels[x.agent_id]||x.agent_id.replaceAll("-"," "))+'</b><small>'+esc(x.domain)+'</small><span>'+Number(x.findings_generated||0)+' findings · '+Number(x.duration_ms||0)+' ms · '+esc(method)+'</span></article>';
 }).join("");
}
function findings(result){
 $("#results").innerHTML=(result.findings||[]).map(x=>'<article class="rec"><div class="rec-top"><span>'+esc(x.category.replaceAll("_"," "))+'</span><b>'+Number(x.priority_score)+'/100 priority · VERIFIED</b></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.rationale)+'</p><div class="next"><b>Next action</b>'+esc(x.next_action)+'</div><details><summary>Inspect evidence</summary><pre>'+esc(JSON.stringify(x.evidence,null,2))+'</pre></details></article>').join("")||'<p class="empty">No findings in this sample.</p>';
}
async function run(){
 const button=$("#run");button.disabled=true;button.textContent="Orchestrating…";
 try{
  const response=await fetch("/api/demo/intelligence",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
  const payload=await response.json();if(!response.ok)throw Error(payload.error||"Demo request failed");
  const result=payload.orchestration;render(result);findings(result);
  const supervisor=result.executions?.find(x=>x.agent_id==="central-supervisory-intelligence");
  const method=supervisor?.metrics?.method||"deterministic-priority";
  $("#run-status").textContent="Completed · "+result.agents_completed+" network systems · "+result.findings_verified+" findings evidence-verified · supervision: "+method.replaceAll("-"," ");
 }catch(error){$("#run-status").textContent="Analysis unavailable: "+error.message;}
 finally{button.disabled=false;button.textContent="Run intelligence cycle ↗";}
}
$("#run").onclick=run;$("#run-status").textContent="Ready. Run the intelligence cycle to inspect each specialist system.";
