(() => {
 const menu=document.querySelector(".menu-toggle"),nav=document.querySelector(".main-nav");
 if(menu&&nav){menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Close navigation":"Open navigation");});nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{nav.classList.remove("open");menu.setAttribute("aria-expanded","false");}));}
 document.querySelectorAll(".faq-item button").forEach(button=>button.addEventListener("click",()=>{const open=button.getAttribute("aria-expanded")==="true";button.setAttribute("aria-expanded",String(!open));const answer=button.parentElement.querySelector("[data-answer]");if(answer)answer.hidden=open;}));
 const items=[...document.querySelectorAll(".reveal")];
 if("IntersectionObserver" in window&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("visible");observer.unobserve(entry.target);}}),{threshold:.12});items.forEach(item=>observer.observe(item));}else items.forEach(item=>item.classList.add("visible"));
 const year=document.querySelector("[data-year]");if(year)year.textContent=new Date().getFullYear();
})();