(()=>{"use strict";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const menu=$("[data-menu]"),nav=$("[data-nav]");
if(menu&&nav){menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));});$$("a",nav).forEach(a=>a.addEventListener("click",()=>{nav.classList.remove("open");menu.setAttribute("aria-expanded","false");}));}
const sections=$$("main section[id]"),links=$$("[data-nav] a");
if("IntersectionObserver"in window){const spy=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle("is-current",a.getAttribute("href")==="#"+e.target.id));}),{rootMargin:"-25% 0px -65% 0px"});sections.forEach(s=>spy.observe(s));}
const range=$("#observed"),rangeOut=$("#observed-value"),term=$("#term"),evidence=$("#evidence"),run=$("#run-check");
const fmt=n=>"DAY "+n;
function updateRange(){if(rangeOut)rangeOut.textContent=fmt(range.value);}
function test(){const t=Number(term.value),o=Number(range.value),e=evidence.value,delta=o-t;$("#expected-value").textContent="NET "+t;$("#observed-label").textContent=fmt(o);$("#delta-value").textContent=(delta>0?"+":"")+delta+" DAYS";$("#trace-term").textContent=t+" days";$("#trace-payment").textContent=fmt(o);$("#trace-evidence").textContent=e==="complete"?"Complete":e==="partial"?"Partial":"Missing";
let title,description,state,disposition,cls,mark;
if(e!=="complete"){title=e==="partial"?"Governing agreement not supplied":"Insufficient source evidence";description=e==="partial"?"The invoice and payment record are available, but the governing agreement is missing. The rule cannot be substantiated.":"Required source evidence is missing. NODUS should classify this record as unverified, not infer a breach.";state=e==="partial"?"EVIDENCE GAP":"UNVERIFIED";disposition="Unverified";cls="is-pending";mark="?";}
else if(delta>0){title=delta+"-day payment variance";description="The payment was recorded after the agreed term. The supplied sample evidence supports review; no collection or payment action is taken.";state="REVIEW REQUIRED";disposition="Review";cls="";mark="!";}
else{title="Payment within agreed term";description="The observed payment day is on or before the agreed term. This sample passes the timing rule; other obligations may still apply.";state="CONTROL MATCHED";disposition="Matched";cls="is-good";mark="✓";}
const out=$("#rule-output");out.className="rule-output "+cls;$(".output-mark",out).textContent=mark;$("#rule-state").textContent=state;$("#rule-title").textContent=title;$("#rule-description").textContent=description;$("#trace-disposition").textContent=disposition;}
if(range){range.addEventListener("input",updateRange);range.addEventListener("input",()=>{const t=Number(term.value),o=Number(range.value);$("#observed-label").textContent=fmt(o);$("#delta-value").textContent=(o-t>0?"+":"")+(o-t)+" DAYS";$("#trace-payment").textContent=fmt(o);});}
if(run)run.addEventListener("click",test);
if(term)term.addEventListener("change",()=>{const t=Number(term.value),o=Number(range.value);$("#expected-value").textContent="NET "+t;$("#delta-value").textContent=(o-t>0?"+":"")+(o-t)+" DAYS";$("#trace-term").textContent=t+" days";});
if(evidence)evidence.addEventListener("change",()=>{const e=evidence.value;$("#trace-evidence").textContent=e==="complete"?"Complete":e==="partial"?"Partial":"Missing";});
const form=$("#lead-form");
if(form)form.addEventListener("submit",async ev=>{ev.preventDefault();const status=$("[data-form-status]",form),button=$('[type="submit"]',form),payload=Object.fromEntries(new FormData(form).entries());button.disabled=true;status.textContent="Submitting enquiry…";try{const res=await fetch("/api/leads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok)throw new Error(data.error||"Unable to submit the enquiry.");form.reset();status.textContent="Enquiry received. NODUS will review the control requirement.";}catch(err){status.textContent=err.message||"The enquiry service is unavailable. Please try again later.";}finally{button.disabled=false;}});
const year=$("[data-year]");if(year)year.textContent=new Date().getFullYear();
})();