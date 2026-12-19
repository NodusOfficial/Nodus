(()=>{"use strict";
if(window.__nodusMotionLoaded)return;
window.__nodusMotionLoaded=true;
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("motion-ready");
const selectors=[
 ".section-head",".experience",".story-card",".loop-step",".demo-shell",".control-card",
 ".page-hero",".page-layout > *",".content-block",".surface-row",".process-step",
 ".asset-item",".architecture > *",".callout",".contact-grid > *",".micro-form",
 ".micro-result",".micro-boundary-grid > *",".statement",".integrity-grid > *"
].join(",");
const targets=[...document.querySelectorAll(selectors)];
if(!reduce&&"IntersectionObserver"in window){
 const observer=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   entry.target.classList.add("motion-visible");
   observer.unobserve(entry.target);
  });
 },{threshold:.08,rootMargin:"0px 0px -36px 0px"});
 targets.forEach((element,index)=>{
  element.classList.add("motion-reveal");
  const parent=element.parentElement;
  if(parent&&(parent.classList.contains("story-grid")||parent.classList.contains("operating-loop")||parent.classList.contains("control-grid")||parent.classList.contains("micro-boundary-grid"))){
   element.style.setProperty("--motion-delay",Math.min(index%5,4)*55+"ms");
  }
  observer.observe(element);
 });
}else targets.forEach(element=>element.classList.add("motion-visible"));
const bar=document.querySelector(".sc-progress i,.progress i,.progress-line i");
if(bar&&!reduce){
 let queued=false;
 const update=()=>{
  const max=document.documentElement.scrollHeight-window.innerHeight;
  bar.style.transform="scaleX("+(max>0?window.scrollY/max:0)+")";
  queued=false;
 };
 window.addEventListener("scroll",()=>{if(!queued){queued=true;requestAnimationFrame(update)}},{passive:true});
 window.addEventListener("resize",update,{passive:true});
 update();
}
document.querySelectorAll("a[href^='#']").forEach(link=>{
 link.addEventListener("click",event=>{
  const id=link.getAttribute("href").slice(1),target=document.getElementById(id);
  if(!target||reduce)return;
  event.preventDefault();
  target.scrollIntoView({behavior:"smooth",block:"start"});
  history.replaceState(null,"","#"+id);
 });
});
})();