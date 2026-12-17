(()=>{"use strict";
const menu=document.querySelector("[data-sv-menu]"),nav=document.querySelector("[data-sv-mobile]");
if(menu&&nav){menu.addEventListener("click",()=>{const open=menu.getAttribute("aria-expanded")!=="true";menu.setAttribute("aria-expanded",String(open));nav.hidden=!open;menu.textContent=open?"Close":"Menu";});nav.addEventListener("click",e=>{if(e.target.closest("a")){nav.hidden=true;menu.setAttribute("aria-expanded","false");menu.textContent="Menu";}});}
const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;
const items=[...document.querySelectorAll(".sv-reveal")];
if(!reduce&&"IntersectionObserver"in window){const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");io.unobserve(entry.target);}}),{threshold:.12});items.forEach(item=>io.observe(item));}else items.forEach(item=>item.classList.add("is-visible"));
const path=location.pathname.replace(/\/$/,"")||"/";
document.querySelectorAll(".sv-nav-links a,.sv-mobile-nav a").forEach(a=>{try{const u=new URL(a.href,location.origin);if(u.origin===location.origin&&u.pathname.replace(/\/$/,"")===path)a.setAttribute("aria-current","page");}catch{}});
})();