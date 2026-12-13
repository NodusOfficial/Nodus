(()=>{"use strict";
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine=window.matchMedia("(hover:hover) and (pointer:fine)").matches;
const root=document.body;
const progress=document.createElement("div");progress.className="sc-progress";progress.innerHTML="<i></i>";root.append(progress);
const bar=progress.firstElementChild;
let scrollQueued=false;
const updateScroll=()=>{const max=document.documentElement.scrollHeight-innerHeight;bar.style.transform="scaleX("+(max>0?scrollY/max:0)+")";document.querySelector(".site-header")?.classList.toggle("sc-scrolled",scrollY>12);scrollQueued=false};
addEventListener("scroll",()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(updateScroll)}},{passive:true});addEventListener("resize",updateScroll,{passive:true});updateScroll();
if(!reduce&&"IntersectionObserver"in window){root.classList.add("js-motion");const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}}),{threshold:.09,rootMargin:"0px 0px -48px 0px"});document.querySelectorAll(".section,.closing-cta").forEach(el=>observer.observe(el))}
if(!reduce){
 addEventListener("pageswap",e=>{const a=e.activation;if(a?.entry&&a?.from)document.documentElement.dataset.nav=a.navigationType==="traverse"&&a.entry.index<a.from.index?"back":"forward"});
 addEventListener("pagereveal",()=>{const a=window.navigation?.activation;if(a?.entry&&a?.from)document.documentElement.dataset.nav=a.navigationType==="traverse"&&a.entry.index<a.from.index?"back":"forward"});
}
if(fine&&!reduce){
 const cursor=document.createElement("div");cursor.className="sc-cursor";root.append(cursor);root.classList.add("sc-pointer-ready");
 let x=innerWidth/2,y=innerHeight/2,raf=0;
 addEventListener("pointermove",e=>{x=e.clientX;y=e.clientY;if(!raf)raf=requestAnimationFrame(()=>{cursor.style.transform="translate3d("+x+"px,"+y+"px,0) translate(-50%,-50%)";cursor.classList.add("is-visible");raf=0})},{passive:true});
 document.querySelectorAll("a,button,[role=button],.cap-card,.usecase-grid article").forEach(el=>{el.addEventListener("pointerenter",()=>cursor.classList.add("is-active"));el.addEventListener("pointerleave",()=>cursor.classList.remove("is-active"))});
}
const canvas=document.querySelector(".footer-signature-canvas");
if(canvas){
 const ctx=canvas.getContext("2d",{alpha:true}),mask=document.createElement("canvas"),mctx=mask.getContext("2d",{willReadFrequently:true});
 let w=0,h=0,dpr=1,points=[],pointer={x:-1e4,y:-1e4,active:false},frame=0;
 const glyphs="NODUS·+*";
 function resize(){
  const rect=canvas.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  mask.width=Math.round(w);mask.height=Math.round(h);mctx.clearRect(0,0,w,h);
  const size=Math.min(h*.58,w*.19,230);mctx.fillStyle="#fff";mctx.textAlign="center";mctx.textBaseline="middle";mctx.font="750 "+size+"px Inter,Arial,sans-serif";mctx.fillText("NODUS",w/2,h*.47);
  const data=mctx.getImageData(0,0,Math.ceil(w),Math.ceil(h)).data;points=[];const step=w<600?7:9;
  for(let y=12;y<h-35;y+=step)for(let x=0;x<w;x+=step){const i=(Math.floor(y)*Math.ceil(w)+Math.floor(x))*4;if(data[i+3]>100)points.push({x,y,g:glyphs[(Math.floor(x/step)+Math.floor(y/step)*3)%glyphs.length],vx:0,vy:0})}
  draw();
 }
 function draw(){
  ctx.clearRect(0,0,w,h);ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="500 9px 'DM Mono',monospace";
  for(const p of points){
   let dx=0,dy=0;if(pointer.active){const ax=p.x-pointer.x,ay=p.y-pointer.y,dist=Math.hypot(ax,ay)||1,r=145,force=Math.max(0,1-dist/r);dx=ax/dist*force*34;dy=ay/dist*force*34}
   p.vx+=(dx-p.vx)*.16;p.vy+=(dy-p.vy)*.16;
   const force=Math.min(1,Math.hypot(p.vx,p.vy)/30);ctx.globalAlpha=.22+force*.58;ctx.fillStyle=force>.16?"#e0cfaa":"#a99b7b";ctx.fillText(p.g,p.x+p.vx,p.y+p.vy);
  }
  ctx.globalAlpha=1;
  if(pointer.active)frame=requestAnimationFrame(draw);else{cancelAnimationFrame(frame);frame=0}
 }
 canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect();pointer={x:e.clientX-r.left,y:e.clientY-r.top,active:true};if(!frame)frame=requestAnimationFrame(draw)});
 canvas.addEventListener("pointerleave",()=>{pointer.active=false;if(!frame)frame=requestAnimationFrame(draw);else{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}});
 if("ResizeObserver"in window)new ResizeObserver(resize).observe(canvas);else addEventListener("resize",resize,{passive:true});resize();
}
})();