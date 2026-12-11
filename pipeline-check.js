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
export function analyse(rows,format,staleDays,mappingOverride={}){
 if(rows.length<2)throw new Error("The CSV needs a header row and at least one data row.");const headers=rows[0].map(x=>String(x).trim());const map={...headerMap(headers),...mappingOverride};
 if(map.company===undefined||map.stage===undefined||map.last===undefined)throw new Error("Required columns not found. Include company or deal, stage, and last contact date.");
 const today=new Date();today.setUTCHours(0,0,0,0);const out=[];let invalidDates=0;
 for(const cells of rows.slice(1)){const get=k=>map[k]===undefined?"":String(cells[map[k]]||"").trim();const lastRaw=get("last"),last=parseDate(lastRaw,format),nextRaw=get("follow"),next=nextRaw?parseDate(nextRaw,format):null;if(lastRaw&&!last)invalidDates++;if(nextRaw&&!next)invalidDates++;
 const stage=get("stage")||"Unspecified";const closed=/^(won|lost|closed|closed_won|closed_lost)$/i.test(stage);if(closed)continue;
 const age=last?Math.max(0,Math.floor((today-last)/86400000)):null;const overdue=next?Math.floor((today-next)/86400000):null;const missingOwner=map.owner!==undefined&&!get("owner");const missingNext=map.next!==undefined&&!get("next")&&!nextRaw;const quiet=age!==null&&age>=staleDays;const due=overdue!==null&&overdue>=0;
 const reasons=[];if(due)reasons.push("Follow-up date overdue by "+overdue+" days");if(quiet)reasons.push("No contact recorded for "+age+" days");if(missingOwner)reasons.push("No owner assigned");if(missingNext)reasons.push("No next step recorded");if(!last)reasons.push("Last contact date missing");
 const value=map.value!==undefined?Number(get("value").replace(/[^0-9.-]/g,"")):NaN;
 if(reasons.length)out.push({company:get("company")||"Unnamed opportunity",stage,value:Number.isFinite(value)?value:null,currency:get("currency"),owner:get("owner")||"Unassigned",age,overdue,reasons,priority:(due?40+Math.min(overdue,30):0)+(quiet?20+Math.min(age-staleDays,30):0)+(missingOwner?12:0)+(missingNext?10:0)+(!last?8:0),next:get("next")});
 }
 out.sort((a,b)=>b.priority-a.priority);return {rows:out,invalidDates,checked:rows.length-1,active:rows.length-1,staleDays,format};
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(report,label){
 lastReport=report;$("results").classList.add("show");$("result-caption").textContent=label+" · "+report.checked+" rows reviewed · "+report.invalidDates+" unrecognised date values.";
 const r=report.rows;const metrics=[["OPPORTUNITIES FLAGGED",r.length],["OVERDUE FOLLOW-UPS",r.filter(x=>x.overdue!==null&&x.overdue>=0).length],["QUIET DEALS",r.filter(x=>x.age!==null&&x.age>=report.staleDays).length],["UNASSIGNED",r.filter(x=>x.owner==="Unassigned").length]];
 $("metrics").innerHTML=metrics.map(([a,b])=>'<div class="metric"><b>'+b+'</b><span>'+a+'</span></div>').join("");
 $("rows").innerHTML=r.slice(0,100).map((x,i)=>'<tr><td><span class="flag '+(i<5?"high":"")+'">'+(i<5?"Priority "+(i+1):"Review")+'</span></td><td><strong>'+escapeHTML(x.company)+'</strong></td><td>'+escapeHTML(x.stage)+'</td><td>'+(x.value===null?"Not provided":escapeHTML((x.currency?x.currency+" ":"")+x.value.toLocaleString()))+'</td><td>'+x.reasons.map(escapeHTML).join("; ")+'</td><td>'+escapeHTML(x.owner)+'</td></tr>').join("")||'<tr><td colspan="6">No flags were found in the recognised fields. Check the data coverage before drawing conclusions.</td></tr>';
 const samples=[["Overdue follow-up","Hello, I wanted to return to our previous discussion. Is this still an active priority, and would a short update be useful?","For a recorded follow-up date that has passed."],["Quiet opportunity","Hello, I am checking whether your requirements have changed since our last conversation. Would it be useful to revisit the next step?","For an opportunity with no recent contact recorded."],["Confirm next step","Hello, could we agree on the next action and a suitable date? I want to make sure the discussion moves forward at the right pace.","For an opportunity with no next action recorded."]];
 $("templates").innerHTML=samples.map(([t,m,d])=>'<article class="template"><h3>'+t+'</h3><p>'+d+'</p><button type="button" data-copy="'+encodeURIComponent(m)+'">Copy starting point</button></article>').join("");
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
