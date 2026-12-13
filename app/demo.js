const $=s=>document.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels={"stalled-opportunity-agent":"Opportunity analysis","opportunity-next-step-agent":"Next-step integrity","client-engagement-agent":"Client engagement","project-risk-agent":"Project risk","task-deadline-agent":"Deadline analysis","task-ownership-agent":"Ownership integrity","pipeline-quality-agent":"Pipeline quality","portfolio-pattern-agent":"Portfolio patterns","business-knowledge-agent":"Business knowledge","evidence-verification":"Evidence verification","central-supervisory-intelligence":"NODUS supervision"};
function render(result){
 const executions=result.executions||[],specialists=executions.filter(x=>x.task);
 $("#agent-count").textContent=result.agents_completed+"/"+result.agents_total;
 $("#task-count").textContent=(result.tasks_completed||0)+"/"+(result.tasks_assigned||specialists.length);
 $("#finding-count").textContent=result.findings_verified;
 $("#candidate-count").textContent=result.candidates_generated;
 const gate=$("#delivery-status");
 gate.textContent=(result.delivery_status||"held").toUpperCase()+" · "+(result.tasks_held||0)+" HELD";
 gate.style.color=result.delivery_status==="approved"?"#c4c99d":"#d9a27f";
 $("#task-audit").innerHTML=specialists.map(x=>{
  const t=x.task||{},checks=t.checks||{},inputs=(t.input_types||[]).join(", ")||"No business records";
  const status=checks.publishable?"APPROVED":"HELD";
  return '<article class="task-receipt"><div class="rec-top"><b>'+esc(labels[x.agent_id]||x.agent_id)+'</b><span>'+status+'</span></div><p>'+esc(t.objective||"Assigned specialist analysis")+'</p><small>Input scope · '+esc(inputs)+'</small><small>Execution · '+esc(t.execution_status||x.status)+' · '+Number(t.findings_generated||0)+' outputs · '+esc(String(t.output_snapshot_hash||"").slice(0,16))+'…</small><div class="task-checks"><span>Task contract: '+(checks.task_contract?"PASS":"FAIL")+'</span><span>Evidence: '+esc(checks.independent_verification||"pending")+'</span><span>Central cross-check: '+esc(checks.cross_check||"pending")+'</span></div></article>';
 }).join("")||'<p class="empty">No specialist task receipts returned.</p>';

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
 $("#run-status").textContent="Assigning specialist tasks and preparing the evidence checks…";
 $("#agents").innerHTML="";$("#task-audit").innerHTML='<p class="empty">Specialists are executing their assigned micro-tasks.</p>';$("#results").innerHTML="";
 $("#agent-count").textContent="—";$("#task-count").textContent="—";$("#finding-count").textContent="—";$("#candidate-count").textContent="—";
 try{
  const response=await fetch("/api/demo/intelligence",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
  const payload=await response.json();if(!response.ok)throw Error(payload.error||"Demo request failed");
  const result=payload.orchestration;if(!result)throw Error("The analysis service returned no orchestration receipt.");render(result);findings(result);
  const supervisor=result.executions?.find(x=>x.agent_id==="central-supervisory-intelligence");
  const method=supervisor?.metrics?.method||"deterministic-priority";
  $("#run-status").textContent=(result.delivery_status==="approved"?"Approved for delivery":"Delivery held")+" · "+result.tasks_completed+"/"+result.tasks_assigned+" specialist tasks passed · "+result.findings_verified+" findings evidence-verified · supervision: "+method.replaceAll("-"," ");
 }catch(error){
  $("#run-status").textContent=error.name==="AbortError"?"The analysis took too long. Retry the cycle.":"Analysis unavailable: "+error.message;
  $("#task-audit").innerHTML='<p class="empty">No verified task receipt was returned. Nothing has been presented as approved.</p>';
  $("#results").innerHTML='<p class="empty">No findings were delivered.</p>';
 }
 finally{button.disabled=false;button.textContent="Run intelligence cycle ↗";}
}
$("#run").onclick=run;$("#run-status").textContent="Ready. Run the intelligence cycle to inspect each specialist system.";
