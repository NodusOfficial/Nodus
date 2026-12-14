(()=>{"use strict";
const root=document.documentElement;
if(!document.querySelector(".sc-progress")){const p=document.createElement("div");p.className="sc-progress";p.setAttribute("aria-hidden","true");p.innerHTML="<i></i>";document.body.appendChild(p);}
const bar=document.querySelector(".sc-progress i");let queued=false;
const update=()=>{const max=document.documentElement.scrollHeight-innerHeight;if(bar)bar.style.transform="scaleX("+(max>0?scrollY/max:0)+")";document.querySelector(".site-header")?.classList.toggle("sc-scrolled",scrollY>12);queued=false;};
addEventListener("scroll",()=>{if(!queued){queued=true;requestAnimationFrame(update)}},{passive:true});addEventListener("resize",update,{passive:true});update();
const path=location.pathname.replace(/\/$/,"")||"/";
document.querySelectorAll(".desktop-nav a,.nav-links a,.mobile-nav a").forEach(a=>{try{const u=new URL(a.href,location.origin);if(u.origin===location.origin&&u.pathname.replace(/\/$/,"")===path){a.classList.add("is-current");a.setAttribute("aria-current","page")}}catch{}});
document.querySelectorAll(".mobile-nav a").forEach(a=>a.addEventListener("click",()=>{const nav=document.querySelector(".mobile-nav"),toggle=document.querySelector(".mobile-toggle");if(nav)nav.hidden=true;if(toggle){toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Open navigation")}}));
addEventListener("keydown",e=>{if(e.key==="Escape"){const nav=document.querySelector(".mobile-nav"),toggle=document.querySelector(".mobile-toggle");if(nav)nav.hidden=true;if(toggle){toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Open navigation")}}});
})();