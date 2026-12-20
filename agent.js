(()=>{"use strict";
const $=s=>document.querySelector(s),run=$("#run"),objective=$("#objective"),state=$("#run-state"),errorBox=$("#run-error"),cards=[...document.querySelectorAll("[data-agent]")],coordinator=$("#coordinator-state"),supervisor=$("#supervisor"),supervisorState=$("#supervisor-state"),supervisorCopy=$("#supervisor-copy"),deliverables=$("#deliverables"),grid=$("#deliverable-grid"),summary=$("#run-summary");
const workerNames={receivables_reconciler:"Receivables reconciler",billing_integrity_specialist:"Billing integrity",contract_monitor:"Contract monitor",commitment_monitor:"Commitment monitor"};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=String(txt);return n};
function status(value,kind=""){state.textContent=value;state.className="run-state "+kind}
function renderOperations(items){
 grid.replaceChildren();
 for(const operation of items||[]){
  const card=el("article","deliverable");
  const head=el("div","deliverable-top",(workerNames[operation.assigned_worker]||operation.assigned_worker)+" / "+String(operation.category||"operation").replaceAll("_"," ").toUpperCase());
  head.append(el("span","",String(operation.status||"unknown").replaceAll("_"," ").toUpperCase()));
  card.append(head,el("h3","",operation.finding_title||operation.objective||"Operational task"));
  card.append(el("p","deliverable-content",operation.finding_summary||"No finding summary returned."));
  card.append(el("p","deliverable-content","OBJECTIVE · "+operation.objective));
  card.append(el("p","deliverable-content","PRIORITY · "+operation.severity+" ("+operation.priority_score+"/100)"));
  const steps=el("ol","operation-steps");
  for(const item of operation.work_steps||[])steps.append(el("li","",item));
  card.append(el("strong","","WORK STEPS"),steps);
  const criteria=el("ul","operation-criteria");
  for(const item of operation.acceptance_criteria||[])criteria.append(el("li","",item));
  card.append(el("strong","","ACCEPTANCE CRITERIA"),criteria);
  const refs=(operation.inputs||[]).map(item=>item.record_type+":"+item.record_id+" ["+item.resolution+"]");
  card.append(el("div","source-list","EVIDENCE · "+refs.join(" · ")));
  card.append(el("p","deliverable-content","AUTHORITY · "+operation.authority_boundary));
  grid.append(card);
 }
 deliverables.hidden=false;
}
function summaryView(data){
 summary.hidden=false;
 const box=el("div","summary-box");
 const values=[["OPERATION PLANS",data.operation_summary?.planned??0],["STRUCTURALLY VALID",data.operation_summary?.verified_plans??0],["HUMAN REVIEW",data.operation_summary?.awaiting_human_review??0],["MODEL CALLS",data.model_calls??0]];
 for(const [label,value] of values){const item=el("div","");item.append(el("small","",label),el("strong","",String(value)));box.append(item)}
 $("#run-details").replaceChildren(box);
}
run.addEventListener("click",async()=>{
 const value=objective.value.trim();errorBox.hidden=true;
 if(!value){errorBox.textContent="Enter an objective first.";errorBox.hidden=false;return}
 run.disabled=true;run.querySelector("span").textContent="Compiling operations…";status("INTELLIGENCE RUNNING","running");
 coordinator.textContent="ANALYSING";supervisorState.textContent="PENDING";
 supervisorCopy.textContent="Constructing operation contracts and checking source references, acceptance criteria and authority boundaries.";
 cards.forEach(card=>{card.className="agent-card running";card.querySelector(".agent-state").textContent="AVAILABLE";card.querySelector(".agent-state").className="agent-state running"});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch("/api/public/operational-intelligence-demo",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({objective:value}),signal:controller.signal});
  const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{throw new Error("Unreadable service response (HTTP "+response.status+").")}
  if(!response.ok)throw new Error(data.error||"Operational intelligence run failed.");
  const operations=data.operations||[],counts={};
  for(const operation of operations)counts[operation.assigned_worker]=(counts[operation.assigned_worker]||0)+1;
  for(const card of cards){
   const key=card.dataset.agent,count=counts[key]||0,workerState=card.querySelector(".agent-state");
   card.className="agent-card "+(count?"completed":"idle");
   workerState.textContent=count?count+" OPERATION(S)":"NOT REQUIRED";
   workerState.className="agent-state "+(count?"completed":"idle");
   card.querySelector("p").textContent=count?count+" bounded operation plan(s) assigned by capability matching.":"No operation in this run required this capability.";
  }
  coordinator.textContent="PLANS COMPILED";
  const valid=data.operation_summary?.verified_plans===operations.length;
  status(valid?"OPERATION PLANS READY":"PLAN REVIEW REQUIRED",valid?"success":"failed");
  supervisor.className="supervisor "+(valid?"passed":"failed");
  supervisorState.textContent=valid?"PLAN CHECKS PASSED":"PLAN CHECKS FAILED";
  supervisorCopy.textContent=operations.length+" operation plan(s); "+(data.operation_summary?.unsupported_findings||0)+" unsupported finding(s) withheld. All proposed work remains subject to human approval. No external action was executed.";
  renderOperations(operations);summaryView(data);
 }catch(error){
  coordinator.textContent="RUN FAILED";status("NO COMPLETION","failed");
  supervisor.className="supervisor failed";supervisorState.textContent="NOT VERIFIED";
  supervisorCopy.textContent="No verified operation plan was returned. No completion is claimed.";
  errorBox.textContent=error.name==="AbortError"?"Run exceeded 30 seconds. It was not marked complete.":error.message||"The run failed.";
  errorBox.hidden=false;
  cards.forEach(card=>{card.className="agent-card failed";card.querySelector(".agent-state").textContent="NOT CONFIRMED";card.querySelector(".agent-state").className="agent-state failed"});
 }finally{
  clearTimeout(timer);run.disabled=false;run.querySelector("span").textContent="Run operational intelligence";
 }
});
const menu=$(".mobile-menu");
menu?.addEventListener("click",()=>{let pop=$(".mobile-pop");if(pop){pop.remove();return}pop=el("div","mobile-pop");for(const [label,url] of [["Overview","/"],["Research","/research"],["Trust","/trust"],["Customer workspace","/customer-sales.html"]]){const a=el("a","",label);a.href=url;pop.append(a)}$(".topbar").append(pop)});
})();