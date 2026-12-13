(()=>{"use strict";
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine=window.matchMedia("(hover:hover) and (pointer:fine)").matches;
const root=document.body;
const progress=document.createElement("div");progress.className="sc-progress";progress.innerHTML="<i></i>";root.append(progress);
const bar=progress.firstElementChild;
const transition=document.createElement("div");transition.className="sc-transition";root.append(transition);
let scrollQueued=false;
const updateScroll=()=>{const max=document.documentElement.scrollHeight-innerHeight;bar.style.transform="scaleX("+ (max>0?scrollY/max:0)+")";document.querySelector(".site-header")?.classList.toggle("sc-scrolled",scrollY>12);scrollQueued=false};
addEventListener("scroll",()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(updateScroll)}},{passive:true});addEventListener("resize",updateScroll,{passive:true});updateScroll();
if(!reduce&&"IntersectionObserver"in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}}),{threshold:.09,rootMargin:"0px 0px -48px 0px"});document.querySelectorAll(".section,.closing-cta").forEach(el=>observer.observe(el))}
if(fine&&!reduce){
 const cursor=document.createElement("div");cursor.className="sc-cursor";root.append(cursor);root.classList.add("sc-pointer-ready");
 let x=innerWidth/2,y=innerHeight/2,raf=0;
 addEventListener("pointermove",e=>{x=e.clientX;y=e.clientY;if(!raf)raf=requestAnimationFrame(()=>{cursor.style.transform="translate3d("+x+"px,"+y+"px,0) translate(-50%,-50%)";cursor.classList.add("is-visible");raf=0})},{passive:true});
 document.querySelectorAll("a,button,[role=button],.cap-card,.usecase-grid article").forEach(el=>{el.addEventListener("pointerenter",()=>cursor.classList.add("is-active"));el.addEventListener("pointerleave",()=>cursor.classList.remove("is-active"))});
 const word=document.querySelector("[data-pointer-word]");if(word){const letters=[...word.querySelectorAll("[data-char]")];word.addEventListener("pointermove",e=>{const r=word.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;letters.forEach((letter,i)=>{const b=letter.getBoundingClientRect(),cx=b.left-r.left+b.width/2,cy=b.top-r.top+b.height/2,dx=cx-px,dy=cy-py,d=Math.hypot(dx,dy),force=Math.max(0,1-d/210);letter.style.transform="translate3d("+(-dx*force*.12)+"px,"+(-dy*force*.16)+"px,0) rotate("+((i%2?1:-1)*force*2.4)+"deg)"})});word.addEventListener("pointerleave",()=>letters.forEach(letter=>letter.style.transform="translate3d(0,0,0) rotate(0deg)"))}
}
if(!reduce){
 document.querySelectorAll('a[href]').forEach(link=>{const href=link.getAttribute("href");if(!href||href.startsWith("#")||href.startsWith("mailto:")||href.startsWith("tel:")||link.target==="_blank"||link.hasAttribute("download"))return;let url;try{url=new URL(href,location.href)}catch{return}if(url.origin!==location.origin)return;link.addEventListener("click",e=>{if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();transition.classList.add("is-leaving");setTimeout(()=>location.href=url.href,390)})});
}
addEventListener("pageshow",()=>{transition.classList.remove("is-leaving");transition.classList.add("is-entering");requestAnimationFrame(()=>requestAnimationFrame(()=>transition.classList.remove("is-entering")))});
})();