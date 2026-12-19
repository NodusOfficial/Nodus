import { runCommercialAssurance } from "/engine/commercial-assurance.js";
const kinds=["invoices","payments","contracts","commitments"];
const fields={
 invoices:["id","amount","currency","issued_at","due_at","number","customer_id","status"],
 payments:["id","amount","currency","received_at","invoice_id"],
 contracts:["id","renewal_at","notice_deadline_at","annual_value","currency","customer_id","status"],
 commitments:["id","due_at","title","status","value_amount","currency","evidence_ref"]
};
const selected={invoices:[],payments:[],contracts:[],commitments:[]};
let lastReport=null;
const byId=id=>document.getElementById(id);
const setStatus=message=>{byId("input-status").textContent=message};
for(const kind of kinds){
 byId(kind).addEventListener("change",async event=>{
  const file=event.target.files?.[0];selected[kind]=[];
  if(!file){byId(kind+"-name").textContent="No file selected";return}
  try{selected[kind]=parseCSV(await file.text());byId(kind+"-name").textContent=file.name+" · "+selected[kind].length+" records";setStatus("Files are loaded locally. Select Analyse records when ready.");}
  catch(error){byId(kind+"-name").textContent="Could not read file";setStatus(kind+": "+error.message);}
 });
}
byId("analyse").addEventListener("click",()=>{
 const inputs={};for(const kind of kinds)inputs[kind]=selected[kind];
 try{
  const report=runCommercialAssurance({workspaceId:"local-browser-session",...inputs,now:new Date().toISOString()});
  lastReport=report;render(report);byId("results").hidden=false;setStatus("Analysis completed in this browser. No file contents were transmitted.");
 }catch(error){setStatus("Analysis could not run: "+error.message);}
});
byId("clear").addEventListener("click",()=>{
 for(const kind of kinds){selected[kind]=[];byId(kind).value="";byId(kind+"-name").textContent="No file selected";}
 lastReport=null;byId("results").hidden=true;byId("finding-list").replaceChildren();byId("diagnostics").replaceChildren();setStatus("Files cleared from this page.");
});
byId("export").addEventListener("click",()=>{
 if(!lastReport)return;const blob=new Blob([JSON.stringify(lastReport,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="vishn-commercial-assurance-report.json";a.click();URL.revokeObjectURL(url);
});
function parseCSV(source){
 const text=String(source).replace(/^\uFEFF/,"");const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];
  if(ch==='"'&&quoted&&next==='"'){cell+='"';i++}
  else if(ch==='"'){quoted=!quoted}
  else if(ch===","&&!quoted){row.push(cell);cell=""}
  else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&next==="\n")i++;row.push(cell);if(row.some(v=>v.trim()!==""))rows.push(row);row=[];cell=""}
  else cell+=ch;
 }
 if(quoted)throw new Error("CSV has an unclosed quoted field.");
 row.push(cell);if(row.some(v=>v.trim()!==""))rows.push(row);
 if(rows.length<1)throw new Error("CSV is empty or has no header row.");
 const headers=rows.shift().map(v=>normaliseHeader(v));
 if(new Set(headers).size!==headers.length)throw new Error("CSV has duplicate column names after normalisation.");
 return rows.map((values,index)=>{
  const record={};headers.forEach((key,i)=>{if(key)record[key]=(values[i]??"").trim()});
  return record;
 });
}
function normaliseHeader(value){return String(value).trim().toLowerCase().replace(/[ -]+/g,"_")}
function render(report){
 byId("result-meta").textContent=report.summary.invoices_received+" invoices · "+report.summary.payments_received+" payments · "+report.summary.contracts_received+" contracts · "+report.summary.commitments_received+" commitments";
 const metrics=[["Findings",report.summary.findings],["Overdue invoices",report.summary.overdue_invoice_count],["Unallocated cash",report.summary.unallocated_payment_count],["Renewals",report.summary.renewal_exposure_count],["Overdue commitments",report.summary.overdue_commitment_count]];
 byId("metrics").innerHTML=metrics.map(([label,value])=>'<div class="metric"><strong>'+value+'</strong><span>'+label.toUpperCase()+'</span></div>').join("");
 byId("result-state").textContent=report.status.replaceAll("_"," ").toUpperCase();
 const list=byId("finding-list");list.replaceChildren();
 if(!report.findings.length){const p=document.createElement("p");p.textContent=report.summary.invoices_received+report.summary.payments_received+report.summary.contracts_received+report.summary.commitments_received===0?"No records were supplied. This is not evidence that the business has no exceptions.":"No configured exceptions were detected in the supplied records.";list.append(p)}
 for(const finding of report.findings){
  const article=document.createElement("article");article.className="finding";
  const main=document.createElement("div"),title=document.createElement("h3"),summary=document.createElement("p"),calc=document.createElement("p"),evidence=document.createElement("p"),resolution=document.createElement("p"),verify=document.createElement("p"),severity=document.createElement("span");
  title.textContent=finding.title;summary.textContent=finding.summary;calc.textContent=finding.calculation?"Calculation: "+JSON.stringify(finding.calculation):"";
  evidence.className="evidence";evidence.textContent="Evidence: "+finding.evidence.map(e=>e.record_type+" / "+e.record_id).join(" · ");
  resolution.textContent="Suggested review: "+finding.recommended_resolution;verify.textContent="Verification required: "+finding.verification_required;
  severity.className="severity";severity.textContent=finding.severity.toUpperCase();
  main.append(title,summary,calc,evidence,resolution,verify);article.append(main,severity);list.append(article);
 }
 const diagnostics=byId("diagnostics");diagnostics.replaceChildren();
 if(report.diagnostics.length){const title=document.createElement("strong");title.textContent="Data-quality diagnostics";diagnostics.append(title);for(const item of report.diagnostics){const p=document.createElement("p");p.textContent=item.code+" · "+(item.record_id||"record not identified")+" · "+item.reason;diagnostics.append(p)}}
 else diagnostics.textContent="No malformed records were reported by the configured input checks.";
}
