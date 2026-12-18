(()=>{"use strict";
const $=s=>document.querySelector(s),menu=$(".menu-toggle"),nav=$("#site-nav");
if(menu&&nav)menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";menu.setAttribute("aria-expanded",String(open));nav.classList.toggle("open",open)});
const input=$("#task-input"),count=$("#char-count");
input?.addEventListener("input",()=>count.textContent=input.value.length.toLocaleString()+" / 2,400");
const form=$("#work-form"),button=$("#submit-task"),result=$("#task-result"),body=$("#result-body"),state=$("#result-state");
const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n};
const section=(parent,title,items)=>{if(!Array.isArray(items)||!items.length)return;parent.append(el("h4","asset-section-title",title));const list=el("ul","asset-list");for(const item of items)list.append(el("li","",typeof item==="string"?item:(item.description||item.title||"Review item")));parent.append(list)};
$("#clear-result")?.addEventListener("click",()=>{result.hidden=true;body.replaceChildren()});
form?.addEventListener("submit",async e=>{
 e.preventDefault();const objective=input.value.trim(),context=$("#task-context").value.trim(),assetType=$("#task-type").value;
 if(objective.length<12){input.setCustomValidity("Describe the work in at least 12 characters.");input.reportValidity();return}input.setCustomValidity("");
 button.disabled=true;button.textContent="Creating assessment…";result.hidden=false;state.textContent="SAVING";
 body.replaceChildren(el("p","result-text","NODUS is creating a temporary operational asset and checking that it was saved. The initial facts remain unverified."));
 try{
  const response=await fetch("/api/guest/renewal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({objective,context,asset_type:assetType})});
  let data;try{data=await response.json()}catch{throw new Error("The service returned an unreadable response.")};
  if(!response.ok||!data.ok||!data.asset)throw new Error(data.error||"The operational asset could not be created.");
  const asset=data.asset,interpretation=asset.interpretation||{};
  body.replaceChildren(el("h3","",asset.purpose||"Operational assessment"));
  body.append(el("p","result-meta","ASSET "+asset.id+" · STATUS "+String(asset.verificationStatus||"unverified").toUpperCase()+" · EXPIRES "+new Date(data.session_expires_at).toLocaleString()));
  body.append(el("p","result-text",interpretation.problem_summary||"A structured record of the request. No business facts have been independently verified."));
  section(body,"Scope",interpretation.scope);
  section(body,"Information still required",interpretation.missing_information);
  section(body,"Initial internal operations",asset.operations);
  body.append(el("p","result-meta","RETENTION · TEMPORARY, TWO HOURS · EXECUTION · NONE · EXTERNAL ACTIONS · NONE"));
  body.append(el("p","result-meta","This is a starting record, not a verified business assessment or evidence of recovered revenue. Use the contact form to scope a persistent, authorised customer workspace."));
  state.textContent="ASSET CREATED";
 }catch(error){
  body.replaceChildren(el("p","result-error","ASSESSMENT NOT CREATED"),el("p","result-text",error.message),el("p","result-meta","No successful save is being claimed."));
  state.textContent="FAILED";
 }finally{button.disabled=false;button.textContent="Create operational assessment ↗"}
});
})();