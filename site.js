const byId=id=>document.getElementById(id);
const header=byId("site-header"),menu=byId("menu-toggle"),nav=byId("nav-links");
// Some pages own navigation inline. Bind this controller only when its matching
// container exists; the homepage uses .primary-nav and its own accessible menu handler.
if(menu&&nav){
 menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Close navigation":"Open navigation");});
 nav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{nav.classList.remove("open");menu.setAttribute("aria-expanded","false");}));
}
const fields=["open-deals","overdue-deals","stale-deals","missing-deals"];
const run=byId("run-diagnostic");
function analysePipeline(){
 const values=Object.fromEntries(fields.map(id=>[id,Number(byId(id).value)]));
 const error=byId("diagnostic-error"),result=byId("diagnostic-result");
 const invalid=fields.find(id=>!Number.isInteger(values[id])||values[id]<0||values[id]>100000);
 if(invalid){error.textContent="Enter whole numbers from 0 to 100,000.";result.hidden=true;byId(invalid).focus();return;}
 if(values.overdue+values.stale+values.missing===0){error.textContent="Enter at least one flagged category to generate an action review.";result.hidden=true;return;}
 if(Object.entries(values).some(([key,value])=>key!=="open-deals"&&value>values["open-deals"])){error.textContent="Each flagged category must be less than or equal to open opportunities. Categories may overlap.";result.hidden=true;return;}
 error.textContent="";
 const total=values["open-deals"],sum=values.overdue+values.stale+values.missing;
 const ratio=total?Math.min(100,Math.round(sum/total*100)):0;
 const priorities=[
  {id:"overdue",value:values.overdue,title:"Validate overdue follow-ups",detail:"Confirm the owner, last recorded interaction and whether a follow-up is still appropriate."},
  {id:"stale",value:values.stale,title:"Requalify inactive opportunities",detail:"Check whether each deal is active before changing its priority or forecast treatment."},
  {id:"missing",value:values.missing,title:"Assign a clear next step",detail:"Ask the owner to record one action, one accountable person and a due date."}
 ].filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
 byId("flagged-total").textContent=sum.toLocaleString();
 byId("flagged-share").textContent=ratio+"%";
 byId("first-priority").textContent=priorities[0]?.id==="overdue"?"Follow-ups":priorities[0]?.id==="stale"?"Stale deals":"Next steps";
 const denominator=Math.max(1,sum);
 byId("bar-overdue").style.width=(values.overdue/denominator*100)+"%";
 byId("bar-stale").style.width=(values.stale/denominator*100)+"%";
 byId("bar-missing").style.width=(values.missing/denominator*100)+"%";
 byId("result-actions").innerHTML=priorities.map((p,i)=>'<div class="result-action"><b>0'+(i+1)+'</b><div><strong>'+p.title+'</strong><br>'+p.value+' records · '+p.detail+'</div></div>').join("");
 byId("result-status").textContent=ratio>=35?"PRIORITY REVIEW":"INITIAL REVIEW";
 result.hidden=false;
 result.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"nearest"});
}
run?.addEventListener("click",analysePipeline);
fields.forEach(id=>byId(id)?.addEventListener("keydown",event=>{if(event.key==="Enter")analysePipeline();}));
