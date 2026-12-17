(()=>{"use strict";
const $=s=>document.querySelector(s),input=$("#uno-input"),run=$("#uno-run"),count=$("#uno-count"),state=$("#uno-state");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
input.addEventListener("input",()=>count.textContent=input.value.length.toLocaleString()+" / 12,000");
const pill=(v,red=false)=>'<span class="uno-pill'+(red?' red':'')+'">'+esc(String(v).replaceAll("_"," ").toUpperCase())+'</span>';
function render(d){
 $("#uno-empty").hidden=true;$("#uno-summary").hidden=false;
 $("#uno-summary").innerHTML='<div class="uno-metrics"><div class="uno-metric"><b>'+d.metrics.commitments+'</b><span>COMMITMENTS</span></div><div class="uno-metric"><b>'+d.metrics.overdue+'</b><span>OVERDUE</span></div><div class="uno-metric"><b>'+d.metrics.missing_owners+'</b><span>UNASSIGNED</span></div></div><div class="uno-summary-note">UNO found '+d.metrics.commitments+' explicit commitments in '+d.source.sentence_count+' source sentences. '+d.metrics.missing_deadlines+' commitment(s) lack an explicit deadline. No missing owner or date has been inferred.</div>';
 $("#uno-commitment-count").textContent=d.commitments.length+" RECORDS";
 $("#uno-risk-count").textContent=d.risks.length+" EXCEPTIONS";
 $("#uno-commitments").innerHTML=d.commitments.length?'<table class="uno-table"><thead><tr><th>COMMITMENT / SOURCE</th><th>OWNER</th><th>DEADLINE</th><th>STATUS</th></tr></thead><tbody>'+d.commitments.map(c=>'<tr><td>'+esc(c.title)+'<span class="uno-sub">SOURCE · '+esc(c.source.snippet)+'</span></td><td>'+esc(c.owner||"Unassigned")+'</td><td>'+esc(c.due_date||"Not stated")+'</td><td>'+pill(c.risk.level,c.risk.level==="overdue")+'</td></tr>').join("")+'</tbody></table>':'<div class="uno-ledger-empty">No explicit commitments were detected. This does not prove none exist.</div>';
 $("#uno-risks").innerHTML=d.risks.length?d.risks.map(c=>'<article class="uno-risk"><div class="uno-risk-score">'+c.risk.score+'<small>RISK INDEX</small></div><p><b>'+esc(c.title)+'</b><br>'+esc(c.risk.reason)+'<br><span class="uno-sub">Confidence '+Math.round(c.confidence*100)+'% · '+esc(c.missing_fields.join(", ")||"No required fields missing")+'</span></p></article>').join(""):'<div class="uno-ledger-empty">No exceptions met the current rules. Review the source material for omissions.</div>';
 $("#uno-trace").innerHTML='<ul><li>Split '+d.source.sentence_count+' source sentences; no external retrieval was performed.</li><li>Matched explicit commitment vocabulary; '+d.metrics.commitments+' candidate(s) retained.</li><li>Extracted deadlines, named owners and monetary values only where explicit.</li><li>Scored deadline proximity with deterministic rules; missing fields remain unknown.</li><li>Proposed '+d.actions.length+' internal review action(s). No external action was executed.</li></ul><p style="margin-top:12px;color:#778492">Limitations: '+d.limitations.map(esc).join(" ")+'</p>';
 state.textContent="ANALYSIS COMPLETE";
}
run.addEventListener("click",async()=>{
 const material=input.value.trim();if(!material)return;
 run.disabled=true;state.textContent="PROCESSING";run.firstChild.textContent="UNO is analysing…";
 try{
  const response=await fetch("/api/model-uno/analyse",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({input:material})});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Analysis failed");
  render(data.analysis);
 }catch(error){state.textContent="FAILED";$("#uno-empty").hidden=false;$("#uno-empty").innerHTML="<h2>Analysis not completed.</h2><p>"+esc(error.message)+"</p>";}
 finally{run.disabled=false;run.innerHTML='Analyse business reality <span>↗</span>';}
});
})();