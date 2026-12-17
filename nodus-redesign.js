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
 guestForm.addEventListener("submit",event=>{
  event.preventDefault();const request=objective.value.trim();if(!request)return;
  const selected=kind.value,renewal=selected==="renewals"||(selected==="auto"&&/renew|contract end|subscription/i.test(request));
  const type=renewal?"customer_renewal_management":selected==="proposals"?"proposal_follow_through":selected==="delivery"?"delivery_commitment_management":selected==="operations"?"operational_process":"business_work_assessment";
  const uploadedRows=[];
  for(const file of attached.filter(x=>x.name.toLowerCase().endsWith(".csv"))){const rows=csvRows(file.text);if(rows.length>1){const headers=rows[0].map(x=>x.trim().toLowerCase());for(const cells of rows.slice(1,101)){const row={};headers.forEach((h,i)=>{if(h)row[h]=cells[i]?.trim()||null});uploadedRows.push({source:file.name,values:row,verificationStatus:"unverified"})}}}
  const now=new Date().toISOString();const asset={id:crypto.randomUUID(),organizationId:null,type,purpose:renewal?"Establish and maintain an evidence-backed view of customer renewal obligations and follow-through.":"Establish a bounded operational view from the request and available evidence.",state:{customerId:null,contractId:null,renewalDate:null,contractValue:null,commitments:[],verificationStatus:"unverified"},relationships:{customerIds:[],projectIds:[],commitmentIds:[],riskIds:[],outcomeIds:[]},evidenceIds:[],operations:[],maintenancePolicyId:null,history:[{version:1,changedAt:now,reason:"Initial guest draft from user-reported context"}],outcomes:[],version:1,updatedAt:now,verificationStatus:"unverified",reportedObjective:request,reportedContext:context.value.trim()||null,attachedFiles:attached.map(x=>x.name),uploadedRows,retention:"Ephemeral browser memory. Export is local; no server persistence."};
  result.replaceChildren();result.hidden=false;result.append(node("div","guest-result-header", "NODUS / INITIAL OPERATIONAL ASSET"),node("h2",null,renewal?"Customer Renewal Management":"Operational Work Assessment"),node("p","guest-result-lede","A structured starting point built from the information you supplied. It does not invent customers, contracts, dates, values or completed work."));
  const state=node("div","guest-asset-state");state.append(node("span",null,"UNVERIFIED"),node("span",null,"VERSION 1"),node("span",null,uploadedRows.length+" imported rows · not verified"));result.append(state);
  section(result,"What has been established",["Reported by you: "+request,...(context.value.trim()?["Additional context supplied: "+context.value.trim()]:[]),...(attached.length?["Files read locally: "+attached.map(x=>x.name).join(", ")]:["No source records supplied."])]);
  section(result,"What remains unknown",["Customer identities and account ownership","Contract identifiers and authoritative renewal dates","Contract values, currency and renewal terms","Existing renewal commitments, owners and follow-up history","Actual renewal outcomes and evidence"]);
  section(result,"Initial operating scope",renewal?["Maintain one renewal record per customer contract once source evidence is supplied","Reconcile dates and values against authorized records; flag conflicts rather than choosing silently","Track renewal owner, next action, approval and outcome","Prepare internal recovery plans and communication drafts for human review"]:["Identify the business objects, evidence and commitments needed to define this process","Separate user-reported facts from source-verified records","Propose a bounded operational asset before any external action"]);
  if(uploadedRows.length){const preview=node("section","guest-result-section");preview.append(node("h3",null,"Imported rows · awaiting verification"));const table=node("div","guest-import-preview");for(const row of uploadedRows.slice(0,8)){const values=Object.entries(row.values).filter(([,v])=>v).map(([k,v])=>k+": "+v).join(" · ");table.append(node("p",null,values||"Empty row"))}preview.append(table);result.append(preview)}
  const boundary=node("p","guest-result-boundary","No private integration was accessed. No message was sent. No external record was changed. Uploaded text was read locally and is not retained by NODUS.");
  result.append(boundary);
  const actions=node("div","guest-result-actions");const exportButton=node("button","button button-gold button-large","Export draft ↓");exportButton.type="button";exportButton.addEventListener("click",()=>{const blob=new Blob([JSON.stringify(asset,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const link=node("a");link.href=url;link.download="nodus-"+type+"-draft.json";link.click();URL.revokeObjectURL(url)});actions.append(exportButton);const access=node("a","button button-secondary","Request secure workspace access ↗");access.href="/signup";actions.append(access);const revise=node("button","button button-secondary","Refine this asset");revise.type="button";revise.addEventListener("click",()=>{objective.focus();result.scrollIntoView({behavior:"smooth",block:"start"})});actions.append(revise);result.append(actions);
  asset.retention="ephemeral";window.__nodusGuestDraft=asset;result.scrollIntoView({behavior:"smooth",block:"start"});
 });
}
})();