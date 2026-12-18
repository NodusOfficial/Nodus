(()=>{"use strict";const toggle=document.querySelector(".mobile-toggle"),nav=document.getElementById("primary-nav");toggle?.addEventListener("click",()=>{const open=toggle.getAttribute("aria-expanded")==="true";toggle.setAttribute("aria-expanded",String(!open));nav.classList.toggle("open",!open)});nav?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{nav.classList.remove("open");toggle?.setAttribute("aria-expanded","false")}));const tabs=[...document.querySelectorAll("[data-panel]")],panels=[...document.querySelectorAll(".system-panel")];tabs.forEach(t=>t.addEventListener("click",()=>{tabs.forEach(x=>x.setAttribute("aria-selected",String(x===t)));panels.forEach(p=>p.hidden=p.id!=="panel-"+t.dataset.panel)}));if("IntersectionObserver"in window&&!matchMedia("(prefers-reduced-motion: reduce)").matches){const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in-view");io.unobserve(e.target)}}),{threshold:.12});document.querySelectorAll(".reveal").forEach(x=>io.observe(x))}else document.querySelectorAll(".reveal").forEach(x=>x.classList.add("in-view"));})();
(()=>{"use strict";
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if(!reduced&&window.matchMedia("(pointer:fine)").matches){
 let queued=false,x=0,y=0;
 document.addEventListener("pointermove",event=>{
  x=event.clientX;y=event.clientY;
  if(queued)return;queued=true;
  requestAnimationFrame(()=>{document.documentElement.style.setProperty("--pointer-x",x+"px");document.documentElement.style.setProperty("--pointer-y",y+"px");queued=false;});
 },{passive:true});
}
const bar=document.createElement("div");
bar.className="scroll-progress";bar.setAttribute("aria-hidden","true");
document.body.appendChild(bar);
let scrollQueued=false;
const update=()=>{
 const max=document.documentElement.scrollHeight-window.innerHeight;
 const ratio=max>0?window.scrollY/max:0;
 bar.style.transform="scaleX("+Math.max(0,Math.min(1,ratio))+")";
 scrollQueued=false;
};
window.addEventListener("scroll",()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(update);}},{passive:true});
window.addEventListener("resize",update,{passive:true});update();
if(!reduced){
 document.querySelectorAll(".briefing,.truth-card,.commitment-card,.workflow article").forEach(card=>{
  card.addEventListener("pointermove",event=>{
   const rect=card.getBoundingClientRect();
   card.style.setProperty("--card-x",((event.clientX-rect.left)/rect.width*100)+"%");
   card.style.setProperty("--card-y",((event.clientY-rect.top)/rect.height*100)+"%");
  },{passive:true});
 });
}
})();
