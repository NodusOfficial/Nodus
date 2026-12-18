(()=>{"use strict";
const $=s=>document.querySelector(s);
const form=$("[data-micro-form]"),refine=$("[data-refine-form]");
const input=$("[name=objective]"),context=$("[name=context]"),submit=$("[data-micro-submit]");
const empty=$("[data-micro-empty]"),result=$("[data-micro-result]"),state=$("[data-run-state]"),resultState=$("[data-result-state]");
const mobile=$("[data-mobile-toggle]"),nav=$("[data-mobile-menu]");
const TOKEN_KEY="nodus.guest.token",ASSET_KEY="nodus.guest.asset";
let sessionToken="",assetId="";
if(mobile&&nav)mobile.addEventListener("click",()=>{const open=mobile.getAttribute("aria-expanded")!=="true";mobile.setAttribute("aria-expanded",String(open));nav.hidden=!open;mobile.textContent=open?"Close":"Menu"});
if(input)input.addEventListener("input",()=>{$("[data-objective-count]").textContent=input.value.length.toLocaleString()+" / 2,400"});
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const section=(parent,title,items)=>{const wrap=node("section","asset-block"),heading=node("h4",null,title),list=node("ul");for(const item of items||[])list.append(node("li",null,item));wrap.append(heading,list);parent.append(wrap)};
const request=async(url,options)=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),110000);try{const response=await fetch(url,{...options,signal:controller.signal});const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{throw new Error("The service returned an unreadable response (HTTP "+response.status+").")};if(!response.ok||!data.ok)throw new Error(data.error||"The operation failed (HTTP "+response.status+").");return data}catch(error){if(error.name==="AbortError")throw new Error("The request timed out. No completion is being claimed.");throw error}finally{clearTimeout(timer)}};
function showFailure(error){result.hidden=false;empty.hidden=true;result.replaceChildren(node("div","asset-error","WORK NOT COMPLETED"),node("p","asset-muted",error.message||"The request failed."),node("p","asset-muted","No successful asset update is being claimed. Your input remains available for retry."));resultState.textContent="FAILED";state.textContent="FAILED";submit.disabled=false;submit.textContent="Build the operational asset ↗"}
function renderAsset(asset){
 result.replaceChildren();result.hidden=false;empty.hidden=true;refine.hidden=false;
 resultState.textContent="PERSISTED · VERSION "+asset.version;
 const top=node("div","asset-top"),title=node("h3",null,asset.type.replaceAll("_"," ")),meta=node("div","asset-meta");
 meta.append(node("span",null,"VERSION "+asset.version),node("span",null,"VERIFICATION "+asset.verificationStatus.toUpperCase()),node("span",null,"EXPIRES "+new Date(asset.expiresAt).toLocaleTimeString()));
 top.append(title,meta);result.append(top);
 result.append(node("p","asset-purpose",asset.purpose));
 const interpretation=asset.interpretation||{};
 const model=node("div","model-note");
 model.append(node("span","eyebrow","NODUS INTERPRETATION · "+String(interpretation.mode||"NOT REPORTED").replaceAll("_"," ").toUpperCase()));
 model.append(node("p",null,interpretation.problem_summary||"No model interpretation was returned."));
 if(interpretation.objective)model.append(node("p","asset-muted",interpretation.objective));
 result.append(model);
 section(result,"SCOPE",interpretation.scope);
 section(result,"INFORMATION STILL REQUIRED",interpretation.missing_information);
 section(result,"PROPOSED NEXT OPERATIONS",interpretation.initial_operations);
 section(result,"DECISION NOTES",interpretation.decision_notes);
 section(result,"SPECIALIST WORKERS",(interpretation.worker_trace||[]).map(step=>step.worker+" · "+step.status+" · "+step.detail));
 section(result,"QUALITATIVE RISK SIGNALS",(interpretation.operational_state?.risks?.risks||[]).map(risk=>risk.type+" · "+risk.severity+" · "+risk.basis));
 section(result,"COMMITMENT STATE",interpretation.operational_state?.commitments?.verified_commitments?.length?interpretation.operational_state.commitments.verified_commitments.map(item=>item.title||"Verified commitment"):[interpretation.operational_state?.commitments?.reason||"No commitment has been verified or created from this evidence."]);
 const operations=node("section","asset-block"),opTitle=node("h4",null,"OPERATION CONTROL");
 operations.append(opTitle);
 for(const op of asset.operations||[]){const row=node("div","operation-row");row.append(node("strong",null,op.description),node("span",null,String(op.status).replaceAll("_"," ").toUpperCase()),node("small",null,op.approval_required?"APPROVAL REQUIRED":"NO APPROVAL FLAG"));operations.append(row)}
 result.append(operations);
 const evidence=node("section","asset-block");evidence.append(node("h4",null,"ATTACHED EVIDENCE"));
 if(!(asset.evidence||[]).length)evidence.append(node("p","asset-muted","No source material has been attached."));
 for(const item of asset.evidence||[]){const card=node("article","evidence-item");card.append(node("strong",null,item.title),node("span",null,"REPORTED · "+new Date(item.receivedAt).toLocaleString()),node("p",null,item.content));evidence.append(card)}
 result.append(evidence);
 const history=node("section","asset-block");history.append(node("h4",null,"VERSION HISTORY"));
 for(const item of asset.history||[])history.append(node("p","history-item","v"+item.version+" · "+item.reason+" · "+new Date(item.changed_at).toLocaleString()));
 result.append(history);
 result.append(node("p","privacy-note","Stored in an isolated guest session. This asset is not a verified statement about the underlying business."));
}
async function updateAsset(data){
 const body={asset_id:assetId};
 if(data.correction_context.trim())body.correction={context:data.correction_context.trim()};
 if(data.update_evidence_title.trim()||data.update_evidence_content.trim())body.evidence={title:data.update_evidence_title.trim(),content:data.update_evidence_content.trim()};
 if(!body.correction&&!body.evidence)throw new Error("Add a correction or provide both a source title and source text.");
 const response=await request("/api/guest/renewal",{method:"PATCH",headers:{"Content-Type":"application/json","Authorization":"Bearer "+sessionToken},body:JSON.stringify(body)});
 renderAsset(response.asset);return response.asset;
}
form?.addEventListener("submit",async event=>{
 event.preventDefault();const objective=input.value.trim();if(objective.length<12){input.focus();return}
 const evidenceTitle=form.elements.evidence_title.value.trim(),evidenceContent=form.elements.evidence_content.value.trim();
 if((evidenceTitle||evidenceContent)&&(!evidenceTitle||evidenceContent.length<20)){showFailure(new Error("Source material needs a title and at least 20 characters of text."));return}
 submit.disabled=true;submit.textContent="NODUS is analysing…";state.textContent="WORKING";resultState.textContent="PROCESSING";
 try{
  const data=await request("/api/guest/renewal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({objective,context:context.value.trim(),asset_type:form.elements.asset_type.value})});
  sessionToken=data.session_token;assetId=data.asset.id;
  try{sessionStorage.setItem(TOKEN_KEY,sessionToken);sessionStorage.setItem(ASSET_KEY,assetId)}catch{}
  let asset=data.asset;
  if(evidenceTitle||evidenceContent){
   const patch=await request("/api/guest/renewal",{method:"PATCH",headers:{"Content-Type":"application/json","Authorization":"Bearer "+sessionToken},body:JSON.stringify({asset_id:assetId,evidence:{title:evidenceTitle,content:evidenceContent}})});
   asset=patch.asset;
  }
  renderAsset(asset);state.textContent="ASSET PERSISTED";submit.disabled=false;submit.textContent="Build another asset ↗";
 }catch(error){showFailure(error)}
});
refine?.addEventListener("submit",async event=>{
 event.preventDefault();const button=refine.querySelector("[data-refine-submit]");button.disabled=true;button.textContent="Saving version…";resultState.textContent="UPDATING";
 try{
  const asset=await updateAsset({correction_context:refine.elements.correction_context.value,update_evidence_title:refine.elements.update_evidence_title.value,update_evidence_content:refine.elements.update_evidence_content.value});
  refine.reset();resultState.textContent="PERSISTED · VERSION "+asset.version;state.textContent="UPDATED";
 }catch(error){result.append(node("p","asset-error",error.message||"The update failed."));resultState.textContent="UPDATE FAILED"}
 finally{button.disabled=false;button.textContent="Save a new asset version"}
});
async function restore(){
 try{sessionToken=sessionStorage.getItem(TOKEN_KEY)||"";assetId=sessionStorage.getItem(ASSET_KEY)||""}catch{}
 if(!sessionToken||!assetId)return;
 state.textContent="RESTORING";resultState.textContent="LOADING";
 try{const data=await request("/api/guest/renewal?asset_id="+encodeURIComponent(assetId),{headers:{"Authorization":"Bearer "+sessionToken}});renderAsset(data.asset);state.textContent="SESSION RESTORED"}
 catch(error){try{sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(ASSET_KEY)}catch{}state.textContent="SESSION EXPIRED";resultState.textContent="SESSION EXPIRED";result.hidden=false;empty.hidden=true;result.replaceChildren(node("p","asset-muted","This guest session has expired or is unavailable. Create a new asset to continue."))}
}
restore();
})();