(()=>{"use strict";
const $=s=>document.querySelector(s),form=$("[data-micro-form]"),input=$("[name=input]"),task=$("[name=task]"),submit=$("[data-micro-submit]"),result=$("[data-micro-result]"),empty=$("[data-micro-empty]"),state=$("[data-run-state]"),count=$("[data-char-count]");
const mobile=$("[data-mobile-toggle]"),nav=$("[data-mobile-menu]");
if(mobile&&nav)mobile.addEventListener("click",()=>{const open=mobile.getAttribute("aria-expanded")!=="true";mobile.setAttribute("aria-expanded",String(open));nav.hidden=!open;mobile.textContent=open?"Close":"Menu"});
if(input)input.addEventListener("input",()=>{if(count)count.textContent=input.value.length.toLocaleString()+" / 8,000"});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
form?.addEventListener("submit",async e=>{
 e.preventDefault();const material=input.value.trim();if(!material)return;
 const controller=new AbortController(),started=Date.now(),timeout=setTimeout(()=>controller.abort(),100000);
 submit.disabled=true;submit.textContent="Running task…";state.textContent="RUNNING";empty.hidden=true;result.hidden=false;
 const running=el("div","micro-running","Vishn AI is working: processing your request through live model inference. Larger inputs can take longer; do not resubmit while this request is active.");
 const elapsed=el("p","micro-result-notice","Elapsed: 0 seconds · Your input remains in the form.");
 result.replaceChildren(running,elapsed);
 const clock=setInterval(()=>{elapsed.textContent="Elapsed: "+Math.floor((Date.now()-started)/1000)+" seconds · Your input remains in the form."},1000);
 try{
  const response=await fetch("/api/public/work",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task:task.value,input:material}),signal:controller.signal});
  const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{throw new Error("The service returned an unreadable response (HTTP "+response.status+"). Please retry; your input has been kept.")};
  if(!response.ok||!data.ok)throw new Error((data.error||"The service rejected this task.")+" (HTTP "+response.status+").");
  if(typeof data.result!=="string"||!data.result.trim())throw new Error("The model returned an empty result. Nothing has been marked complete.");
  result.replaceChildren(el("div","micro-result-kicker","Vishn AI / RESULT READY"),el("h2","micro-result-title",task.options[task.selectedIndex].text),el("div","micro-result-text",data.result));
  const meta=el("div","micro-execution-meta");meta.append(el("span",null,"MODEL · "+(data.execution?.model||"NOT REPORTED")),el("span",null,"TIME · "+(data.execution?.duration_ms??Date.now()-started)+" MS"),el("span",null,"PERSISTENCE · NONE"));result.append(meta,el("p","micro-result-notice",data.notice||"This result is for the current session only. It is not saved as business memory."));state.textContent="RESULT READY";
 }catch(error){
  const message=error.name==="AbortError"?"The request exceeded 100 seconds and was stopped. The service did not return a usable result. Try a shorter input or retry later.":error.message||"The request failed before a usable result was returned.";
  result.replaceChildren(el("div","micro-error","TASK NOT COMPLETED"),el("p","micro-result-notice",message),el("p","micro-result-notice","Your original task and input are still in the form. No successful result is being claimed."));
  const retry=el("button","micro-retry","Retry this task");retry.type="button";retry.addEventListener("click",()=>form.requestSubmit());result.append(retry);state.textContent="FAILED";
 }finally{clearTimeout(timeout);clearInterval(clock);submit.disabled=false;submit.textContent="Run task on Vishn AI ↗"}
});
})();