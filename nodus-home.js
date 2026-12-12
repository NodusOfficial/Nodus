(()=>{
"use strict";
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>[...root.querySelectorAll(s)];
const closeMenus=()=>$$(".nav-trigger").forEach(btn=>{
 btn.setAttribute("aria-expanded","false");
 const panel=$("#"+btn.getAttribute("aria-controls"));
 if(panel)panel.hidden=true;
});
$$(".nav-trigger").forEach(btn=>btn.addEventListener("click",()=>{
 const panel=$("#"+btn.getAttribute("aria-controls"));
 const opening=btn.getAttribute("aria-expanded")!=="true";
 closeMenus();
 btn.setAttribute("aria-expanded",String(opening));
 if(panel)panel.hidden=!opening;
}));
document.addEventListener("click",e=>{if(!e.target.closest(".nav-disclosure"))closeMenus()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenus()});
const mobile=$(".mobile-toggle"),mobileNav=$(".mobile-nav");
if(mobile&&mobileNav){
 mobile.addEventListener("click",()=>{
  const open=mobile.getAttribute("aria-expanded")!=="true";
  mobile.setAttribute("aria-expanded",String(open));
  mobile.setAttribute("aria-label",open?"Close navigation":"Open navigation");
  mobileNav.hidden=!open;
 });
 $$("a",mobileNav).forEach(a=>a.addEventListener("click",()=>{
  mobile.setAttribute("aria-expanded","false");mobile.setAttribute("aria-label","Open navigation");mobileNav.hidden=true;
 }));
}
const command=$("#nodus-command"),result=$("#nodus-result");
const presets={
 "Pipeline risk":"Find the opportunities losing momentum",
 "Follow-up gaps":"Show follow-ups that need an owner",
 "Account priorities":"Summarise the highest-value accounts"
};
$$("[data-command]").forEach(btn=>btn.addEventListener("click",()=>{
 if(command){command.value=btn.dataset.command||presets[btn.textContent.trim()]||"";command.focus()}
}));
const run=()=>{
 if(!result)return;
 result.hidden=false;
 const label=$(".result-head span",result);
 if(label)label.innerHTML="<i></i> ILLUSTRATIVE ANALYSIS";
 result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"nearest"});
};
$("#nodus-run")?.addEventListener("click",run);
command?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();run()}});
const signalData=[
 ["Re-open the conversation","High value and 9 days inactive. Confirm the decision timeline and agree on a specific next step."],
 ["Confirm the decision path","The next step is unconfirmed. Ask who is involved in the decision and agree on a dated review."],
 ["Complete qualification","The decision-maker is unknown. Identify the buying role and verify fit before advancing the opportunity."]
];
const bindSignals=(root=document)=>$$("[data-signal]",root).forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-signal]",root).forEach(x=>x.classList.toggle("active",x===btn));
 const item=signalData[Number(btn.dataset.signal)]||signalData[0];
 const title=$("#recommendation-title"),copy=$("#recommendation-copy");
 if(title)title.textContent=item[0];if(copy)copy.textContent=item[1];
}));
bindSignals();
const consoleViews={
 overview:{label:"PRIORITY QUEUE",title:"Where should the team move?",rows:[["Northstar Distributors","Proposal sent · No response in 9 days","$84K","At risk"],["Meridian Retail Group","Decision pending · Next step unconfirmed","$52K","Watch"],["Eastern Supply Co.","Qualification · Decision-maker unknown","$37K","Qualify"]]},
 signals:{label:"SIGNAL INSPECTOR",title:"Four signals need review.",rows:[["Northstar Distributors","High value · Inactive for 9 days","$84K","At risk"],["Meridian Retail Group","Decision path not recorded","$52K","Watch"],["Eastern Supply Co.","Buying role not identified","$37K","Qualify"]]},
 actions:{label:"ACTION REGISTER",title:"Work with an owner and a due date.",rows:[["Confirm Northstar decision date","Owner: Sales lead · Due today","HIGH","Due"],["Prepare Meridian review","Owner: Account team · Due tomorrow","MED","Open"],["Complete Eastern qualification","Owner: Sales lead · Due Friday","MED","Open"]]},
 accounts:{label:"ACCOUNT CONTEXT",title:"Relationships need shared context.",rows:[["Northstar Distributors","Proposal · Last activity 9 days ago","$84K","Active"],["Meridian Retail Group","Decision pending · 3 contacts","$52K","Active"],["Eastern Supply Co.","Qualification · 1 contact","$37K","New"]]}
};
$$("[data-console-tab]").forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-console-tab]").forEach(x=>{x.classList.toggle("active",x===btn);x.setAttribute("aria-selected",String(x===btn))});
 const view=consoleViews[btn.dataset.consoleTab];if(!view)return;
 const body=$("#console-body"),list=body?.querySelector(".signal-list");if(!body||!list)return;
 const label=body.querySelector(".micro-label"),heading=body.querySelector("h3");
 if(label)label.textContent=view.label;if(heading)heading.textContent=view.title;
 list.innerHTML=view.rows.map((row,i)=>'<button class="signal-row'+(i===0?' active':'')+'" data-signal="'+i+'"><span class="signal-no">0'+(i+1)+'</span><span class="signal-name"><b>'+row[0]+'</b><small>'+row[1]+'</small></span><b class="signal-value">'+row[2]+'</b><span class="signal-tag '+(i===0?'risk':i===1?'watch':'new')+'">'+row[3]+'</span><span class="signal-arrow">↗</span></button>').join("");
 const rec=btn.dataset.consoleTab==="actions"?["Review and confirm ownership","The action register is illustrative. Confirm the owner and due date in the customer workspace."]:btn.dataset.consoleTab==="accounts"?["Review account context","Use the customer workspace to inspect records and preserve the next commitment."]:btn.dataset.consoleTab==="signals"?["Inspect the highest-priority signal","Review the evidence before accepting a recommendation."]:signalData[0];
 const rt=$("#recommendation-title"),rc=$("#recommendation-copy");if(rt)rt.textContent=rec[0];if(rc)rc.textContent=rec[1];
 bindSignals(body);
}));
const featureData={
 context:["BUSINESS MEMORY / CONTEXT GRAPH","A business context that persists.","NODUS brings together customer history, pipeline records, ownership, commitments and workspace rules. The agent reasons from available evidence instead of starting from zero each time.","context = records + history + rules + ownership"],
 signals:["SIGNAL ENGINE / DETECTION","Find the exceptions that matter.","The system looks for inactivity, missing ownership, overdue follow-ups and inconsistent pipeline evidence. A signal is a reason to inspect—not a claim that an outcome has occurred.","signal = evidence + threshold + business context"],
 decisions:["DECISION SUPPORT / PRIORITY","Explain why the next move matters.","Recommendations connect a commercial issue to its evidence, urgency and likely next step. The operator can inspect the basis before accepting the work.","priority = value × urgency × confidence"],
 execution:["SUPERVISED EXECUTION / CONTROL","Keep authority with the business.","NODUS prepares and tracks internal work within configured permissions. External communications and consequential actions remain gated for human review.","action = recommendation + owner + approval + verification"]
};
$$("[data-feature]").forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-feature]").forEach(x=>{x.classList.toggle("active",x===btn);x.setAttribute("aria-selected",String(x===btn))});
 const d=featureData[btn.dataset.feature];if(!d)return;
 const fields=["#stage-label","#stage-title","#stage-copy","#stage-code"];
 fields.forEach((sel,i)=>{const el=$(sel);if(el)el.textContent=d[i]});
 const visual=$("#feature-visual");if(visual){visual.classList.remove("sc-feature-change");void visual.offsetWidth;visual.classList.add("sc-feature-change")}
}));
const year=$("#year");if(year)year.textContent=String(new Date().getFullYear());
if("IntersectionObserver" in window&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
 document.documentElement.classList.add("js-motion");
 const observer=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}});
 },{threshold:.08,rootMargin:"0px 0px -36px 0px"});
 $$(".section,.closing-cta").forEach(el=>observer.observe(el));
}else $$(".section,.closing-cta").forEach(el=>el.classList.add("is-visible"));
const header=$(".site-header");
let lastY=0,scheduled=false;
if(header&&window.matchMedia("(min-width: 1024px)").matches){
 window.addEventListener("scroll",()=>{
  if(scheduled)return;scheduled=true;
  requestAnimationFrame(()=>{
   const y=window.scrollY;
   header.classList.toggle("sc-scrolled",y>12);
   lastY=y;scheduled=false;
  });
 },{passive:true});
}
})();