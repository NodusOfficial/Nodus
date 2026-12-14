(()=> {
"use strict";
const shell=document.querySelector("main.shell");
const header=shell?.querySelector(".top");
const workspaceNav=shell?.querySelector(".workspace-nav");
if(!shell||!header||shell.querySelector(".nodus-app-shell-ready"))return;
const token=()=>sessionStorage.getItem("nodus_customer_token")||"";
const create=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=String(text);return node;};
const sidebar=create("aside","nodus-sidebar");
const brand=create("a","nodus-sidebar-brand");brand.href="/customer.html";
const logo=create("img");logo.src="/nodus-mark.svg";logo.alt="";
const brandText=create("span");brandText.append(create("strong","","NODUS"),create("small","","REVENUE OPERATIONS"));
brand.append(logo,brandText);
const newChat=create("button","nodus-new-chat");newChat.type="button";newChat.append(create("span","","+"),document.createTextNode("New conversation"));
const navLabel=create("div","nodus-sidebar-label","WORKSPACE");
const links=create("nav","nodus-sidebar-links");links.setAttribute("aria-label","Workspace sections");
const navTools=create("div","nodus-sidebar-tools");
const footer=create("div","nodus-sidebar-footer");footer.append(create("span","","PRIVATE CUSTOMER WORKSPACE"));
const account=create("a","","Account and access ↗");account.href="/customer.html";footer.append(account);
if(workspaceNav){
 const source=workspaceNav.querySelector(".workspace-nav-links");
 const search=workspaceNav.querySelector(".workspace-nav-tools");
 if(source)links.append(...source.children);
 if(search)navTools.append(...search.children);
 workspaceNav.remove();
}
sidebar.append(brand,newChat,navLabel,links,navTools,footer);
const main=create("div","nodus-main");
header.querySelector(".brand .muted")?.replaceChildren(document.createTextNode("/ OPERATIONS DESK"));
const content=create("div","nodus-content");
const obsolete=[shell.querySelector(":scope > .eyebrow"),shell.querySelector(":scope > .heading"),shell.querySelector(":scope > .intro")];
obsolete.forEach(node=>node?.remove());
main.append(header,content);
while(shell.firstChild)shell.removeChild(shell.firstChild);
shell.append(sidebar,main);
content.append(create("section","nodus-chat"));
const chat=content.querySelector(".nodus-chat");
const welcome=create("div","nodus-chat-welcome");
const kicker=create("div","nodus-chat-kicker");kicker.append(create("i"),document.createTextNode("NODUS / OPERATIONS DESK"));
welcome.append(kicker,create("h1","","What should we examine?"),create("p","","Ask about the records in this workspace, review overdue follow-ups, inspect internal tasks, or run an evidence-based revenue review."));
const thread=create("div","nodus-chat-thread");thread.setAttribute("aria-live","polite");thread.setAttribute("aria-relevant","additions");
const composerWrap=create("div","nodus-chat-composer-wrap");
const composer=create("form","nodus-chat-composer");composer.noValidate=true;
const input=create("textarea","nodus-chat-input");input.rows=2;input.maxLength=1200;input.placeholder="Ask about your pipeline, follow-ups or internal tasks…";input.setAttribute("aria-label","Ask NODUS about this workspace");
const bottom=create("div","nodus-chat-composer-bottom");
const boundary=create("span","nodus-chat-boundary","Workspace records only · Enter to send · Shift+Enter for a new line");
const send=create("button","nodus-chat-send","↑");send.type="submit";send.setAttribute("aria-label","Send message");
bottom.append(boundary,send);composer.append(input,bottom);composerWrap.append(composer);
const suggestions=create("div","nodus-chat-suggestions");
const prompts=["Review my pipeline","Show overdue follow-ups","Summarise open tasks","Show pipeline by currency"];
for(const prompt of prompts){const button=create("button","",prompt);button.type="button";button.addEventListener("click",()=>{input.value=prompt;submitPrompt()});suggestions.append(button)}
const footnote=create("p","nodus-chat-footnote","NODUS reports recorded evidence. It does not infer buyer intent, guarantee revenue, send customer messages or make commercial commitments.");
chat.append(welcome,thread,composerWrap,suggestions,footnote);
content.append(chat);
const existing=[...shell.querySelectorAll(":scope > *")].filter(node=>node!==sidebar&&node!==main);
existing.forEach(node=>content.append(node));
const legacyContent=[...shell.children].filter(node=>node!==sidebar&&node!==main);
legacyContent.forEach(node=>content.append(node));
shell.classList.add("nodus-app-shell","nodus-app-shell-ready");
function addMessage(role,text,detail){
 const row=create("article","nodus-chat-message "+role);
 if(role==="assistant")row.append(create("div","nodus-chat-avatar","N"));
 const body=create("div","nodus-chat-content");
 if(role==="assistant")body.append(create("div","nodus-chat-name","NODUS"));
 body.append(create("div","nodus-chat-text",text));
 if(detail&&role==="assistant"){
  const panel=create("div","nodus-chat-response");
  if(detail.description)panel.append(create("p","",detail.description));
  if(detail.stats?.length){const grid=create("div","nodus-chat-stats");for(const item of detail.stats){const card=create("div","nodus-chat-stat");card.append(create("small","",item.label),create("strong","",item.value));grid.append(card)}panel.append(grid)}
  if(detail.items?.length){const list=create("div","nodus-chat-items");for(const item of detail.items){const line=create("div","nodus-chat-item");line.append(create("strong","",item.title),create("span","",item.description));list.append(line)}panel.append(list)}
  if(detail.meta)panel.append(create("div","nodus-chat-meta",detail.meta));
  body.append(panel);
 }
 row.append(body);thread.append(row);row.scrollIntoView({behavior:"smooth",block:"nearest"});return row;
}
function fmtDate(value){const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"Date not recorded";}
async function request(path,options={}){
 const current=token();if(!current)throw new Error("Your workspace session has expired. Sign in again.");
 const response=await fetch(path,{...options,headers:{"Authorization":"Bearer "+current,"Content-Type":"application/json",...(options.headers||{})}});
 let data={};try{data=await response.json()}catch{}
 if(!response.ok)throw new Error(data.error||"The workspace request failed ("+response.status+").");
 return data;
}
async function pipelineAnswer(){
 const data=await request("/api/customer/sales/leads");
 const leads=Array.isArray(data.leads)?data.leads:[];
 const active=leads.filter(x=>!["won","lost"].includes(String(x.stage||"").toLowerCase()));
 const qualified=active.filter(x=>["qualified","pilot","proposal","negotiation"].includes(String(x.stage||"").toLowerCase()));
 const due=active.filter(x=>x.next_follow_up_at&&Number.isFinite(Date.parse(x.next_follow_up_at))&&Date.parse(x.next_follow_up_at)<=Date.now());
 const byCurrency=new Map();
 for(const lead of active){const amount=Number(lead.deal_value);const currency=String(lead.currency||"").trim().toUpperCase();if(Number.isFinite(amount)&&amount>=0&&/^[A-Z]{3}$/.test(currency))byCurrency.set(currency,(byCurrency.get(currency)||0)+amount)}
 const stats=[{label:"Open opportunities",value:active.length},{label:"Qualified stages",value:qualified.length},{label:"Follow-ups due",value:due.length}];
 const items=[...byCurrency.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([currency,value])=>({title:"Recorded open value · "+currency,description:value.toLocaleString(undefined,{maximumFractionDigits:2})+" "+currency+" · values are not converted."}));
 return {text:"Here is the current pipeline snapshot from the records in this workspace.",detail:{description:leads.length+" opportunity records were returned. Won and lost records are excluded from open-pipeline counts. Deal values are grouped by currency; NODUS does not combine unlike currencies.",stats,items,meta:"Source: customer workspace sales records · retrieved "+new Date().toLocaleString()}};
}
async function overdueAnswer(){
 const data=await request("/api/customer/sales/leads");
 const leads=(data.leads||[]).filter(x=>!["won","lost"].includes(String(x.stage||"").toLowerCase())&&x.next_follow_up_at&&Number.isFinite(Date.parse(x.next_follow_up_at))&&Date.parse(x.next_follow_up_at)<=Date.now()).sort((a,b)=>Date.parse(a.next_follow_up_at)-Date.parse(b.next_follow_up_at));
 const items=leads.slice(0,12).map(x=>({title:x.company||x.name||"Unnamed opportunity",description:"Due "+fmtDate(x.next_follow_up_at)+" · "+(x.stage||"stage not recorded")+" · "+(x.name||"contact not recorded")}));
 return {text:leads.length?"These open opportunities have follow-up dates at or before the current date.":"No overdue follow-up dates are recorded in the current workspace data.",detail:{description:"This is a date-based record check. It does not establish whether a customer was contacted outside NODUS or whether they remain interested.",stats:[{label:"Overdue records",value:leads.length}],items,meta:"Source: customer workspace sales records · due dates compared with the current date."}};
}
async function tasksAnswer(){
 const data=await request("/api/customer/sales/tasks");
 const tasks=Array.isArray(data.tasks)?data.tasks:[];
 const items=tasks.slice(0,12).map(x=>({title:x.title||"Untitled task",description:[x.priority||"priority not set",x.status||"status not set",x.due_at?"Due "+fmtDate(x.due_at):"No due date"].join(" · ")}));
 return {text:tasks.length?"These are the open internal tasks currently recorded.":"No open internal tasks are currently recorded.",detail:{description:"Tasks are internal review work. Their presence does not mean a customer-facing action has been completed.",stats:[{label:"Open tasks returned",value:tasks.length}],items,meta:"Source: customer workspace task queue."}};
}
async function reviewAnswer(){
 const data=await request("/api/customer/sales/agent/run",{method:"POST",body:JSON.stringify({})});
 const report=data.report||{},review=report.deterministic_review||{},summary=review.summary||report.summary||{};
 const stats=[
  {label:"Opportunities reviewed",value:data.evidence_count??summary.active_leads_reviewed??"—"},
  {label:"Internal tasks created",value:data.task_count??"—"},
  {label:"Follow-ups overdue",value:summary.overdue_follow_ups??"—"},
  {label:"Missing next steps",value:summary.missing_next_steps??"—"}
 ];
 const items=(review.proposals||[]).slice(0,8).map(x=>({title:x.title||"Priority for review",description:x.description||"Review the linked source record."}));
 return {text:"The workspace revenue review has completed.",detail:{description:"The analysis uses the current workspace records. Deterministic checks establish operational signals; any model interpretation is advisory. Tasks created by the review remain internal and require human action.",stats,items,meta:"Analysis timestamp: "+(review.generated_at||data.created_at||"not returned")+" · execution: internal tasks only."}};
}
async function searchAnswer(query){
 const data=await request("/api/customer/sales/leads");
 const q=query.toLowerCase().replace(/^(find|search|show|look up)\s+(for\s+)?/,"").trim();
 const matches=(data.leads||[]).filter(x=>[x.name,x.company,x.email,x.role,x.need,x.stage].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,12);
 return {text:matches.length?"I found matching opportunity records.":"No matching opportunity records were found in this workspace.",detail:{description:"Matches are based on text in the current workspace records; they are not an assessment of customer intent.",stats:[{label:"Matching records",value:matches.length}],items:matches.map(x=>({title:x.company||x.name||"Unnamed opportunity",description:[x.name,x.stage,x.email].filter(Boolean).join(" · ")||"No additional contact details recorded"})),meta:"Source: customer workspace sales records."}};
}
async function answer(prompt){
 const q=prompt.toLowerCase();
 if(/\b(help|what can you do|capabilit)/.test(q))return {text:"I can inspect the current workspace pipeline, identify overdue recorded follow-ups, list open internal tasks, group recorded pipeline value by currency, search opportunity records, and run the supervised revenue review.",detail:{description:"I cannot send emails or messages, change prices, negotiate, contact customers, close deals, or verify events outside the connected workspace.",items:[{title:"Review my pipeline",description:"Run the current evidence-based revenue review."},{title:"Show overdue follow-ups",description:"List open records with past follow-up dates."},{title:"Summarise open tasks",description:"Inspect internal tasks and their recorded status."},{title:"Show pipeline by currency",description:"Count open opportunities and group recorded values without currency conversion."}] }};
 if(/\b(review|analyse|analyze|priorit|revenue review|run the agent)\b/.test(q))return reviewAnswer();
 if(/\b(overdue|follow.?ups? due|past due)\b/.test(q))return overdueAnswer();
 if(/\b(tasks?|task queue|work queue)\b/.test(q))return tasksAnswer();
 if(/\b(pipeline|opportunit|deal value|revenue value|by currency|snapshot)\b/.test(q))return pipelineAnswer();
 if(/\b(find|search|look up)\b/.test(q))return searchAnswer(prompt);
 return {text:"I can answer from the current workspace records, but this request is outside the supported operations in this release.",detail:{description:"No action was taken. Try a pipeline review, overdue follow-up check, open-task summary, pipeline value by currency, or an opportunity-record search. NODUS does not perform external customer communications or commercial commitments."}};
}
let busy=false;
async function submitPrompt(){
 const prompt=input.value.trim();if(!prompt||busy)return;
 input.value="";input.style.height="";addMessage("user",prompt);
 busy=true;send.disabled=true;send.textContent="…";
 const pending=addMessage("assistant","Checking the workspace records…");
 const content=pending.querySelector(".nodus-chat-content");
 try{
  const result=await answer(prompt);
  content.querySelector(".nodus-chat-text").textContent=result.text;
  if(result.detail){
   const temp=create("div","");pending.replaceChild(temp.querySelector?.(".unused")||temp,content);
   const replacement=create("div","nodus-chat-content");replacement.append(create("div","nodus-chat-name","NODUS"),create("div","nodus-chat-text",result.text));
   const panel=create("div","nodus-chat-response");
   if(result.detail.description)panel.append(create("p","",result.detail.description));
   if(result.detail.stats?.length){const grid=create("div","nodus-chat-stats");for(const item of result.detail.stats){const card=create("div","nodus-chat-stat");card.append(create("small","",item.label),create("strong","",item.value));grid.append(card)}panel.append(grid)}
   if(result.detail.items?.length){const list=create("div","nodus-chat-items");for(const item of result.detail.items){const line=create("div","nodus-chat-item");line.append(create("strong","",item.title),create("span","",item.description));list.append(line)}panel.append(list)}
   if(result.detail.meta)panel.append(create("div","nodus-chat-meta",result.detail.meta));
   replacement.append(panel);pending.append(replacement);
  }
 }catch(error){
  content.querySelector(".nodus-chat-text").textContent=error.message;
  content.append(create("div","nodus-chat-meta","No successful operation was confirmed. Check the workspace connection and retry if appropriate."));
 }
 finally{busy=false;send.disabled=false;send.textContent="↑";input.focus()}
}
composer.addEventListener("submit",event=>{event.preventDefault();submitPrompt()});
input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();submitPrompt()}});
input.addEventListener("input",()=>{input.style.height="auto";input.style.height=Math.min(input.scrollHeight,180)+"px"});
newChat.addEventListener("click",()=>{thread.replaceChildren();welcome.scrollIntoView({behavior:"smooth",block:"start"});input.value="";input.focus()});
const oldIntro=content.querySelector(":scope > .eyebrow");
input.setAttribute("autocomplete","off");
})();
