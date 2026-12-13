const $=id=>document.getElementById(id);
let sourceRows=[],lastReport=null,columnMapping={};
export function parseCSV(text){
 const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];if(quoted){if(c==='"'&&n==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===","){row.push(cell);cell="";}else if(c==="\n"){row.push(cell.replace(/\r$/,""));rows.push(row);row=[];cell="";}else cell+=c;}
 if(quoted)throw new Error("The CSV contains an unclosed quoted field.");if(cell.length||row.length){row.push(cell.replace(/\r$/,""));rows.push(row);}return rows.filter(r=>r.some(v=>String(v).trim()!==""));
}
const norm=s=>String(s||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"");
function headerMap(headers){
 const aliases={company:["company","account","organisation","organization","customer","deal","opportunity"],stage:["stage","status","pipeline_stage"],value:["value","deal_value","amount","potential_value"],owner:["owner","assigned_to","salesperson","assignee"],last:["last_contact_date","last_contact","last_activity","last_activity_date","last_contacted_at"],next:["next_step","next_action","action"],follow:["next_follow_up_date","next_followup_date","follow_up_date","next_follow_up_at"],name:["contact_name","name"],currency:["currency"]};
 const out={};for(const [key,names] of Object.entries(aliases)){const i=headers.findIndex(h=>names.includes(norm(h)));if(i>=0)out[key]=i;}return out;
}
const MAP_FIELDS=[["company","Company / deal",true],["stage","Sales stage",true],["last","Last contact date",true],["value","Deal value",false],["owner","Opportunity owner",false],["next","Next step",false],["follow","Next follow-up date",false],["currency","Currency",false]];
function renderMapping(headers){
 const host=$("mapping-fields");if(!host)return;const auto=headerMap(headers);let saved={};const storageKey="nodus.pipelineMapping:"+headers.map(norm).join("|");
 try{saved=JSON.parse(localStorage.getItem(storageKey)||"{}");}catch{}
 columnMapping={...auto};
 host.innerHTML=MAP_FIELDS.map(([key,label,required])=>{const selected=Object.prototype.hasOwnProperty.call(saved,key)?saved[key]:(auto[key]??"");const options='<option value="">Not mapped</option>'+headers.map((name,i)=>'<option value="'+i+'" '+(String(selected)===String(i)?"selected":"")+'>'+String(i+1)+'. '+escapeHTML(name)+'</option>').join("");return '<label>'+label+(required?' *':'')+'<select data-map-key="'+key+'">'+options+'</select></label>';}).join("");
 host.querySelectorAll("select").forEach(el=>{const key=el.dataset.mapKey;const v=el.value;columnMapping[key]=v===""?undefined:Number(v);el.addEventListener("change",()=>{columnMapping[key]=el.value===""?undefined:Number(el.value);try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(Object.entries(columnMapping).map(([k,val])=>[k,val===undefined?"":val]))));}catch{}});});
 $("mapping").hidden=false;
 try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(Object.entries(columnMapping).map(([k,val])=>[k,val===undefined?"":val]))));}catch{}
}
function parseDate(v,format){
 const s=String(v||"").trim();if(!s)return null;let y,m,d;
 if(format==="iso"){const x=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!x)return null;[,y,m,d]=x;}
 else{const x=s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);if(!x)return null;if(format==="dmy")[d,m,y]=x.slice(1);else [m,d,y]=x.slice(1);}
 const date=new Date(Date.UTC(+y,+m-1,+d));if(date.getUTCFullYear()!==+y||date.getUTCMonth()!==+m-1||date.getUTCDate()!==+d)return null;return date;
}
export function analyse(rows,format,staleDays,mappingOverride={},now=new Date()){
 if(!Array.isArray(rows)||rows.length<2)throw new Error("The CSV needs a header row and at least one data row.");
 if(!Number.isInteger(staleDays)||staleDays<1||staleDays>90)throw new Error("Choose a quiet-period threshold between 1 and 90 days.");
 const headers=rows[0].map(x=>String(x).trim()),map={...headerMap(headers),...mappingOverride};
 if(map.company===undefined||map.stage===undefined||map.last===undefined)throw new Error("Required columns not found. Include company or deal, stage, and last contact date.");
 const at=now instanceof Date?new Date(now):new Date(now);
 if(!Number.isFinite(at.getTime()))throw new Error("A valid assessment date is required.");
 at.setUTCHours(0,0,0,0);
 const all=[],invalidDateRows=[],stageCounts={},valueByCurrency={},flaggedValueByCurrency={};
 let invalidDates=0,missingCompany=0,invalidValues=0,closed=0,active=0,overdueCount=0,quietCount=0,missingOwnerCount=0,missingNextCount=0;
 const closedStages=new Set(["won","lost","closed","closed_won","closed_lost"]);
 for(let index=1;index<rows.length;index++){
  const cells=rows[index],get=k=>map[k]===undefined?"":String(cells[map[k]]??"").trim();
  const company=get("company")||"Unnamed opportunity",stage=get("stage")||"unspecified",stageKey=stage.toLowerCase().replace(/[ -]+/g,"_");
  stageCounts[stageKey]=(stageCounts[stageKey]||0)+1;
  if(!get("company"))missingCompany++;
  if(closedStages.has(stageKey)){closed++;continue;}
  active++;
  const lastRaw=get("last"),last=parseDate(lastRaw,format),nextRaw=get("follow"),next=nextRaw?parseDate(nextRaw,format):null;
  if(lastRaw&&!last){invalidDates++;invalidDateRows.push(index+1);}
  if(nextRaw&&!next){invalidDates++;invalidDateRows.push(index+1);}
  const age=last?Math.max(0,Math.floor((at-last)/86400000)):null;
  const overdue=next?Math.floor((at-next)/86400000):null;
  const owner=get("owner"),nextStep=get("next"),missingOwner=map.owner!==undefined&&!owner,missingNext=map.next!==undefined&&!nextStep&&!nextRaw;
  const quiet=age!==null&&age>=staleDays,due=overdue!==null&&overdue>=0;
  if(due)overdueCount++;if(quiet)quietCount++;if(missingOwner)missingOwnerCount++;if(missingNext)missingNextCount++;
  const reasons=[];
  if(due)reasons.push("Follow-up date overdue by "+overdue+" days");
  if(quiet)reasons.push("No recent contact date is recorded in the supplied file ("+age+" days old)");
  if(missingOwner)reasons.push("No owner assigned");
  if(missingNext)reasons.push("No next step recorded");
  if(!last)reasons.push("Last contact date missing");
  const rawValue=map.value!==undefined?get("value").replace(/[,\s]/g,""): "",value=rawValue!==""?Number(rawValue):NaN;
  const currency=get("currency").toUpperCase();
  const validMoney=Number.isFinite(value)&&value>0&&/^[A-Z]{3}$/.test(currency);
  if(rawValue!==""&&!validMoney)invalidValues++;
  if(validMoney){valueByCurrency[currency]=Number(((valueByCurrency[currency]||0)+value).toFixed(2));if(reasons.length)flaggedValueByCurrency[currency]=Number(((flaggedValueByCurrency[currency]||0)+value).toFixed(2));}
  const priority=(due?40+Math.min(overdue,30):0)+(quiet?20+Math.min(age-staleDays,30):0)+(missingOwner?12:0)+(missingNext?10:0)+(!last?8:0);
  all.push({source_row:index+1,company,stage,value:validMoney?value:null,currency:validMoney?currency:"",owner:owner||"Unassigned",age,overdue,reasons,priority,next:nextStep,active:true});
 }
 const flagged=all.filter(x=>x.reasons.length);
 flagged.sort((a,b)=>b.priority-a.priority||a.company.localeCompare(b.company));
 const uniqueInvalidRows=[...new Set(invalidDateRows)];
 const dataQuality={invalid_date_cells:invalidDates,rows_with_invalid_dates:uniqueInvalidRows.length,missing_company:missingCompany,invalid_deal_values:invalidValues,owner_column_available:map.owner!==undefined,next_step_column_available:map.next!==undefined,value_column_available:map.value!==undefined};
 return {rows:flagged,invalidDates,checked:rows.length-1,active,closed,staleDays,format,generatedAt:at.toISOString(),summary:{active_opportunities:active,closed_opportunities:closed,flagged_opportunities:flagged.length,flagged_rate_pct:active?Number((flagged.length/active*100).toFixed(1)):0,overdue_follow_ups:overdueCount,quiet_opportunities:quietCount,unassigned_opportunities:missingOwnerCount,missing_next_steps:missingNextCount,open_pipeline_value_by_currency:valueByCurrency,flagged_open_value_by_currency:flaggedValueByCurrency,stage_counts:stageCounts,evidence_quality:invalidDates||missingCompany||invalidValues?"review_required":"no_detected_defects"},data_quality:dataQuality,interpretation_limits:["This is a snapshot of the supplied file, not a forecast or a prediction of deal outcomes.","Flagged opportunity value is recorded value associated with flagged records, not revenue proven to be lost.","Missing or invalid fields are not inferred; incomplete columns can hide issues.","This assessment uses the last-contact date supplied in the CSV. It cannot verify that contact occurred or distinguish customer interactions from administrative updates."]};
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(report,label){
 lastReport=report;$("results").classList.add("show");$("result-caption").textContent=label+" · "+report.checked+" source rows · "+report.active+" active · "+report.closed+" closed · generated "+report.generatedAt.slice(0,10)+".";
 const s=report.summary,r=report.rows;
 const metrics=[["ACTIVE OPPORTUNITIES",s.active_opportunities],["FLAGGED FOR REVIEW",s.flagged_opportunities],["OVERDUE FOLLOW-UPS",s.overdue_follow_ups],["NO RECENT CONTACT DATE",s.quiet_opportunities],["UNASSIGNED",s.unassigned_opportunities],["MISSING NEXT STEPS",s.missing_next_steps]];
 $("metrics").innerHTML=metrics.map(([a,b])=>'<div class="metric"><b>'+b+'</b><span>'+a+'</span></div>').join("");
 const money=Object.keys(s.open_pipeline_value_by_currency).length?Object.entries(s.open_pipeline_value_by_currency).map(([c,v])=>c+" "+v.toLocaleString()).join(" · "):"No valid deal values supplied";
 const flaggedMoney=Object.keys(s.flagged_open_value_by_currency).length?Object.entries(s.flagged_open_value_by_currency).map(([c,v])=>c+" "+v.toLocaleString()).join(" · "):"No valid flagged value supplied";
 const q=report.data_quality;
 $("report-insights").innerHTML='<div class="insight-grid"><article><span>FLAGGED SHARE</span><strong>'+s.flagged_rate_pct+'%</strong><p>'+s.flagged_opportunities+' of '+s.active_opportunities+' active opportunities have at least one recorded review signal.</p></article><article><span>RECORDED OPEN PIPELINE</span><strong>'+escapeHTML(money)+'</strong><p>Currency totals are kept separate. No exchange rates are assumed.</p></article><article><span>FLAGGED RECORDED VALUE</span><strong>'+escapeHTML(flaggedMoney)+'</strong><p>Value attached to flagged opportunities; not a measure of lost or recoverable revenue.</p></article><article><span>DATA QUALITY</span><strong>'+escapeHTML(s.evidence_quality.replace(/_/g," "))+'</strong><p>'+q.invalid_date_cells+' invalid date cells · '+q.missing_company+' missing company/deal names · '+q.invalid_deal_values+' unusable deal values.</p></article></div><p class="method-note">'+report.interpretation_limits.map(escapeHTML).join(" ")+'</p>';
 $("rows").innerHTML=r.slice(0,100).map((x,i)=>'<tr><td><span class="flag '+(i<5?"high":"")+'">'+(i<5?"Priority "+(i+1):"Review")+'</span></td><td><strong>'+escapeHTML(x.company)+'</strong><small>Source row '+x.source_row+'</small></td><td>'+escapeHTML(x.stage)+'</td><td>'+(x.value===null?"Not provided":escapeHTML(x.currency+" "+x.value.toLocaleString()))+'</td><td>'+x.reasons.map(escapeHTML).join("; ")+'</td><td>'+escapeHTML(x.owner)+'</td></tr>').join("")||'<tr><td colspan="6">No review signals were found in the mapped fields. This does not establish that every opportunity is healthy.</td></tr>';
 const samples=[["Verify overdue record","Check whether the recorded follow-up was completed outside this file. If it was, update the source record; otherwise confirm whether the opportunity remains active.","When the supplied follow-up date has passed."],["Verify contact history","Check whether a customer interaction occurred outside the exported records. Update the last-contact date only when the source supports it.","When no recent contact date is recorded."],["Record next action","Confirm the appropriate internal owner and record a specific next action and due date in the source system.","When no next action is recorded."]];
 $("templates").innerHTML=samples.map(([t,m,d])=>'<article class="template"><h3>'+t+'</h3><p>'+d+'</p><button type="button" data-copy="'+encodeURIComponent(m)+'">Copy review prompt</button></article>').join("");
 $("templates").querySelectorAll("button").forEach(b=>b.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(decodeURIComponent(b.dataset.copy));b.textContent="Copied";}catch{b.textContent="Copy unavailable";}}));
 if(report.invalidDates)$("status").textContent="Some dates did not match the selected format. They were not guessed; correct the format and analyse again.";
 $("results").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
