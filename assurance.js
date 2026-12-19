import { runIndependentOrchestration } from "/engine/independent-orchestrator.js";
import { parseCsvRecords } from "/engine/csv.js";

const kinds=["leads","invoices","payments","contracts","commitments"];
const selected=Object.fromEntries(kinds.map(kind=>[kind,[]]));
let lastReport=null;
const byId=id=>document.getElementById(id);
const setStatus=message=>{byId("input-status").textContent=message;};
const defaultObjective="Review the supplied business records. Identify operational exceptions and prepare the highest-priority internal work for human review.";

for(const kind of kinds){
 byId(kind).addEventListener("change",async event=>{
  const file=event.target.files?.[0];
  selected[kind]=[];
  if(!file){byId(kind+"-name").textContent="No file selected";return;}
  try{
   selected[kind]=parseCsvRecords(await file.text());
   byId(kind+"-name").textContent=file.name+" · "+selected[kind].length+" records";
   setStatus("Files are loaded locally. Import any remaining records, then run coordinated analysis.");
  }catch(error){
   byId(kind+"-name").textContent="Could not read file";
   setStatus(kind+": "+error.message);
  }
 });
}

byId("sample").addEventListener("click",()=>{
 const ago=days=>new Date(Date.now()+days*86400000).toISOString();
 selected.leads=[
  {id:"sample-lead-001",company:"Northstar Retail",stage:"proposal",deal_value:"18000",currency:"USD",next_follow_up_at:ago(-4),last_contacted_at:ago(-12),next_action:"Confirm revised quantity"},
  {id:"sample-lead-002",company:"Meridian Stores",stage:"qualified",deal_value:"9000",currency:"USD",next_follow_up_at:"",last_contacted_at:"",next_action:""}
 ];
 selected.invoices=[
  {id:"sample-invoice-001",number:"INV-1042",customer_id:"sample-customer-01",amount:"12500",currency:"USD",issued_at:ago(-45),due_at:ago(-20),status:"sent"},
  {id:"sample-invoice-002",number:"INV-1042",customer_id:"sample-customer-01",amount:"10000",currency:"USD",issued_at:ago(-30),due_at:ago(5),status:"sent"}
 ];
 selected.payments=[
  {id:"sample-payment-001",invoice_id:"sample-invoice-001",amount:"2500",currency:"USD",received_at:ago(-12)},
  {id:"sample-payment-002",invoice_id:"missing-invoice",amount:"750",currency:"USD",received_at:ago(-2)},
  {id:"sample-payment-003",invoice_id:"sample-invoice-002",amount:"11000",currency:"USD",received_at:ago(-3)}
 ];
 selected.contracts=[{id:"sample-contract-001",renewal_at:ago(18),notice_deadline_at:ago(-6),annual_value:"48000",currency:"USD",status:"active"}];
 selected.commitments=[{id:"sample-commitment-001",title:"Deliver the agreed operating review",due_at:ago(-4),status:"in_progress",value_amount:"3000",currency:"INR",evidence_ref:"sample-evidence-001"}];
 for(const kind of kinds){byId(kind+"-name").textContent="Synthetic sample · "+selected[kind].length+" records";byId(kind).value="";}
 byId("objective").value=defaultObjective;
 setStatus("Synthetic sample loaded locally. No customer information is used. Select Run coordinated analysis.");
});

byId("analyse").addEventListener("click",async()=>{
 const inputs=Object.fromEntries(kinds.map(kind=>[kind,selected[kind]]));
 const objective=byId("objective").value.trim()||defaultObjective;
 const button=byId("analyse");
 button.disabled=true;button.textContent="Coordinating specialists…";
 try{
  const report=await runIndependentOrchestration({workspaceId:"local-browser-session",objective,...inputs,now:new Date()});
  lastReport=report;render(report);byId("results").hidden=false;
  setStatus("Coordinated analysis completed locally. No file contents were transmitted and no external model was called.");
 }catch(error){setStatus("Analysis could not run: "+error.message);}
 finally{button.disabled=false;button.textContent="Run coordinated analysis ↗";}
});

byId("clear").addEventListener("click",()=>{
 for(const kind of kinds){selected[kind]=[];byId(kind).value="";byId(kind+"-name").textContent="No file selected";}
 lastReport=null;byId("results").hidden=true;byId("agent-activity").hidden=true;byId("work-products").hidden=true;
 byId("agent-list").replaceChildren();byId("work-product-list").replaceChildren();byId("finding-list").replaceChildren();byId("diagnostics").replaceChildren();
 setStatus("Files cleared from this page.");
});

