(()=>{"use strict";
const $=selector=>document.querySelector(selector);
const form=$("[data-micro-form]"),refine=$("[data-refine-form]");
const input=$("[name=objective]"),context=$("[name=context]");
const submit=$("[data-micro-submit]"),empty=$("[data-micro-empty]"),result=$("[data-micro-result]");
const state=$("[data-run-state]"),resultState=$("[data-result-state]");
const mobile=$("[data-mobile-toggle]"),nav=$("[data-mobile-menu]");
const TOKEN_KEY="nodus.guest.token",ASSET_KEY="nodus.guest.asset";
let sessionToken="",assetId="";
const node=(tag,cls,value)=>{const element=document.createElement(tag);if(cls)element.className=cls;if(value!==undefined)element.textContent=String(value);return element};
const safe=(value,fallback="—")=>typeof value==="string"&&value.trim()?value.trim():fallback;
const setState=value=>{if(state)state.textContent=value};
const setResultState=value=>{if(resultState)resultState.textContent=value};
if(mobile&&nav)mobile.addEventListener("click",()=>{const open=mobile.getAttribute("aria-expanded")!=="true";mobile.setAttribute("aria-expanded",String(open));nav.hidden=!open;mobile.textContent=open?"Close menu":"Menu"});
if(input)input.addEventListener("input",()=>{const count=$("[data-objective-count]");if(count)count.textContent=input.value.length.toLocaleString()+" / 2,400"});
const request=async(url,options={})=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
 try{
  const response=await fetch(url,{...options,signal:controller.signal});
  const raw=await response.text();let data;
  try{data=JSON.parse(raw)}catch{throw new Error("The service returned an unreadable response (HTTP "+response.status+").")}
  if(!response.ok||!data.ok)throw new Error(data.error||"The operation failed (HTTP "+response.status+").");
  return data;
 }catch(error){if(error.name==="AbortError")throw new Error("The request timed out. No completion is being claimed.");throw error}
 finally{clearTimeout(timer)}
};
function addSection(parent,title){
 const wrap=node("section","asset-block");wrap.append(node("h4",null,title));parent.append(wrap);return wrap;
}
function addList(parent,title,items,emptyText){
 const values=Array.isArray(items)?items.filter(Boolean):[];
 if(!values.length&&!emptyText)return;
 const wrap=addSection(parent,title);
 if(!values.length){wrap.append(node("p","asset-muted",emptyText));return}
 const list=node("ul");
 for(const item of values)list.append(node("li",null,typeof item==="string"?item:JSON.stringify(item)));
 wrap.append(list);
}
function addWorkerTrace(parent,trace){
 const wrap=addSection(parent,"Execution trace");
 if(!Array.isArray(trace)||!trace.length){wrap.append(node("p","asset-muted","No execution trace was returned."));return}
 for(const step of trace){
  const card=node("article","worker-card"),header=node("header");
  header.append(node("b",null,safe(step.worker,"Unnamed stage").replaceAll("_"," ")),node("span",null,safe(step.status,"unknown")));
  card.append(header,node("p",null,safe(step.detail,"No detail returned.")));
  if(Number.isFinite(Number(step.records)))card.append(node("p","asset-muted","Candidate records: "+step.records+" · quoted fields: "+(step.quoted_fields||0)));
  wrap.append(card);
 }
}
function addExtraction(parent,extraction){
 const wrap=addSection(parent,"Extracted source records");
 if(!extraction||!Array.isArray(extraction.leads)||!extraction.leads.length){
  wrap.append(node("p","asset-muted",extraction?.reason||"No candidate business records were extracted."));
  return;
 }
 wrap.append(node("p","asset-muted",extraction.leads.length+" candidate record(s). Every extracted field remains unverified until the source is authenticated."));
 for(const lead of extraction.leads){
  const card=node("article","extracted-record"),header=node("header");
  header.append(node("b",null,safe(lead.company||lead.name,"Unnamed record")),node("span",null,"UNVERIFIED"));
  card.append(header);
  const provenance=extraction.field_provenance?.[lead.id]||{};
  for(const [field,detail] of Object.entries(provenance)){
   const row=node("p","quote-ref");
   row.textContent=field.replaceAll("_"," ")+": “"+safe(detail.quote,"No quotation")+"”";
   card.append(row);
  }
  wrap.append(card);
 }
}
function addSpecialistAssets(parent,specialists){
 const assets=Array.isArray(specialists?.assets)?specialists.assets:[];
 const wrap=addSection(parent,"Specialist work products");
 if(!assets.length){wrap.append(node("p","asset-muted",specialists?.job_status==="not_started"?"Specialists were not dispatched because the source records did not justify a workstream.":"No specialist deliverable passed output validation."));return}
 for(const asset of assets){
  const card=node("article","specialist-asset"),header=node("header");
  header.append(node("b",null,safe(asset.title,"Untitled work product")),node("span",null,safe(asset.asset_type,"asset").replaceAll("_"," ")));
  card.append(header,node("p",null,safe(asset.content_markdown,"No content returned.")));
  const refs=Array.isArray(asset.provenance?.source_refs)?asset.provenance.source_refs:[];
  if(refs.length)card.append(node("p","asset-muted","Validated record references: "+refs.map(ref=>ref.lead_id+" / "+ref.field).join(" · ")));
  card.append(node("p","asset-muted","Source review required. These references do not authenticate the underlying business facts."));
  wrap.append(card);
 }
}
function addWebsiteReport(parent, report){
 if(!report||report.kind!=="website_intelligence")return;
 const overview=addSection(parent,"Website investigation");
 overview.append(node("p","asset-muted","Retrieved "+report.retrieval.pages_retrieved+" public page(s); "+report.retrieval.pages_failed+" page(s) failed. This analysis used deterministic retrieval and structural checks, not model inference."));
 const identity=report.business_identity||{};
 overview.append(node("p",null,"Page title: "+safe(identity.page_title,"not found")));
 overview.append(node("p",null,"Primary heading: "+safe(identity.primary_heading,"not found")));
 if(identity.meta_description)overview.append(node("p",null,"Description: "+identity.meta_description));
 addList(parent,"Offer and positioning signals",report.offer_signals,"No offer signals were extracted.");
 addList(parent,"Audience language signals",report.audience_language_signals,"No audience language signals were detected.");
 addList(parent,"Conversion actions",report.conversion_actions_detected,"No common conversion action was detected.");
 const findings=addSection(parent,"Findings and recommendations");
 if(!Array.isArray(report.findings)||!report.findings.length)findings.append(node("p","asset-muted","No structural issue was detected by the bounded checks. This is not a full quality certification."));
 for(const item of report.findings||[]){
  const card=node("article","worker-card"),header=node("header");
  header.append(node("b",null,safe(item.id,"Finding").replaceAll("_"," ")),node("span",null,safe(item.severity,"review").toUpperCase()+" · "+safe(item.evidence_status,"needs review").replaceAll("_"," ")));
  card.append(header,node("p",null,safe(item.statement,"No finding detail.")));
  if(item.recommended_action)card.append(node("p","asset-muted","Recommended review: "+item.recommended_action));
  for(const source of item.evidence||[])card.append(node("p","quote-ref",safe(source.url,"Source")+" — “"+safe(source.quote,"No extractable quotation")+"”"));
  findings.append(card);
 }
 const sources=addSection(parent,"Retrieved pages");
 for(const page of report.pages||[])sources.append(node("p","quote-ref",safe(page.title,page.url)+" — "+page.url));
 addList(parent,"Research limitations",report.limitations);
 const refresh=node("button","secondary-button","Refresh public pages ↻");
 refresh.type="button";refresh.dataset.refreshWebsite="true";refresh.dataset.websiteUrl=report.pages?.[0]?.url||"";
 parent.append(refresh);
}
function addBusinessPlan(parent,plan){
 if(!plan||typeof plan!=="object"||!Array.isArray(plan.steps))return;
 const wrap=addSection(parent,plan.title||"Operational plan");
 wrap.append(node("p","asset-muted",safe(plan.readiness,"review required").replaceAll("_"," ")+" · proposed plan · no business action executed."));
 addList(wrap,"Evidence required before review",plan.required_evidence,"No evidence requirements were returned.");
 for(const step of plan.steps){
  const card=node("article","worker-card"),header=node("header");
  header.append(node("b",null,safe(step.sequence," ")+" · "+safe(step.title,"Operational step")),node("span",null,safe(step.status,"proposed").replaceAll("_"," ")));
  card.append(header,node("p",null,safe(step.action,"No action detail.")),node("p","asset-muted","Verification: "+safe(step.verification,"Requires human review.")));
  wrap.append(card);
 }
 wrap.append(node("p","asset-muted",safe(plan.authorization_boundary,"Guest operations remain approval-gated.")));
}
function addCommercialAssurance(parent, report){
 if(!report||report.engine!=="independent_commercial_assurance")return;
 const section=addSection(parent,"Commercial assurance");
 const summary=report.summary||{};
 section.append(node("p","asset-muted","Deterministic rules and arithmetic · no external language model · raw source records were not retained."));
 section.append(node("p",null,"Assessment: "+safe(report.assessment_status,report.status).replaceAll("_"," ").toUpperCase()));
 const counts=node("div","assurance-counts");
 for(const [label,value] of [["Invoices",summary.invoices_received],["Payments",summary.payments_received],["Contracts",summary.contracts_received],["Commitments",summary.commitments_received],["Findings",report.total_findings??summary.findings],["Invalid records",summary.invalid_record_count]]){const item=node("div","assurance-count");item.append(node("b",null,String(value??0)),node("span",null,label));counts.append(item);}
 section.append(counts);
 const exposure=summary.financial_exposure_by_currency||{};
 for(const [kind,values] of Object.entries(exposure)){
  const lines=Object.entries(values||{});
  if(!lines.length)continue;
  const box=addSection(parent,kind.replaceAll("_"," "));
  for(const [currency,amount] of lines)box.append(node("p",null,currency+" "+Number(amount).toLocaleString(undefined,{maximumFractionDigits:2})));
 }
 const findings=addSection(parent,"Prioritised findings");
 const items=report.findings||[];
 if(!items.length)findings.append(node("p","asset-muted",report.assessment_status==="insufficient_source_records"?"No source records were supplied. This is not a clean-books conclusion.":"No exceptions were detected in the supplied records. Confirm source completeness before relying on that result."));
 for(const item of items){
  const card=node("article","worker-card"),header=node("header");
  header.append(node("b",null,safe(item.title,item.category)),node("span",null,safe(item.severity,"review").toUpperCase()+" · OPEN"));
  card.append(header,node("p",null,safe(item.summary,"No summary.")));
  if(item.financial_exposure!==null&&item.financial_exposure!==undefined)card.append(node("p","assurance-exposure",safe(item.currency,"Currency unknown")+" "+Number(item.financial_exposure).toLocaleString(undefined,{maximumFractionDigits:2})));
  if(item.evidence?.length)card.append(node("p","quote-ref","Records: "+item.evidence.map(ref=>safe(ref.record_type,"record")+":"+safe(ref.record_id,"unknown")).join(" · ")));
  if(item.calculation)card.append(node("p","asset-muted","Calculation: "+JSON.stringify(item.calculation)));
  card.append(node("p","asset-muted","Recommended resolution: "+safe(item.recommended_resolution,"Human review required.")));
  card.append(node("p","asset-muted","Verify: "+safe(item.verification_required,"Independent verification required.")));
  card.append(node("p","assurance-review","OPEN · HUMAN REVIEW REQUIRED · NO AUTOMATED ACTION"));
  findings.append(card);
 }
 if(report.findings_truncated)findings.append(node("p","asset-muted","The engine generated "+report.total_findings+" findings; this guest asset stores the highest-priority "+items.length+"."));
 addList(parent,"Data-quality diagnostics",(report.diagnostics||[]).map(item=>item.code+" · "+item.reason),"No malformed source records were detected.");
 const limits=addSection(parent,"Method and limits");
 limits.append(node("p","asset-muted","Evidence policy: "+safe(report.methodology?.evidence_policy,"Record references are retained.")));
 limits.append(node("p","asset-muted","Currency policy: "+safe(report.methodology?.currency_policy,"No cross-currency aggregation.")));
 limits.append(node("p","asset-muted","Exposure policy: "+safe(report.methodology?.exposure_policy,"Amounts are not guaranteed recoverable cash.")));
 limits.append(node("p","asset-muted","Verification policy: "+safe(report.methodology?.verification_policy,"All findings require human review.")));
 limits.append(node("p","asset-muted","Source payload SHA-256: "+safe(report.source_payload_sha256,"not recorded")));
}
function renderAsset(asset){
 if(!result)return;
 result.replaceChildren();result.hidden=false;if(empty)empty.hidden=true;if(refine)refine.hidden=false;
 setResultState("PERSISTED · V"+asset.version);setState("ASSET PERSISTED");
 const top=node("div","asset-top"),title=node("h3",null,safe(asset.type,"operational asset").replaceAll("_"," ")),meta=node("div","asset-meta");
 meta.append(node("span",null,"VERSION "+asset.version),node("span",null,"FACTS "+safe(asset.verificationStatus,"unverified").toUpperCase()),node("span",null,"EXPIRES "+new Date(asset.expiresAt).toLocaleTimeString()));
 top.append(title,meta);result.append(top);
 result.append(node("p","asset-purpose",safe(asset.purpose,"No purpose was recorded.")));
 const interpretation=asset.interpretation||{},operational=interpretation.operational_state||{};
 addWebsiteReport(result,interpretation.website_intelligence||operational.website_intelligence);
 addCommercialAssurance(result,interpretation.commercial_assurance||operational.commercial_assurance);
 const note=node("div","model-note");
 note.append(node("span","eyebrow","NODUS INTERPRETATION · "+safe(interpretation.mode,"not reported").replaceAll("_"," ").toUpperCase()));
 note.append(node("p",null,safe(interpretation.problem_summary,"No interpretation was returned.")));
 if(interpretation.objective)note.append(node("p","asset-muted",interpretation.objective));
 result.append(note);
 const inferenceStatus=safe(interpretation.inference_status||operational.inference_status,"unknown").toLowerCase();
 const inferenceCode=safe(interpretation.inference_error_code||operational.inference_error_code,"provider_error");
 const statusPanel=node("div","model-status "+(inferenceStatus==="available"?"model-available":inferenceStatus==="not_required"?"model-not-required":"model-unavailable"));
 statusPanel.append(node("span","eyebrow","MODEL INFERENCE · "+inferenceStatus.replaceAll("_"," ").toUpperCase()));
 let statusMessage="Model inference availability was not established. No model-driven extraction or specialist work is claimed.";
 if(inferenceStatus==="not_required")statusMessage="This capability runs on NODUS-owned deterministic code. No external model was required or called.";
 else if(inferenceStatus==="available")statusMessage="The model returned a valid interpretation. Extracted business facts still require independent verification.";
 else if(inferenceStatus==="unavailable"&&inferenceCode==="4006")statusMessage="The provider reports that its daily free allocation is exhausted (error 4006). NODUS ran deterministic checks only; model extraction and specialist inference did not run.";
 else if(inferenceStatus==="unavailable")statusMessage="Model inference is unavailable (provider error "+inferenceCode+"). NODUS ran deterministic checks only; model extraction and specialist inference did not run.";
 else if(inferenceStatus==="disabled")statusMessage="Model inference is disabled in this environment. Deterministic checks only.";
 else if(inferenceStatus==="unconfigured")statusMessage="No model inference provider is configured. Deterministic checks only.";
 statusPanel.append(node("p",null,statusMessage));result.append(statusPanel);
 if(operational.central_intelligence?.executive_summary){
  const central=node("div","model-note");central.append(node("span","eyebrow","CENTRAL INTELLIGENCE"));
  central.append(node("p",null,operational.central_intelligence.executive_summary));
  result.append(central);
 }
 addList(result,"Scope",interpretation.scope);
 addBusinessPlan(result,operational.business_plan);
 addList(result,"Information still required",interpretation.missing_information);
 addWorkerTrace(result,interpretation.worker_trace);
 addExtraction(result,operational.extraction);
 addSpecialistAssets(result,operational.specialist_execution);
 const risks=Array.isArray(operational.risks?.risks)?operational.risks.risks:[];
 addList(result,"Risk and evidence signals",risks.map(item=>item.type.replaceAll("_"," ")+" · "+item.severity+" · "+item.basis),"No risk signals were returned.");
 const commitments=operational.commitments?.candidate_commitments||[];
 addList(result,"Candidate commitments",commitments.map(item=>(item.customer||"Unassigned entity")+" · "+item.title+" · "+(item.due_at||"date unknown")+" · "+item.status),"No candidate commitment was extracted. Nothing has been promoted to verified.");
 const operations=Array.isArray(asset.operations)?asset.operations:[];
 const ops=addSection(result,"Operation state");
 if(!operations.length)ops.append(node("p","asset-muted","No operation records were returned."));
 for(const op of operations){
  const row=node("div","operation-row"),copy=node("div"),actions=node("div","operation-actions");
  copy.append(node("strong",null,safe(op.description,"Internal analysis")),node("span","operation-status",safe(op.status,"unknown").replaceAll("_"," ").toUpperCase()));
  copy.append(node("small",null,op.execution_mode==="analysis_only"?"Specialist analysis only · no external action.":op.status==="task_created"?"Internal task created · no external action.":op.approval_required?"Proposed internal task · approval required.":"No external action was executed."));
  row.append(copy);
  if(op.status==="proposed"&&op.approval_required){
   const approve=node("button","mini-action","Approve task"),reject=node("button","mini-action secondary","Reject");
   approve.type=reject.type="button";approve.dataset.operationDecision="approve";reject.dataset.operationDecision="reject";
   approve.dataset.operationId=reject.dataset.operationId=op.id;
   actions.append(approve,reject);
  }
  row.append(actions);ops.append(row);
 }
 const tasks=Array.isArray(asset.tasks)?asset.tasks:[];
 const taskSection=addSection(result,"Internal task ledger");
 if(!tasks.length)taskSection.append(node("p","asset-muted","No internal tasks have been approved. Approving a proposal creates a task here; it does not send messages or change external systems."));
 for(const task of tasks){
  const card=node("article","worker-card"),header=node("header");
  header.append(node("b",null,safe(task.title,"Internal task")),node("span",null,safe(task.status,"open").toUpperCase()));
  card.append(header,node("p",null,safe(task.description,"No task detail.")));
  card.append(node("p","asset-muted","Owner: "+safe(task.owner,"unassigned")+" · Due: "+safe(task.dueAt,"not set")+" · Source: "+(task.sourceRefs?.length||0)+" reference(s)"));
  if(task.status==="open"){
   const complete=node("button","mini-action","Mark complete");
   complete.type="button";complete.dataset.taskComplete=task.id;card.append(complete);
  }
  if(task.status==="completed")card.append(node("p","asset-muted","Completion reported by the user; not independently verified."));
  taskSection.append(card);
 }
 const verification=operational.verification||{};
 addList(result,"Verification boundary",[
  "Source records: "+(verification.source_records??0),
  "Quoted fields checked: "+(verification.source_quotes_checked??0),
  "Model-generated facts independently verified: "+(verification.model_generated_facts_verified??0),
  "Business facts: "+safe(verification.business_facts,"unverified"),
  "External actions: "+safe(verification.external_actions,"not available")
 ]);
 const evidenceWrap=addSection(result,"Attached evidence");
 const evidence=Array.isArray(asset.evidence)?asset.evidence:[];
 if(!evidence.length)evidenceWrap.append(node("p","asset-muted","No source material has been attached."));
 for(const item of evidence){
  const card=node("article","evidence-item");
  card.append(node("strong",null,safe(item.title,"Untitled source")),node("span",null,"REPORTED · "+new Date(item.receivedAt).toLocaleString()),node("p",null,safe(item.content,"No source text.")));
  evidenceWrap.append(card);
 }
 const historyWrap=addSection(result,"Version history");historyWrap.id="asset-history";
 for(const item of asset.history||[])historyWrap.append(node("p","history-item","v"+item.version+" · "+item.reason+" · "+new Date(item.changed_at).toLocaleString()));
 const evaluation=operational.evaluation||{};
 addList(result,"Evaluation record",[
  "Model inference: "+safe(evaluation.inference_status,"unknown"),
  "Model executed: "+(evaluation.inference_available?"yes":"no"),
  "Configured model: "+safe(evaluation.configured_model,"not configured"),
  "Specialist run: "+safe(evaluation.specialist_status,"not started"),
  "Outcome evidence: "+(evaluation.observed_business_outcome===null?"none recorded":String(evaluation.observed_business_outcome)),
  "Evaluation: "+safe(evaluation.evaluation_status,"not recorded")
 ]);
 result.append(node("p","privacy-note","This is a persisted guest asset. Model-extracted records and generated analysis remain unverified until independently checked against authoritative business sources."));
 const actions=node("div","asset-actions"),deleteButton=node("button","delete-asset-button","Delete this guest asset");
 deleteButton.type="button";deleteButton.dataset.deleteAsset="true";actions.append(deleteButton);result.append(actions);
}
function showFailure(error){
 if(result){result.hidden=false;if(empty)empty.hidden=true;result.replaceChildren(node("div","asset-error","WORK NOT COMPLETED"),node("p","asset-muted",error.message||"The request failed."),node("p","asset-muted","No successful asset update is being claimed. Your input remains available for retry."))}
 setResultState("FAILED");setState("FAILED");
 if(submit){submit.disabled=false;submit.textContent="Run intelligence ↗"}
}
async function updateAsset(data){
 const body={asset_id:assetId};
 if(data.correction_context.trim())body.correction={context:data.correction_context.trim()};
 if(data.update_evidence_title.trim()||data.update_evidence_content.trim())body.evidence={title:data.update_evidence_title.trim(),content:data.update_evidence_content.trim()};
 if(!body.correction&&!body.evidence)throw new Error("Add a correction or provide both a source name and source text.");
 const response=await request("/api/guest/renewal",{method:"PATCH",headers:{"Content-Type":"application/json","Authorization":"Bearer "+sessionToken},body:JSON.stringify(body)});
 renderAsset(response.asset);return response.asset;
}
form?.addEventListener("submit",async event=>{
 event.preventDefault();
 const websiteUrl=form.elements.website_url?.value.trim()||"";
 let objective=input?.value.trim()||"";
 if(websiteUrl&&objective.length<12){objective="Investigate this website and identify its offer, audience, conversion path and evidence-backed improvements: "+websiteUrl; if(input)input.value=objective;}
 if(objective.length<12){input?.focus();return}
 const evidenceTitle=form.elements.evidence_title?.value.trim()||"",evidenceContent=form.elements.evidence_content?.value.trim()||"";
 const commercialRaw=form.elements.commercial_records_json?.value.trim()||"";
 if(websiteUrl&&commercialRaw){showFailure(new Error("Choose either a public website URL or structured commercial records for each run."));return}
 if((websiteUrl||commercialRaw)&&(evidenceTitle||evidenceContent)){showFailure(new Error("Run website or structured-record analysis separately from pasted free-text evidence."));return}
 if((evidenceTitle||evidenceContent)&&(!evidenceTitle||evidenceContent.length<20)){showFailure(new Error("Source material needs a name and at least 20 characters of text."));return}
 if(commercialRaw&&objective.length<12){objective="Assess the supplied invoices, payments, contracts and commitments for commercial exceptions and verification requirements.";if(input)input.value=objective;}
 if(submit){submit.disabled=true;submit.textContent="NODUS is working…"}
 setState("PROCESSING");setResultState("PROCESSING");
 try{
  let data;
  if(commercialRaw){
   let records;
   try{records=JSON.parse(commercialRaw)}catch{throw new Error("Structured commercial records must be valid JSON.");}
   if(!records||typeof records!=="object"||Array.isArray(records))throw new Error("Provide a JSON object containing invoices, payments, contracts and commitments arrays.");
   setState("RUNNING COMMERCIAL ASSURANCE");setResultState("MODEL-FREE ANALYSIS");
   data=await request("/api/commercial-assurance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...records,objective})});
  }else if(websiteUrl){
   setState("RETRIEVING PUBLIC PAGES");setResultState("RETRIEVING");
   data=await request("/api/website/intelligence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:websiteUrl,objective,context:context?.value.trim()||""})});
  }else{
   const body={objective,context:context?.value.trim()||"",asset_type:form.elements.asset_type?.value||"business_work_assessment"};
   if(evidenceTitle||evidenceContent)body.evidence={title:evidenceTitle,content:evidenceContent};
   data=await request("/api/guest/renewal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  }
  sessionToken=data.session_token;assetId=data.asset.id;
  try{sessionStorage.setItem(TOKEN_KEY,sessionToken);sessionStorage.setItem(ASSET_KEY,assetId)}catch{}
  renderAsset(data.asset);
  if(submit){submit.disabled=false;submit.textContent="Start another objective ↗"}
 }catch(error){showFailure(error)}
});
refine?.addEventListener("submit",async event=>{
 event.preventDefault();const button=refine.querySelector("[data-refine-submit]");
 if(button){button.disabled=true;button.textContent="Reassessing…"}
 setResultState("UPDATING");
 try{
  const asset=await updateAsset({correction_context:refine.elements.correction_context.value,update_evidence_title:refine.elements.update_evidence_title.value,update_evidence_content:refine.elements.update_evidence_content.value});
  refine.reset();setResultState("PERSISTED · V"+asset.version);setState("UPDATED");
 }catch(error){if(result)result.append(node("p","asset-error",error.message||"The update failed."));setResultState("UPDATE FAILED")}
 finally{if(button){button.disabled=false;button.textContent="Save a new version"}}
});


result?.addEventListener("click",async event=>{
 const refreshButton=event.target.closest("[data-refresh-website]");
 if(!refreshButton||!assetId||!sessionToken)return;
 refreshButton.disabled=true;refreshButton.textContent="Retrieving latest pages…";
 setState("REFRESHING WEBSITE");setResultState("REFRESHING");
 try{
  const response=await request("/api/website/intelligence",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+sessionToken},body:JSON.stringify({asset_id:assetId,url:refreshButton.dataset.websiteUrl})});
  renderAsset(response.asset);
  setState("WEBSITE REFRESHED");setResultState("PERSISTED · V"+response.asset.version);
 }catch(error){
  refreshButton.disabled=false;refreshButton.textContent="Refresh public pages ↻";
  if(result)result.append(node("p","asset-error",error.message||"Website refresh failed."));
  setState("REFRESH FAILED");setResultState("REFRESH FAILED");
 }
});
result?.addEventListener("click",async event=>{
 const operationButton=event.target.closest("[data-operation-decision]");
 const completeButton=event.target.closest("[data-task-complete]");
 if(!operationButton&&!completeButton)return;
 const button=operationButton||completeButton;
 button.disabled=true;
 try{
  const decision=operationButton
   ? {type:operationButton.dataset.operationDecision,operation_id:operationButton.dataset.operationId}
   : {type:"complete",task_id:completeButton.dataset.taskComplete};
  const response=await request("/api/guest/renewal",{method:"PATCH",headers:{"Content-Type":"application/json","Authorization":"Bearer "+sessionToken},body:JSON.stringify({asset_id:assetId,decision})});
  renderAsset(response.asset);
  setState("TASK STATE UPDATED");
 }catch(error){button.disabled=false;button.textContent="Retry";result.append(node("p","asset-error",error.message||"The task decision failed."))}
});

result?.addEventListener("click",async event=>{
 const button=event.target.closest("[data-delete-asset]");
 if(!button||!assetId||!sessionToken)return;
 if(!window.confirm("Permanently delete this guest asset and end its session?"))return;
 button.disabled=true;button.textContent="Deleting…";
 try{
  await request("/api/guest/renewal",{method:"DELETE",headers:{"Content-Type":"application/json","Authorization":"Bearer "+sessionToken},body:JSON.stringify({asset_id:assetId})});
  sessionToken="";assetId="";
  try{sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(ASSET_KEY)}catch{}
  result.replaceChildren();result.hidden=true;if(empty)empty.hidden=false;if(refine)refine.hidden=true;
  setResultState("ASSET DELETED");setState("READY");
  if(submit){submit.disabled=false;submit.textContent="Work with NODUS ↗"}
 }catch(error){button.disabled=false;button.textContent="Delete this guest asset";const failure=node("p","asset-error",error.message||"Deletion failed.");result.append(failure)}
});

async function restore(){
 try{sessionToken=sessionStorage.getItem(TOKEN_KEY)||"";assetId=sessionStorage.getItem(ASSET_KEY)||""}catch{}
 if(!sessionToken||!assetId)return;
 setState("RESTORING");setResultState("LOADING");
 try{
  const data=await request("/api/guest/renewal?asset_id="+encodeURIComponent(assetId),{headers:{"Authorization":"Bearer "+sessionToken}});
  renderAsset(data.asset);setState("SESSION RESTORED");
 }catch(error){
  try{sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(ASSET_KEY)}catch{}
  setState("SESSION EXPIRED");setResultState("SESSION EXPIRED");
  if(result){result.hidden=false;if(empty)empty.hidden=true;result.replaceChildren(node("p","asset-muted","This guest session has expired or is unavailable. Create a new asset to continue."))}
 }
}
restore();
})();