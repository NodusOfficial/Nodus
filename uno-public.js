(()=>{"use strict";
const $=s=>document.querySelector(s),menu=$(".menu-toggle"),nav=$("#site-nav");
if(menu&&nav)menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";menu.setAttribute("aria-expanded",String(open));nav.classList.toggle("open",open)});
const input=$("#task-input"),count=$("#char-count"),form=$("#work-form"),button=$("#submit-task"),result=$("#task-result"),body=$("#result-body"),state=$("#result-state");
const SESSION_KEY="nodus.guest.asset.v1";
const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n};
const section=(parent,title,items)=>{if(!Array.isArray(items)||!items.length)return;parent.append(el("h4","asset-section-title",title));const list=el("ul","asset-list");for(const item of items)list.append(el("li","",typeof item==="string"?item:(item.description||item.title||"Review item")));parent.append(list)};
input?.addEventListener("input",()=>{if(count)count.textContent=input.value.length.toLocaleString()+" / 2,400"});
$("#clear-result")?.addEventListener("click",()=>{result.hidden=true;body.replaceChildren()});
function session(){try{return JSON.parse(sessionStorage.getItem(SESSION_KEY)||"null")}catch{return null}}
function saveSession(value){try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(value))}catch{}}
function clearSession(){try{sessionStorage.removeItem(SESSION_KEY)}catch{}}
function renderAsset(asset,expiresAt){
 body.replaceChildren(el("h3","",asset.purpose||"Operational assessment"));
 body.append(el("p","result-meta","ASSET "+asset.id+" · VERSION "+asset.version+" · STATUS "+String(asset.verificationStatus||"unverified").toUpperCase()+" · EXPIRES "+new Date(expiresAt||asset.expiresAt).toLocaleString()));
 const interpretation=asset.interpretation||{};
 body.append(el("p","result-text",interpretation.problem_summary||"A structured record of the request. No business facts have been independently verified."));
 section(body,"Scope",interpretation.scope);
 section(body,"Information still required",interpretation.missing_information);
 section(body,"Initial internal operations",asset.operations);
 section(body,"Attached evidence (reported, not verified)",(asset.evidence||[]).map(x=>x.title+" · "+x.status));
 section(body,"Version history",(asset.history||[]).map(x=>"v"+x.version+" · "+x.reason+" · "+x.changed_at));
 body.append(el("p","result-meta","FACT STATUS · USER-REPORTED INFORMATION REMAINS UNVERIFIED · EXTERNAL ACTIONS · NONE"));
 const active=session();if(!active?.token||active.assetId!==asset.id)return;
 const controls=el("div","guest-asset-controls");
 controls.append(el("h4","asset-section-title","Correct this asset"));
 const correction=document.createElement("form");correction.className="guest-correction-form";
 const objective=document.createElement("textarea");objective.name="objective";objective.rows=2;objective.maxLength=2400;objective.value=asset.reportedObjective||"";objective.setAttribute("aria-label","Corrected objective");
 const context=document.createElement("textarea");context.name="context";context.rows=3;context.maxLength=1200;context.value=asset.reportedContext||"";context.setAttribute("aria-label","Corrected context");
 const save=el("button","button primary","Save correction");save.type="submit";
 correction.append(el("label","", "Objective"),objective,el("label","","Context"),context,save);
 correction.addEventListener("submit",async e=>{e.preventDefault();await updateAsset({correction:{objective:objective.value,context:context.value}})});
 controls.append(correction,el("h4","asset-section-title","Attach source evidence"));
 const evidence=document.createElement("form");evidence.className="guest-evidence-form";
 const title=document.createElement("input");title.name="title";title.maxLength=160;title.required=true;title.placeholder="Evidence title";
 const text=document.createElement("textarea");text.name="content";text.rows=4;text.maxLength=8000;text.required=true;text.placeholder="Paste the relevant source text (20–8,000 characters).";
 const attach=el("button","button","Attach evidence");attach.type="submit";
 evidence.append(title,text,attach);
 evidence.addEventListener("submit",async e=>{e.preventDefault();await updateAsset({evidence:{title:title.value,content:text.value}})});
 controls.append(evidence,el("p","result-meta","Guest continuity lasts two hours in this browser session. Evidence is stored as user-reported source material; it is not independently authenticated."));
 body.append(controls);
}
async function updateAsset(payload){
 const active=session();if(!active?.token||!active?.assetId)return;
 const buttons=body.querySelectorAll("button");buttons.forEach(x=>x.disabled=true);state.textContent="UPDATING";
 try{
  const response=await fetch("/api/guest/renewal",{method:"PATCH",headers:{"Content-Type":"application/json","Authorization":"Bearer "+active.token},body:JSON.stringify({asset_id:active.assetId,...payload})});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Asset update failed");
  renderAsset(data.asset,active.expiresAt);state.textContent="ASSET UPDATED";
 }catch(error){state.textContent="UPDATE FAILED";body.prepend(el("p","result-error",error.message))}
}
async function restoreAsset(){
 const active=session();if(!active?.token||!active?.assetId||Date.parse(active.expiresAt)<=Date.now()){clearSession();return}
 try{
  const response=await fetch("/api/guest/renewal?asset_id="+encodeURIComponent(active.assetId),{headers:{"Authorization":"Bearer "+active.token}});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Guest asset unavailable");
  result.hidden=false;renderAsset(data.asset,active.expiresAt);state.textContent="ASSET RESTORED";
 }catch(error){clearSession();result.hidden=false;body.replaceChildren(el("p","result-error","Saved guest session unavailable"),el("p","result-text",error.message));state.textContent="SESSION EXPIRED"}
}
form?.addEventListener("submit",async e=>{
 e.preventDefault();const objective=input.value.trim(),context=$("#task-context").value.trim(),assetType=$("#task-type").value;
 if(objective.length<12){input.setCustomValidity("Describe the work in at least 12 characters.");input.reportValidity();return}input.setCustomValidity("");
 button.disabled=true;button.textContent="Creating assessment…";result.hidden=false;state.textContent="SAVING";
 body.replaceChildren(el("p","result-text","Vishn AI is creating a temporary operational asset. User statements remain unverified until supported by evidence."));
 try{
  const response=await fetch("/api/guest/renewal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({objective,context,asset_type:assetType})});
  const data=await response.json();if(!response.ok||!data.ok||!data.asset)throw new Error(data.error||"The operational asset could not be created.");
  const active={token:data.session_token,assetId:data.asset.id,expiresAt:data.session_expires_at};saveSession(active);renderAsset(data.asset,active.expiresAt);state.textContent="ASSET CREATED";
 }catch(error){clearSession();body.replaceChildren(el("p","result-error","ASSESSMENT NOT CREATED"),el("p","result-text",error.message),el("p","result-meta","No successful save is being claimed."));state.textContent="FAILED"}
 finally{button.disabled=false;button.textContent="Create operational assessment ↗"}
});
restoreAsset();
})();