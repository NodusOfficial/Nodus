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
 "Activity gaps":"Find records with overdue follow-ups",
 "Overdue follow-ups":"Review overdue follow-ups and missing next steps",
 "Account review":"Review account records"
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
 ["Verify activity record","No qualifying customer interaction is recorded in this example. Check whether contact occurred outside the source system before deciding on outreach."],
 ["Record the next action","The next action is missing from the supplied record. Verify the current status and enter a specific internal next step."],
 ["Review qualification fields","The buying role is not recorded. Treat it as missing information, not proof of disqualification."]
];
const bindSignals=(root=document)=>$$("[data-signal]",root).forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-signal]",root).forEach(x=>x.classList.toggle("active",x===btn));
 const item=signalData[Number(btn.dataset.signal)]||signalData[0];
 const title=$("#recommendation-title"),copy=$("#recommendation-copy");
 if(title)title.textContent=item[0];if(copy)copy.textContent=item[1];
}));
bindSignals();
const consoleViews={
 overview:{label:"OPERATIONAL REVIEW",title:"Where should the operator look?",rows:[["Northstar Distributors","No customer interaction recorded in 9 days","$84K","Review"],["Meridian Retail Group","Next action not recorded","$52K","Review"],["Eastern Supply Co.","Buying role not recorded","$37K","Data gap"]]},
 signals:{label:"SIGNAL INSPECTOR",title:"Recorded exceptions to inspect.",rows:[["Northstar Distributors","No customer interaction date in 9 days","$84K","Review"],["Meridian Retail Group","Next action missing from record","$52K","Review"],["Eastern Supply Co.","Buying role missing from record","$37K","Data gap"]]},
 actions:{label:"INTERNAL TASK REGISTER",title:"Review internal tasks and due dates.",rows:[["Verify Northstar activity record","Internal review · Due today","HIGH","Open"],["Record Meridian next action","Internal review · Due tomorrow","MED","Open"],["Review Eastern qualification fields","Internal review · Due Friday","MED","Open"]]},
 accounts:{label:"ACCOUNT CONTEXT",title:"Recorded context in one workspace.",rows:[["Northstar Distributors","Proposal · No interaction date recorded","$84K","Review"],["Meridian Retail Group","Decision pending · Next action missing","$52K","Review"],["Eastern Supply Co.","Qualification · Buying role not recorded","$37K","Data gap"]]}
};
$$("[data-console-tab]").forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-console-tab]").forEach(x=>{x.classList.toggle("active",x===btn);x.setAttribute("aria-selected",String(x===btn))});
 const view=consoleViews[btn.dataset.consoleTab];if(!view)return;
 const body=$("#console-body"),list=body?.querySelector(".signal-list");if(!body||!list)return;
 const label=body.querySelector(".micro-label"),heading=body.querySelector("h3");
 if(label)label.textContent=view.label;if(heading)heading.textContent=view.title;
 list.innerHTML=view.rows.map((row,i)=>'<button class="signal-row'+(i===0?' active':'')+'" data-signal="'+i+'"><span class="signal-no">0'+(i+1)+'</span><span class="signal-name"><b>'+row[0]+'</b><small>'+row[1]+'</small></span><b class="signal-value">'+row[2]+'</b><span class="signal-tag '+(i===0?'risk':i===1?'watch':'new')+'">'+row[3]+'</span><span class="signal-arrow">↗</span></button>').join("");
 const rec=btn.dataset.consoleTab==="actions"?["Review the internal task","The task register is illustrative. Review the task and record the next step in the customer workspace."]:btn.dataset.consoleTab==="accounts"?["Review account record","Use the customer workspace to inspect recorded fields and preserve the next internal action."]:btn.dataset.consoleTab==="signals"?["Inspect the operational exception","Review the evidence before accepting a recommendation."]:signalData[0];
 const rt=$("#recommendation-title"),rc=$("#recommendation-copy");if(rt)rt.textContent=rec[0];if(rc)rc.textContent=rec[1];
 bindSignals(body);
}));
const featureData={
 context:["BUSINESS MEMORY / CONTEXT","A business context that persists.","NODUS brings together customer history, pipeline records, commitments and workspace rules. The operator can review the available evidence without treating missing fields as facts.","context = records + history + rules"],
 signals:["SIGNAL ENGINE / DETECTION","Find the exceptions that matter.","The system looks for overdue follow-ups, missing next steps, missing contact history and inconsistent pipeline fields. A signal is a reason to inspect—not proof of buyer intent.","signal = recorded evidence + rule + threshold"],
 decisions:["DECISION SUPPORT / PRIORITY","Explain why a record needs review.","Recommendations connect an operational issue to its evidence, urgency and a suggested internal review step. The operator can inspect the basis before accepting the work.","priority = observed exception + configured threshold + stage context"],
 execution:["SUPERVISED INTERNAL WORK / CONTROL","Keep authority with the business.","NODUS creates and tracks internal tasks within the workspace. Employee assignment, notifications and customer-facing communication are not enabled.","task = verified finding + internal task + operator review"]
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