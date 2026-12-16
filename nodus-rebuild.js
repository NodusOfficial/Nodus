(()=>{"use strict";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const menu=$(".menu-toggle"),mobile=$(".mobile-nav");
if(menu&&mobile){menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";menu.setAttribute("aria-expanded",String(open));mobile.hidden=!open});mobile.addEventListener("click",e=>{if(e.target.closest("a")){mobile.hidden=true;menu.setAttribute("aria-expanded","false")}})}
const viewData={
briefing:{label:"OPERATING BRIEF",title:"Good morning. Here is what matters.",subtitle:"A clear view of the commitments, risks and opportunities shaping your business.",panel:"What needs you now"},
commitments:{label:"COMMITMENTS",title:"Every promise has a place.",subtitle:"Track ownership, deadlines, evidence and business impact.",panel:"Commitments requiring attention"},
opportunities:{label:"OPPORTUNITIES",title:"See where momentum is building.",subtitle:"Signals, buying intent and the next meaningful step.",panel:"Opportunities to advance"},
risks:{label:"RISK FINDINGS",title:"Know what could slip.",subtitle:"Risks are ranked by evidence, urgency and potential impact.",panel:"Open risk findings"},
customers:{label:"CUSTOMERS",title:"Understand the relationship, not just the record.",subtitle:"Customer history, open commitments and current context.",panel:"Customer signals"},
projects:{label:"PROJECTS",title:"See the work behind the outcome.",subtitle:"Dependencies, milestones and commitments in one context.",panel:"Projects needing attention"},
memory:{label:"BUSINESS MEMORY",title:"Context that compounds.",subtitle:"Decisions, evidence and lessons remain connected over time.",panel:"Recent business memory"},
insights:{label:"INSIGHTS & REPORTS",title:"Patterns worth acting on.",subtitle:"Daily changes and weekly intelligence, grounded in business evidence.",panel:"Latest intelligence"},
activity:{label:"OPERATIONS FEED",title:"The business, as it changes.",subtitle:"A chronological record of signals, decisions and verified work.",panel:"Recent business movement"}
};
$$(".side-link").forEach(button=>button.addEventListener("click",()=>{$$(".side-link").forEach(x=>x.classList.toggle("active",x===button));const d=viewData[button.dataset.view];if(!d)return;$("#view-label").textContent=d.label;$("#view-title").textContent=d.title;$("#view-subtitle").textContent=d.subtitle;$("#panel-title").textContent=d.panel;}));
const thread=$("#assistant-thread"),prompt=$("#assistant-prompt");
const replies=[
"Here is the evidence trail. I would separate confirmed facts from assumptions, then check whether the owner and deadline are still current.",
"The next useful step is to confirm the missing owner, review the latest customer evidence and prepare a recovery brief for human approval.",
"I can prepare that analysis from the connected records. I will show the sources and flag any missing information rather than fill gaps with guesses."
];
function addMessage(kind,label,text){const node=document.createElement("div");node.className=kind;const small=document.createElement("small");small.textContent=label;const p=document.createElement("p");p.textContent=text;node.append(small,p);if(kind==="assistant-message"){const src=document.createElement("div");src.className="message-source";src.textContent="Illustrative response · Sample workspace";node.append(src)}thread.append(node);thread.scrollTop=thread.scrollHeight}
function sendQuestion(q){if(!q||!q.trim())return;addMessage("human-message","",q.trim());const reply=replies[Math.floor(Math.random()*replies.length)];window.setTimeout(()=>addMessage("assistant-message","NODUS · SAMPLE RESPONSE",reply),450)}
$$("[data-question]").forEach(b=>b.addEventListener("click",()=>sendQuestion(b.dataset.question)));
$("#assistant-form")?.addEventListener("submit",e=>{e.preventDefault();sendQuestion(prompt.value);prompt.value=""});
const io=("IntersectionObserver"in window)?new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add("visible");io.unobserve(e.target)}}),{threshold:.12}):null;
if(io)$$(".section-intro,.product-window,.system-flow,.output-grid,.trust-grid").forEach(x=>{x.classList.add("reveal");io.observe(x)});
if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&window.matchMedia("(pointer:fine)").matches){$$(".output-grid article,.flow-step,.brief-panel").forEach(el=>{el.addEventListener("pointermove",e=>{const r=el.getBoundingClientRect();el.style.setProperty("--x",e.clientX-r.left+"px");el.style.setProperty("--y",e.clientY-r.top+"px")})})}
})();