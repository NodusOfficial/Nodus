(()=>{"use strict";const toggle=document.querySelector(".mobile-toggle"),nav=document.querySelector(".mobile-nav");if(toggle&&nav){toggle.addEventListener("click",()=>{const open=toggle.getAttribute("aria-expanded")!=="true";toggle.setAttribute("aria-expanded",String(open));nav.hidden=!open});nav.addEventListener("click",e=>{if(e.target.closest("a")){nav.hidden=true;toggle.setAttribute("aria-expanded","false")}})}const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;const reveal=[...document.querySelectorAll(".statement,.feed-card,.method-list article,.access-section")];reveal.forEach(x=>x.classList.add("reveal"));if(!reduce&&"IntersectionObserver"in window){const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("visible");io.unobserve(entry.target)}}),{threshold:.12});reveal.forEach(x=>io.observe(x))}else reveal.forEach(x=>x.classList.add("visible"));
const guestForm=document.querySelector("#nodus-guest-form");
if(guestForm){
 const objective=document.querySelector("#nodus-command"),context=document.querySelector("#nodus-context"),kind=document.querySelector("#nodus-work-type"),files=document.querySelector("#nodus-files"),fileList=document.querySelector("#nodus-file-list"),result=document.querySelector("#nodus-result");
 let attached=[];
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
 files?.addEventListener("change",async()=>{
  attached=[];fileList.replaceChildren();
  for(const file of [...(files.files||[])].slice(0,5)){
   if(file.size>1024*1024){fileList.append(node("p","composer-warning",file.name+" exceeds the 1 MB per-file limit and was not read."));continue}
   const ext=file.name.split(".").pop().toLowerCase();
   if(!["csv","txt","md"].includes(ext)){fileList.append(node("p","composer-warning",file.name+" is not supported in this first-use session."));continue}
   try{attached.push({name:file.name,text:await file.text()});fileList.append(node("span","file-chip",file.name+" · "+Math.ceil(file.size/1024)+" KB"))}
   catch{fileList.append(node("p","composer-warning",file.name+" could not be read."))}
  }
  if(!attached.length)fileList.append(node("span","composer-muted","No supported files attached. Files stay in this browser tab."));
 });
 const csvRows=text=>{
  const rows=[];let row=[],cell="",quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=!quoted;else if(c===","&&!quoted){row.push(cell);cell=""}else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell=""}else cell+=c}
  row.push(cell);if(row.some(v=>v.trim()))rows.push(row);return rows;
 };
 const section=(parent,title,items)=>{const box=node("section","guest-result-section");box.append(node("h3",null,title));const ul=node("ul");for(const item of items)ul.append(node("li",null,item));box.append(ul);parent.append(box)};
 guestForm.addEventListener("submit",async event=>{
  event.preventDefault();const request=objective.value.trim();if(!request)return;
  const submit=guestForm.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Vishn AI is preparing the asset…"}
  result.hidden=false;result.replaceChildren(node("p","guest-result-lede","Creating a temporary, evidence-constrained operational asset…"));
  const selected=kind.value,renewal=selected==="renewals"||(selected==="auto"&&/renew|contract end|subscription/i.test(request));
  const type=renewal?"customer_renewal_management":selected==="proposals"?"proposal_follow_through":selected==="delivery"?"delivery_commitment_management":selected==="operations"?"operational_process":"business_work_assessment";
  const uploadedRows=[];
  for(const file of attached.filter(x=>x.name.toLowerCase().endsWith(".csv"))){const rows=csvRows(file.text);if(rows.length>1){const headers=rows[0].map(x=>x.trim().toLowerCase());for(const cells of rows.slice(1,101)){const row={};headers.forEach((h,i)=>{if(h)row[h]=cells[i]?.trim()||null});uploadedRows.push({source:file.name,values:row,verificationStatus:"unverified"})}}}
  const sourceNotes=attached.filter(x=>!x.name.toLowerCase().endsWith(".csv")).map(x=>({source:x.name,content:x.text.slice(0,20000),truncated:x.text.length>20000}));
  try{
   const response=await fetch("/api/guest/renewal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({objective:request,context:context.value.trim(),asset_type:type})});
   let data={};try{data=await response.json()}catch{}
   if(!response.ok||!data.ok||!data.asset)throw new Error(data.error||"Vishn AI could not create the temporary asset. No result was saved.");
   const asset=data.asset;asset.localAttachments={files:attached.map(x=>x.name),rows:uploadedRows,notes:sourceNotes};asset.guestSessionExpiresAt=data.session_expires_at;asset.retention="Server-side guest session expires after two hours. Local attachments remain in this browser only and are not uploaded.";
   window.__nodusGuestDraft=asset;window.__nodusGuestSessionToken=data.session_token;
   const interpretation=asset.interpretation||{};
   result.replaceChildren();result.append(node("div","guest-result-header","Vishn AI / INITIAL OPERATIONAL ASSET"),node("h2",null,asset.type==="customer_renewal_management"?"Customer Renewal Management":"Operational Work Assessment"),node("p","guest-result-lede",interpretation.problem_summary||"A structured starting point based on your reported problem. No business facts have been independently verified."));
   const state=node("div","guest-asset-state");state.append(node("span",null,asset.verificationStatus.toUpperCase()),node("span",null,"VERSION "+asset.version),node("span",null,interpretation.mode==="workers_ai"?"AI INTERPRETATION":"DETERMINISTIC FALLBACK"),node("span",null,"EXPIRES "+new Date(data.session_expires_at).toLocaleTimeString()));result.append(state);
   section(result,"What has been established",["Reported by you: "+request,...(context.value.trim()?["Additional context supplied: "+context.value.trim()]:[]),...(attached.length?["Files read locally, not uploaded: "+attached.map(x=>x.name).join(", ")]:["No source records attached."])]);
   section(result,"What remains unknown",interpretation.missing_information?.length?interpretation.missing_information:["Customer identities and account ownership","Authoritative source records","Owners, deadlines and existing commitments","Business value and actual outcomes"]);
   section(result,"Initial operating scope",interpretation.scope?.length?interpretation.scope:["Create a structured record of the stated process","Keep unknown values empty until supported by evidence","Track evidence gaps and proposed internal follow-through"]);
   section(result,"Proposed internal operations",asset.operations?.length?asset.operations.map(x=>x.description+" · "+x.status.replaceAll("_"," ")):["Collect authorized source records","Validate facts before changing operational state"]);
   if(sourceNotes.length){const notes=node("section","guest-result-section");notes.append(node("h3",null,"Attached notes · local and unverified"));for(const note of sourceNotes)notes.append(node("p","guest-import-preview",note.source+": "+note.content));result.append(notes)}
   if(uploadedRows.length){const preview=node("section","guest-result-section");preview.append(node("h3",null,"Imported rows · local and awaiting verification"));const table=node("div","guest-import-preview");for(const row of uploadedRows.slice(0,8)){const values=Object.entries(row.values).filter(([,v])=>v).map(([k,v])=>k+": "+v).join(" · ");table.append(node("p",null,values||"Empty row"))}preview.append(table);result.append(preview)}
   result.append(node("p","guest-result-boundary","No customer account or private integration was accessed. No message was sent. No external record was changed. The server stores this temporary asset for up to two hours; attached files remain in this browser and are not uploaded."));
   const actions=node("div","guest-result-actions");const exportButton=node("button","button button-gold button-large","Export draft ↓");exportButton.type="button";exportButton.addEventListener("click",()=>{const blob=new Blob([JSON.stringify(asset,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const link=node("a");link.href=url;link.download="nodus-"+asset.type+"-draft.json";link.click();URL.revokeObjectURL(url)});actions.append(exportButton);const access=node("a","button button-secondary","Request secure workspace access ↗");access.href="/signup";actions.append(access);const revise=node("button","button button-secondary","Revise request");revise.type="button";revise.addEventListener("click",()=>{objective.focus();result.scrollIntoView({behavior:"smooth",block:"start"})});actions.append(revise);result.append(actions);result.scrollIntoView({behavior:"smooth",block:"start"});
  }catch(error){result.replaceChildren(node("p","guest-result-boundary",error.message+" Your input remains in this browser. Try again later."))}
  finally{if(submit){submit.disabled=false;submit.textContent="Use Vishn ↗"}}
 });
}
})();