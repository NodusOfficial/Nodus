(()=>{"use strict";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const menu=$(".menu-toggle"),nav=$("#site-nav");
if(menu&&nav){
 menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";menu.setAttribute("aria-expanded",String(open));nav.classList.toggle("open",open)});
 nav.addEventListener("click",e=>{if(e.target.closest("a")){nav.classList.remove("open");menu.setAttribute("aria-expanded","false")}});
}
const header=$(".site-header");
const updateHeader=()=>header?.classList.toggle("scrolled",window.scrollY>24);
updateHeader();window.addEventListener("scroll",updateHeader,{passive:true});
if(!reduce&&"IntersectionObserver"in window){
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}}),{threshold:.12,rootMargin:"0px 0px -30px 0px"});
 $$("[data-reveal]").forEach(node=>observer.observe(node));
}else $$("[data-reveal]").forEach(node=>node.classList.add("is-visible"));
const visual=$("[data-tilt]");
if(visual&&!reduce){
 visual.addEventListener("pointermove",event=>{
  const rect=visual.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
  visual.style.setProperty("--mx",(x*9).toFixed(2)+"px");visual.style.setProperty("--my",(y*7).toFixed(2)+"px");
 });
 visual.addEventListener("pointerleave",()=>{visual.style.setProperty("--mx","0px");visual.style.setProperty("--my","0px")});
}
$$("[data-system-tab]").forEach(button=>button.addEventListener("click",()=>{
 const key=button.dataset.systemTab;
 $$("[data-system-tab]").forEach(tab=>{const active=tab===button;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active))});
 $$("[data-system-panel]").forEach(panel=>{const active=panel.dataset.systemPanel===key;panel.hidden=!active;panel.classList.toggle("active",active)});
}));
$$(".gap-card,.asset-card").forEach(card=>{
 card.addEventListener("pointermove",event=>{const rect=card.getBoundingClientRect();card.style.setProperty("--card-x",((event.clientX-rect.left)/rect.width*100)+"%");card.style.setProperty("--card-y",((event.clientY-rect.top)/rect.height*100)+"%")});
});
const input=$("#task-input"),count=$("#char-count");
input?.addEventListener("input",()=>{if(count)count.textContent=input.value.length.toLocaleString()+" / 2,400"});
const form=$("#work-form"),submit=$("#submit-task"),result=$("#task-result"),body=$("#result-body"),state=$("#result-state");
const el=(tag,cls,value)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(value!==undefined)node.textContent=value;return node};
const section=(parent,title,items)=>{if(!Array.isArray(items)||!items.length)return;parent.append(el("h4","asset-section-title",title));const list=el("ul","asset-list");for(const item of items)list.append(el("li","",typeof item==="string"?item:(item.description||item.title||"Review item")));parent.append(list)};
$("#clear-result")?.addEventListener("click",()=>{result.hidden=true;body.replaceChildren()});
form?.addEventListener("submit",async event=>{
 event.preventDefault();
 const objective=input.value.trim(),context=$("#task-context").value.trim(),assetType=$("#task-type").value;
 if(objective.length<12){input.setCustomValidity("Describe the work in at least 12 characters.");input.reportValidity();return}
 input.setCustomValidity("");submit.disabled=true;submit.textContent="Creating assessment…";result.hidden=false;state.textContent="RUNNING";
 body.replaceChildren(el("p","result-text","NODUS is creating a temporary operational asset and checking that it was saved. The initial facts remain unverified."));
 try{
  const response=await fetch("/api/guest/renewal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({objective,context,asset_type:assetType})});
  let data;try{data=await response.json()}catch{throw new Error("The service returned an unreadable response.")};
  if(!response.ok||!data.ok||!data.asset)throw new Error(data.error||"The operational asset could not be created.");
  const asset=data.asset,interpretation=asset.interpretation||{};
  body.replaceChildren(el("h3","",asset.purpose||"Operational assessment"));
  body.append(el("p","result-meta","ASSET "+asset.id+" · STATUS "+String(asset.verificationStatus||"unverified").toUpperCase()+" · EXPIRES "+new Date(data.session_expires_at).toLocaleString()));
  body.append(el("p","result-text",interpretation.problem_summary||"A structured record of the request. No business facts have been independently verified."));
  section(body,"Scope",interpretation.scope);section(body,"Information still required",interpretation.missing_information);section(body,"Initial internal operations",asset.operations);
  body.append(el("p","result-meta","RETENTION · TEMPORARY, TWO HOURS · EXECUTION · NONE · EXTERNAL ACTIONS · NONE"));
  body.append(el("p","result-meta","This is a starting record, not a verified business assessment or evidence of recovered revenue. Use the contact page to scope a persistent, authorised workspace."));
  state.textContent="ASSET CREATED";
 }catch(error){
  body.replaceChildren(el("p","result-error","ASSESSMENT NOT CREATED"),el("p","result-text",error.message),el("p","result-meta","No successful save is being claimed."));state.textContent="FAILED";
 }finally{submit.disabled=false;submit.textContent="Create operational assessment ↗"}
});
})();