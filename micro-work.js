(()=>{"use strict";
const $=s=>document.querySelector(s),form=$("[data-micro-form]"),input=$("[name=input]"),submit=$("[data-micro-submit]"),result=$("[data-micro-result]"),empty=$("[data-micro-empty]"),state=$("[data-run-state]"),count=$("[data-char-count]");
const mobile=$("[data-mobile-toggle]"),nav=$("[data-mobile-menu]");
if(mobile&&nav)mobile.addEventListener("click",()=>{const open=mobile.getAttribute("aria-expanded")!=="true";mobile.setAttribute("aria-expanded",String(open));nav.hidden=!open;mobile.textContent=open?"Close":"Menu";});
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=String(text);return node;};
const fmtDate=value=>value?new Date(value+"T00:00:00Z").toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}):"Not identified";
function render(payload){
 const analysis=payload.analysis||{},metrics=analysis.metrics||{},items=Array.isArray(analysis.commitments)?analysis.commitments:[];
 result.replaceChildren();
 result.append(el("div","micro-result-kicker","SOVRETH / NATIVE COMMITMENT INTELLIGENCE"));
 result.append(el("h2","micro-result-title",items.length+" candidate commitment"+(items.length===1?"":"s")+" identified"));
 result.append(el("p","micro-result-text","These are extracted candidates, not verified business facts. Review the source and correct missing information before adding records to a workspace."));
 const metricGrid=el("div","uno-metrics");
 [["Candidates",metrics.commitments||0],["Overdue",metrics.overdue||0],["Blocked",metrics.blocked||0],["Missing owners",metrics.missing_owners||0],["Missing deadlines",metrics.missing_deadlines||0]].forEach(([label,value])=>{const card=el("div","uno-metric");card.append(el("b","",value),el("span","",label));metricGrid.append(card);});
 result.append(metricGrid);
 if(!items.length)result.append(el("div","micro-ledger-empty","No explicit commitments were detected. This does not prove that no obligations exist."));
 const list=el("div","uno-candidate-list");
 items.forEach(item=>{
  const card=el("article","uno-candidate");
  const top=el("div","uno-candidate-top");
  top.append(el("span","uno-pill",String(item.kind||"obligation").replaceAll("_"," ").toUpperCase()));
  top.append(el("span","uno-pill risk",String(item.risk_level||"unknown").replaceAll("_"," ").toUpperCase()));
  top.append(el("span","uno-pill",String(item.priority||"review").toUpperCase()));
  card.append(top,el("h3","",item.title));
  const meta=el("div","uno-candidate-meta");
  [["Owner",item.owner||"Not identified"],["Deadline",fmtDate(item.deadline)],["Value",item.value_amount!==null&&item.value_amount!==undefined?(item.currency?Number(item.value_amount).toLocaleString()+" "+item.currency:"Amount stated; currency unclear"):"Not stated"],["Confidence",item.confidence||"unknown"],["Status",String(item.reported_status||item.status||"open").replaceAll("_"," ")]].forEach(([k,v])=>meta.append(el("span","",k+": "+v)));
  card.append(meta,el("p","uno-candidate-action",item.required_action||"Operator review required."));
  if(item.missing_fields?.length)card.append(el("p","uno-missing","Missing explicit fields: "+item.missing_fields.join(", ")));
  card.append(el("blockquote","uno-source",item.source?.snippet||"Source excerpt unavailable."));
  if(item.reported_status==="reported_complete")card.append(el("p","uno-disclaimer","The source reports completion. No independent verification was performed."));
  if(item.reported_status==="reported_cancelled")card.append(el("p","uno-disclaimer","The source reports cancellation. This is not treated as a verified outcome."));
  list.append(card);
 });
 if(items.length)result.append(el("h3","uno-section-title","Extracted commitments"),list);
 const trace=el("details","uno-trace");
 trace.append(el("summary","","Inspect method and limits"));
 const traceBody=el("div","uno-trace-body");
 traceBody.append(el("p","", "Engine: "+analysis.engine+" · Version: "+analysis.version+" · External model calls: "+(payload.execution?.external_model_calls??0)));
 (analysis.limitations||[]).forEach(line=>traceBody.append(el("p","",line)));
 trace.append(traceBody);result.append(trace);
 const meta=el("div","micro-execution-meta");
 meta.append(el("span","","ENGINE · "+(payload.execution?.engine||"native deterministic")),el("span","","TIME · "+(payload.execution?.duration_ms??0)+" MS"),el("span","","PERSISTENCE · NONE"),el("span","","EXTERNAL ACTIONS · NONE"));
 result.append(meta,el("p","micro-result-notice",payload.notice||"Review candidates before acting."));
}
if(input)input.addEventListener("input",()=>{if(count)count.textContent=input.value.length.toLocaleString()+" / 12,000";});
if(form)form.addEventListener("submit",async event=>{
 event.preventDefault();const material=input.value.trim();if(!material)return;
 submit.disabled=true;submit.textContent="Analysing…";state.textContent="RUNNING";empty.hidden=true;result.hidden=false;result.replaceChildren(el("p","micro-running","The native commitment engine is analysing the supplied signal. No candidate will be presented as a verified business fact."));
 try{
  const response=await fetch("/api/public/work",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task:"commitment_review",input:material,time_zone:Intl.DateTimeFormat().resolvedOptions().timeZone})});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Commitment analysis failed.");
  render(data);state.textContent="ANALYSIS COMPLETE";
 }catch(error){result.replaceChildren(el("div","micro-error","ANALYSIS NOT COMPLETED"),el("p","",error.message),el("p","micro-result-notice","No successful result is being claimed. Your input was not saved."));state.textContent="FAILED";}
 finally{submit.disabled=false;submit.textContent="Analyse commitments ↗";}
});
})();