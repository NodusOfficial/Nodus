(()=>{'use strict';
const root=document.documentElement,btn=document.querySelector('[data-theme-toggle]');
let saved=null;try{saved=localStorage.getItem('nodus-theme')}catch{}
/* Dark is the deliberate NODUS default. Light mode is opt-in, never inferred from OS settings. */
root.dataset.theme=saved==='light'?'light':'dark';
function syncTheme(){if(!btn)return;const light=root.dataset.theme==='light';btn.textContent=light?'☾':'☼';btn.setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');btn.title=btn.getAttribute('aria-label');}
syncTheme();
btn?.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('nodus-theme',root.dataset.theme)}catch{}syncTheme();});
const nav=document.querySelector('.nav'),menu=document.querySelector('.menu-toggle'),links=document.querySelector('.navlinks');
const onScroll=()=>{nav?.classList.toggle('scrolled',scrollY>30);const progress=document.querySelector('[data-reading-progress]');if(progress){const max=document.documentElement.scrollHeight-innerHeight;progress.style.transform='scaleX('+(max>0?scrollY/max:0)+')';}};
addEventListener('scroll',onScroll,{passive:true});onScroll();
menu?.addEventListener('click',()=>{const open=links.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'×':'☰';});
links?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');menu?.setAttribute('aria-expanded','false');if(menu)menu.textContent='☰';}));
const nodes=[...document.querySelectorAll('.reveal')];
if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target)}}),{threshold:.12});nodes.forEach(n=>io.observe(n));}else nodes.forEach(n=>n.classList.add('visible'));
const art=document.querySelector('.hero-art');
if(art&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&matchMedia('(pointer:fine)').matches){let frame=0;addEventListener('pointermove',e=>{if(frame)return;frame=requestAnimationFrame(()=>{const x=(e.clientX/innerWidth-.5)*10,y=(e.clientY/innerHeight-.5)*10;art.style.setProperty('--pointer-x',x+'px');art.style.setProperty('--pointer-y',y+'px');frame=0;});},{passive:true});}
const year=document.querySelector('[data-year]');if(year)year.textContent=new Date().getFullYear();
})();