byId("export").addEventListener("click",()=>{
 if(!lastReport)return;
 const blob=new Blob([JSON.stringify(lastReport,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="vishn-operations-run.json";a.click();URL.revokeObjectURL(url);
});

function node(tag,className,text){
 const element=document.createElement(tag);
 if(className)element.className=className;
 if(text!==undefined)element.textContent=String(text);
 return element;
}

function render(report){
 const counts=kinds.map(kind=>selected[kind].length);
 byId("result-meta").textContent=counts.map((count,index)=>count+" "+kinds[index]).join(" · ")+" · "+report.completed_agents+" specialists completed · "+report.duration_ms+" ms";
 const metrics=[
  ["Findings",report.findings.length],
  ["Specialists completed",report.completed_agents+"/"+report.workstream_count],
  ["Work products",report.assets.length],
  ["Rejected findings",report.supervisor.rejected.length],
  ["External model calls",report.model_calls]
 ];
 byId("metrics").innerHTML=metrics.map(([label,value])=>'<div class="metric"><strong>'+value+'</strong><span>'+label.toUpperCase()+'</span></div>').join("");
 byId("result-state").textContent=report.status.replaceAll("_"," ").toUpperCase()+" · "+report.engine_mode.replaceAll("_"," ").toUpperCase();

 const agents=byId("agent-list");agents.replaceChildren();byId("agent-activity").hidden=false;
 for(const step of report.steps){
  const article=node("article","agent-card");
  const name=node("strong","",step.title);
  const summary=node("p","",step.summary||step.error||"No summary returned.");
  const status=node("span","agent-state",step.status.toUpperCase()+" · "+(step.findings||[]).length+" FINDINGS · "+(step.execution_ms??"—")+" MS");
  article.append(name,summary,status);agents.append(article);
 }

 const list=byId("finding-list");list.replaceChildren();
 if(!report.findings.length){
  list.append(node("p","", "No configured exception was detected in the supplied fields. This is not proof that the business has no risk."));
 }
 for(const finding of report.findings){
  const article=node("article","finding");
  const main=node("div","");
  main.append(node("h3","",finding.title),node("p","",finding.summary));
  const evidence=node("p","evidence","Source references: "+finding.source_refs.map(ref=>ref.record_type+":"+ref.record_id+"."+ref.field).join(" · "));
  const resolution=node("p","","Proposed internal review: "+finding.proposed_internal_action);
  const score=node("p","","Rule priority: "+finding.severity.toUpperCase()+" ("+finding.priority_score+"/100). Human review required.");
  main.append(evidence,resolution,score);
  article.append(main,node("span","severity",finding.agent_key.replaceAll("_"," ").toUpperCase()));
  list.append(article);
 }

 const workProducts=byId("work-product-list");workProducts.replaceChildren();byId("work-products").hidden=false;
 for(const asset of report.assets){
  const article=node("article","work-product");
  article.append(node("small","",asset.agent_key.replaceAll("_"," ").toUpperCase()+" / "+asset.asset_type.replaceAll("_"," ").toUpperCase()));
  article.append(node("h4","",asset.title),node("p","",asset.content_markdown));
  const refs=(asset.provenance?.source_refs||[]).map(ref=>ref.record_type+":"+ref.record_id+"."+ref.field);
  article.append(node("small","", "SOURCE REFERENCES · "+(refs.length?refs.join(" · "):"COORDINATED SUMMARY")));
  workProducts.append(article);
 }

 const diagnostics=byId("diagnostics");diagnostics.replaceChildren();
 const allDiagnostics=report.steps.flatMap(step=>(step.diagnostics||[]).map(item=>({agent:step.agent_key,item})));
 if(report.supervisor.rejected.length)for(const rejected of report.supervisor.rejected)allDiagnostics.push({agent:"supervisor",item:{code:"SOURCE_REFERENCE_REJECTED",record_id:rejected.finding_id,reason:rejected.reason}});
 if(allDiagnostics.length){
  diagnostics.append(node("strong","","Data-quality and supervisor diagnostics"));
  for(const entry of allDiagnostics)diagnostics.append(node("p","",entry.agent+" · "+(entry.item.code||"CHECK")+" · "+(entry.item.record_id||"record not identified")+" · "+(entry.item.reason||"Review required")));
 }else diagnostics.textContent="No specialist diagnostics or unresolved source references were reported.";
}
