(()=>{"use strict";
const $=(s,r=document)=>r.querySelector(s);
const menu=$("[data-menu],.mobile-toggle"),nav=$("[data-nav]");
if(menu&&nav){menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";menu.setAttribute("aria-expanded",String(open));nav.hidden=!open});nav.addEventListener("click",e=>{if(e.target.closest("a")){nav.hidden=true;menu.setAttribute("aria-expanded","false")}})}
const signalCopy={followup:"The customer, commitment, evidence, owner and next action return to one operating view.",proposal:"The proposal deadline becomes a tracked commitment, linked to the opportunity, owner and dependencies.",renewal:"The renewal is connected to customer context, known risks, recovery ownership and the next review.",delivery:"The blocked dependency is linked to the affected commitment, revised deadline and required decision."};
document.querySelectorAll("[data-signal]").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll("[data-signal]").forEach(x=>x.classList.toggle("active",x===btn));const out=$("#signal-result");if(out)out.textContent=signalCopy[btn.dataset.signal]||signalCopy.followup}));

const build=$("#nodus-reality-build"),description=$("#nodus-business-description"),preview=$("#nodus-reality-result");
const realityHandoffKey="nodus_reality_handoff_v1";let latestRealityPreview=null;
const make=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=String(text);return node};
const renderAsset=(root,title,items,emptyText,fields)=>{
 const section=make("section","nx-reality-asset");section.append(make("h3",null,title));
 if(!items.length){section.append(make("p","nx-reality-empty",emptyText));root.append(section);return}
 const list=make("div","nx-reality-items");
 for(const item of items){const card=make("article","nx-reality-item");card.append(make("b",null,item.title||item.risk||item.action||item.name||"Recorded item"));
  for(const field of fields){if(item[field])card.append(make("p","nx-reality-field",field.replaceAll("_"," ")+": "+item[field]))}
  card.append(make("blockquote","nx-reality-source","Source: “"+item.source_quote+"”"));
  card.append(make("small","nx-reality-status","PROVISIONAL · SOURCE-QUOTED · UNVERIFIED"));
  list.append(card)}
 section.append(list);root.append(section);
};
if(build&&description&&preview){
 build.addEventListener("click",async()=>{
  const value=description.value.trim();
  if(value.length<30){preview.replaceChildren(make("p","nx-reality-error","Add at least 30 characters of business context."));description.focus();return}
  build.disabled=true;build.textContent="Constructing reality…";latestRealityPreview=null;try{sessionStorage.removeItem(realityHandoffKey)}catch{}preview.replaceChildren(make("p","nx-reality-loading","NODUS is extracting only claims that can be traced to your description."));
  try{
   const response=await fetch("/api/reality/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({description:value})});
   const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Reality construction failed.");
   const summary=make("div","nx-reality-summary");summary.append(make("h3",null,"Initial business reality"),make("p",null,data.business_summary),make("small","nx-reality-status","PROVISIONAL · NOT SAVED · NOT VERIFIED"));preview.replaceChildren(summary);
   const counts=make("div","nx-reality-counts");
   for(const [label,count] of [["Quoted source items",data.evidence_status.visitor_supplied_quotes],["Unquoted claims rejected",data.evidence_status.rejected_unquoted_claims],["Contradictions","Not checked"]]){const metric=make("div","nx-reality-count");metric.append(make("small",null,label),make("b",null,count));counts.append(metric)}
   preview.append(counts);
   latestRealityPreview=data;const assets=data.assets||{};
   renderAsset(preview,"Reality Map",assets.reality_facts||[],"No directly quoted entities or relationships were identified.",["entity_type","relationship"]);
   renderAsset(preview,"Commitment Map",assets.commitment_map||[],"No explicit, source-backed commitments were identified. Add customer, owner and deadline details if they exist.",["customer","owner","deadline"]);
   renderAsset(preview,"Revenue Map",assets.revenue_map||[],"No source-backed revenue entries were identified. No revenue has been assumed.",["amount","currency","stage"]);
   renderAsset(preview,"Risk Register",assets.risk_register||[],"No risks could be tied to a direct source quote.",["impact"]);
   renderAsset(preview,"Execution Queue",assets.execution_queue||[],"No proposed actions could be tied to a direct source quote.",["reason"]);
   if(data.missing_information?.length){const missing=make("section","nx-reality-missing");missing.append(make("h3",null,"Missing information"));const ul=make("ul");for(const item of data.missing_information)ul.append(make("li",null,item));missing.append(ul);preview.append(missing)}
   preview.append(make("p","nx-reality-notice",data.notice));
   const transferNote=make("p","nx-reality-notice","To continue, NODUS will retain only these structured assets and quoted excerpts in this browser session until workspace setup finishes. Your original description is not retained. Nothing is sent to the workspace until you continue.");const actions=make("div","nx-reality-actions");const signup=make("button","nx-cta","Continue with these assets ↗");signup.type="button";signup.addEventListener("click",()=>{if(!latestRealityPreview){preview.replaceChildren(make("p","nx-reality-error","Build the reality preview again before continuing."));return;}try{const handoff={version:1,handoff_id:crypto.randomUUID(),generated_at:latestRealityPreview.generated_at,suggested_business_type:latestRealityPreview.suggested_business_type||null,business_type_source_quote:latestRealityPreview.business_type_source_quote||null,assets:latestRealityPreview.assets,missing_information:latestRealityPreview.missing_information,evidence_status:latestRealityPreview.evidence_status};sessionStorage.setItem(realityHandoffKey,JSON.stringify(handoff));location.href="/access?intent=reality";}catch(error){preview.append(make("p","nx-reality-error","This browser could not retain the provisional structure for transfer. Enable session storage and try again."));}});const retry=make("button","nx-quiet-button","Revise description");retry.type="button";retry.addEventListener("click",()=>description.focus());actions.append(signup,retry);preview.append(transferNote,actions);
  }catch(error){preview.replaceChildren(make("p","nx-reality-error",error.message))}
  finally{build.disabled=false;build.textContent="Construct business reality ↗"}
 });
}
})();
