(()=>{
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>[...root.querySelectorAll(s)];
const closeMenus=()=>$$(".nav-trigger").forEach(btn=>{btn.setAttribute("aria-expanded","false");const panel=$("#"+btn.getAttribute("aria-controls"));if(panel)panel.hidden=true;});
$$(".nav-trigger").forEach(btn=>btn.addEventListener("click",()=>{
 const panel=$("#"+btn.getAttribute("aria-controls"));
 const opening=btn.getAttribute("aria-expanded")!=="true";
 closeMenus();
 btn.setAttribute("aria-expanded",String(opening));
 if(panel)panel.hidden=!opening;
}));
document.addEventListener("click",e=>{if(!e.target.closest(".nav-disclosure"))closeMenus();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenus();});
const mobile=$(".mobile-toggle"),mobileNav=$(".mobile-nav");
if(mobile&&mobileNav){mobile.addEventListener("click",()=>{const open=mobile.getAttribute("aria-expanded")!=="true";mobile.setAttribute("aria-expanded",String(open));mobileNav.hidden=!open;});$$("a",mobileNav).forEach(a=>a.addEventListener("click",()=>{mobile.setAttribute("aria-expanded","false");mobileNav.hidden=true;}));}
const signalData=[
 ["Re-open the conversation","High value and 9 days inactive. Confirm the decision timeline and agree on a specific next step."],
 ["Confirm the decision path","The next step is unconfirmed. Ask who is involved in the decision and agree on a dated review."],
 ["Complete qualification","The decision-maker is unknown. Identify the buying role and verify fit before advancing the opportunity."]
];
$$("[data-signal]").forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-signal]").forEach(x=>x.classList.toggle("active",x===btn));
 const item=signalData[Number(btn.dataset.signal)]||signalData[0];
 $("#recommendation-title").textContent=item[0];$("#recommendation-copy").textContent=item[1];
}));
const consoleViews={
 overview:{label:"PRIORITY QUEUE",title:"Where should the team move?",rows:[["Northstar Distributors","Proposal sent · No response in 9 days","₹8.4L","At risk"],["Meridian Retail Group","Decision pending · Next step unconfirmed","₹5.2L","Watch"],["Eastern Supply Co.","Qualification · Decision-maker unknown","₹3.7L","Qualify"]]},
 signals:{label:"SIGNAL INSPECTOR",title:"Four signals need review.",rows:[["Northstar Distributors","High value · Inactive for 9 days","₹8.4L","At risk"],["Meridian Retail Group","Decision path not recorded","₹5.2L","Watch"],["Eastern Supply Co.","Buying role not identified","₹3.7L","Qualify"]]},
 actions:{label:"ACTION REGISTER",title:"Work with an owner and a due date.",rows:[["Confirm Northstar decision date","Owner: Sales lead · Due today","HIGH","Due"],["Prepare Meridian review","Owner: Account team · Due tomorrow","MED","Open"],["Complete Eastern qualification","Owner: Sales lead · Due Friday","MED","Open"]]},
 accounts:{label:"ACCOUNT CONTEXT",title:"Relationships need shared context.",rows:[["Northstar Distributors","Proposal · Last activity 9 days ago","₹8.4L","Active"],["Meridian Retail Group","Decision pending · 3 contacts","₹5.2L","Active"],["Eastern Supply Co.","Qualification · 1 contact","₹3.7L","New"]]}
};
$$("[data-console-tab]").forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-console-tab]").forEach(x=>{x.classList.toggle("active",x===btn);x.setAttribute("aria-selected",String(x===btn));});
 const view=consoleViews[btn.dataset.consoleTab];if(!view)return;
 const body=$("#console-body");const list=body.querySelector(".signal-list");
 body.querySelector(".micro-label").textContent=view.label;body.querySelector("h3").textContent=view.title;
 list.innerHTML=view.rows.map((row,i)=>'<button class="signal-row'+(i===0?' active':'')+'" data-signal="'+i+'"><span class="signal-no">0'+(i+1)+'</span><span class="signal-name"><b>'+row[0]+'</b><small>'+row[1]+'</small></span><b class="signal-value">'+row[2]+'</b><span class="signal-tag '+(i===0?'risk':i===1?'watch':'new')+'">'+row[3]+'</span><span class="signal-arrow">↗</span></button>').join("");
 const rec=btn.dataset.consoleTab==="actions"?["Review and confirm ownership","The action register is illustrative. Confirm the owner and due date in the customer workspace."]:btn.dataset.consoleTab==="accounts"?["Review account context","Use the customer workspace to inspect records and preserve the next commitment."]:btn.dataset.consoleTab==="signals"?["Inspect the highest-priority signal","Review the evidence before accepting a recommendation."]:signalData[0];
 $("#recommendation-title").textContent=rec[0];$("#recommendation-copy").textContent=rec[1];
 $$("[data-signal]",body).forEach(b=>b.addEventListener("click",()=>{$$("[data-signal]",body).forEach(x=>x.classList.toggle("active",x===b));$("#recommendation-title").textContent="Review this signal";$("#recommendation-copy").textContent="This is an illustrative record. Inspect source evidence and confirm the next step in the private workspace."; }));
}));
const featureData={
 context:["BUSINESS MEMORY / CONTEXT GRAPH","A business context that persists.","NODUS brings together customer history, pipeline records, ownership, commitments and workspace rules. The agent reasons from available evidence instead of starting from zero each time.","context = records + history + rules + ownership"],
 signals:["SIGNAL ENGINE / DETECTION","Find the exceptions that matter.","The system looks for inactivity, missing ownership, overdue follow-ups and inconsistent pipeline evidence. A signal is a reason to inspect—not a claim that an outcome has occurred.","signal = evidence + threshold + business context"],
 decisions:["DECISION SUPPORT / PRIORITY","Explain why the next move matters.","Recommendations connect a commercial issue to its evidence, urgency and likely next step. The operator can inspect the basis before accepting the work.","priority = value × urgency × confidence"],
 execution:["SUPERVISED EXECUTION / CONTROL","Keep authority with the business.","NODUS prepares and tracks internal work within configured permissions. External communications and consequential actions remain gated for human review.","action = recommendation + owner + approval + verification"]
};
$$("[data-feature]").forEach(btn=>btn.addEventListener("click",()=>{
 $$("[data-feature]").forEach(x=>{x.classList.toggle("active",x===btn);x.setAttribute("aria-selected",String(x===btn));});
 const d=featureData[btn.dataset.feature];if(!d)return;
 $("#stage-label").textContent=d[0];$("#stage-title").textContent=d[1];$("#stage-copy").textContent=d[2];$("#stage-code").textContent=d[3];
}));
const year=$("#year");if(year)year.textContent=String(new Date().getFullYear());
})();