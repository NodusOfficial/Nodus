(()=>{"use strict";
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine=window.matchMedia("(hover:hover) and (pointer:fine)").matches;
const root=document.documentElement;
const header=document.querySelector(".site-header");
let queued=false;
const update=()=>{header?.classList.toggle("scrolled",window.scrollY>12);queued=false};
window.addEventListener("scroll",()=>{if(!queued){queued=true;requestAnimationFrame(update)}},{passive:true});
update();
const candidates=[...document.querySelectorAll("main > section, main > .page-hero, main > .section, .closing-cta")];
if(!reduce&&"IntersectionObserver"in window){
 root.classList.add("premium-motion-ready");
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.isIntersecting){entry.target.classList.add("premium-reveal");entry.target.classList.add("is-visible");observer.unobserve(entry.target)}
 }),{threshold:.07,rootMargin:"0px 0px -36px 0px"});
 candidates.forEach((el,i)=>{el.classList.add("premium-reveal");el.style.setProperty("--reveal-index",String(Math.min(i,5)));observer.observe(el)});
}else candidates.forEach(el=>el.classList.add("premium-reveal","is-visible"));
if(!reduce&&"startViewTransition"in document){
 document.addEventListener("click",event=>{
  const link=event.target.closest("a[href]");
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target||link.hasAttribute("download"))return;
  const url=new URL(link.href,location.href);
  if(url.origin!==location.origin||url.pathname===location.pathname&&url.hash)return;
  // Native navigation owns history; view transitions are progressively enhanced by CSS.
 });
}
if(fine&&!reduce){
 document.querySelectorAll(".signal-card,.content-card,.feature-card").forEach(el=>{
  el.addEventListener("pointermove",event=>{
   const rect=el.getBoundingClientRect();
   el.style.setProperty("--pointer-x",((event.clientX-rect.left)/rect.width*100).toFixed(1)+"%");
   el.style.setProperty("--pointer-y",((event.clientY-rect.top)/rect.height*100).toFixed(1)+"%");
  },{passive:true});
 });
}
})();