if(typeof document!=="undefined"){
$("csv-file").addEventListener("change",async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>5*1024*1024){$("status").textContent="File exceeds the 5 MB limit.";$("status").setAttribute("role","alert");return;}if(!/\.csv$/i.test(f.name)){ $("status").textContent="Choose a CSV file.";$("status").setAttribute("role","alert");return;}try{sourceRows=parseCSV(await f.text());renderMapping(sourceRows[0]);$("analyse").disabled=false;$("status").textContent=f.name+" loaded locally. No upload has occurred.";$("status").setAttribute("role","status");}catch(err){$("status").textContent=err.message;$("status").setAttribute("role","alert");}});
$("analyse").addEventListener("click",()=>{try{const report=analyse(sourceRows,$("date-format").value,+$("stale-days").value,columnMapping);render(report,"Your uploaded file");}catch(e){$("status").textContent=e.message;$("status").setAttribute("role","alert");}});
$("sample").addEventListener("click",()=>{sourceRows=parseCSV("company,stage,value,currency,owner,last_contact_date,next_step,next_follow_up_date\nNorthstar Components,proposal,48000,INR,Asha,2026-11-10,Send revised scope,2026-12-01\nMeridian Supply,qualified,22000,INR,,2026-11-15,,\nCedar Works,negotiation,125000,INR,Ravi,2026-12-08,Confirm delivery terms,2026-12-18\nAster Industrial,new,8000,INR,,2026-10-20,,");renderMapping(sourceRows[0]);$("analyse").disabled=false;$("status").textContent="Illustrative sample data loaded. No real business data is present.";$("status").setAttribute("role","status");render(analyse(sourceRows,"iso",+$("stale-days").value,columnMapping),"Illustrative sample data — not a customer result");});
$("download").addEventListener("click",()=>{if(!lastReport)return;const lines=[["Opportunity","Stage","Value","Currency","Owner","Days since contact","Overdue days","Reasons"],...lastReport.rows.map(x=>[x.company,x.stage,x.value??"",x.currency,x.owner,x.age??"",x.overdue??"",x.reasons.join("; ")])];const csv=lines.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="nodus-pipeline-check.csv";a.click();URL.revokeObjectURL(url);});
$("reset").addEventListener("click",()=>{sourceRows=[];lastReport=null;$("csv-file").value="";$("mapping").hidden=true;columnMapping={};$("analyse").disabled=true;$("results").classList.remove("show");$("status").textContent="Local results cleared.";$("status").setAttribute("role","status");});
}
