(()=>{
"use strict";
const shell=document.querySelector("main.shell");
const header=shell?.querySelector(".top");
const workspaceNav=shell?.querySelector(".workspace-nav");
if(!shell||!header||shell.classList.contains("nodus-app-shell-ready"))return;
const token=()=>sessionStorage.getItem("nodus_customer_token")||"";
const create=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=String(text);return node;};
const originalChildren=[...shell.children].filter(node=>node!==header&&node!==workspaceNav);
const firstEyebrow=originalChildren.find(node=>node.matches(".eyebrow"));
const oldHeading=originalChildren.find(node=>node.matches(".heading"));
const oldIntro=originalChildren.find(node=>node.matches(".intro"));
[firstEyebrow,oldHeading,oldIntro].forEach(node=>node?.remove());
const sidebar=create("aside","nodus-sidebar");
const brand=create("a","nodus-sidebar-brand");brand.href="/customer.html";
const logo=create("img");logo.src="/nodus-mark.svg";logo.alt="";
const brandText=create("span");brandText.append(create("strong","","Vishn AI"),create("small","","BUSINESS INTELLIGENCE"));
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
main.append(header,content);
content.append(...originalChildren);
shell.replaceChildren(sidebar,main);
shell.classList.add("nodus-app-shell","nodus-app-shell-ready");
const chat=create("section","nodus-chat");
const welcome=create("div","nodus-chat-welcome");
const kicker=create("div","nodus-chat-kicker");kicker.append(create("i"),document.createTextNode("Vishn AI / OPERATIONS DESK"));
welcome.append(kicker,create("h1","","What should we examine?"),create("p","","Ask about the records in this workspace, review overdue follow-ups, inspect internal tasks, or run an evidence-based revenue review."));
const thread=create("div","nodus-chat-thread");thread.setAttribute("aria-live","polite");thread.setAttribute("aria-relevant","additions");
const composerWrap=create("div","nodus-chat-composer-wrap");
const composer=create("form","nodus-chat-composer");composer.noValidate=true;
const input=create("textarea","nodus-chat-input");input.rows=2;input.maxLength=1200;input.placeholder="Ask about your pipeline, follow-ups or internal tasks…";input.setAttribute("aria-label","Ask Vishn AI about this workspace");input.autocomplete="off";
const bottom=create("div","nodus-chat-composer-bottom");
const boundary=create("span","nodus-chat-boundary","Workspace records only · Enter to send · Shift+Enter for a new line");
const send=create("button","nodus-chat-send","↑");send.type="submit";send.setAttribute("aria-label","Send message");
bottom.append(boundary,send);composer.append(input,bottom);composerWrap.append(composer);
const suggestions=create("div","nodus-chat-suggestions");
const prompts=["Run Vishn AI operating cycle","Review my pipeline","Prepare opportunity briefs","Show overdue follow-ups"];
let submitPrompt=()=>{};
for(const prompt of prompts){const button=create("button","",prompt);button.type="button";button.addEventListener("click",()=>{input.value=prompt;submitPrompt()});suggestions.append(button)}
const footnote=create("p","nodus-chat-footnote","Vishn AI reports recorded evidence. It does not infer buyer intent, guarantee revenue, send customer messages or make commercial commitments. Conversation history is not saved.");
chat.append(welcome,thread,composerWrap,suggestions,footnote);
content.prepend(chat);
function addMessage(role,text){
 const row=create("article","nodus-chat-message "+role);
 if(role==="assistant")row.append(create("div","nodus-chat-avatar","N"));
 const body=create("div","nodus-chat-content");
 if(role==="assistant")body.append(create("div","nodus-chat-name","Vishn AI"));
 const textNode=create("div","nodus-chat-text",text);body.append(textNode);row.append(body);thread.append(row);
 row.scrollIntoView({behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"nearest"});
 return {row,body,textNode};
}
function appendDetail(body,detail){
 const panel=create("div","nodus-chat-response");
 if(detail.description)panel.append(create("p","",detail.description));
 if(detail.stats?.length){
  const grid=create("div","nodus-chat-stats");
  for(const item of detail.stats){const card=create("div","nodus-chat-stat");card.append(create("small","",item.label),create("strong","",item.value));grid.append(card)}
  panel.append(grid);
 }
 if(detail.items?.length){
  const list=create("div","nodus-chat-items");
  for(const item of detail.items){const line=create("div","nodus-chat-item");line.append(create("strong","",item.title),create("span","",item.description));list.append(line)}
  panel.append(list);
 }
 if(detail.assets?.length){
  panel.append(create("div","nodus-chat-meta","OPERATIONAL WORK PRODUCTS / "+detail.assets.length));
  const grid=create("div","nodus-chat-assets");
  const names={pipeline_diagnostics:"Pipeline diagnostics",opportunity_strategy:"Opportunity strategy",customer_continuity:"Customer continuity",revenue_review:"Revenue review"};
  for(const asset of detail.assets){
   const card=create("article","nodus-chat-asset");
   const header=create("div","nodus-chat-asset-head");
   const status=create("span","nodus-chat-asset-status",String(asset.review_status||"draft").toUpperCase());
   header.append(create("span","nodus-chat-meta",(names[asset.agent_key]||asset.agent_key)+" / "+String(asset.asset_type||"").replaceAll("_"," ").toUpperCase()),status);
   card.append(header,create("h4","nodus-chat-asset-title",asset.title),create("p","nodus-chat-asset-content",asset.content_markdown));
   const refs=asset.provenance?.source_refs||[];
   card.append(create("div","nodus-chat-meta","SOURCE RECORDS / "+refs.map(ref=>ref.lead_id+" · "+ref.field).join(" / ")));
   const actions=create("div","nodus-chat-asset-actions");
   const copy=create("button","nodus-chat-asset-action","Copy");copy.type="button";
   copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(asset.content_markdown);copy.textContent="Copied"}catch{copy.textContent="Copy unavailable"}});
   actions.append(copy);
   if(asset.review_status==="draft"){
    for(const state of ["accepted","rejected"]){
     const button=create("button","nodus-chat-asset-action",state==="accepted"?"Accept draft":"Reject");button.type="button";
     button.addEventListener("click",async()=>{
      button.disabled=true;
      try{
       await request("/api/customer/sales/agent/assets",{method:"PATCH",body:JSON.stringify({id:asset.id,review_status:state})});
       asset.review_status=state;status.textContent=state.toUpperCase();
       actions.querySelectorAll("button").forEach(control=>{if(control!==copy)control.remove()});
      }catch(error){button.disabled=false;button.textContent="Retry";status.textContent=error.message}
     });
     actions.append(button);
    }
   }
   card.append(actions);grid.append(card);
  }
  panel.append(grid);
 }
 if(detail.meta)panel.append(create("div","nodus-chat-meta",detail.meta));
 body.append(panel);
}
async function request(path,options={}){
 const current=token();if(!current)throw new Error("Your workspace session has expired. Sign in again.");
 const response=await fetch(path,{...options,headers:{"Authorization":"Bearer "+current,"Content-Type":"application/json",...(options.headers||{})}});
 let data={};try{data=await response.json()}catch{}
 if(!response.ok)throw new Error(data.error||"The workspace request failed ("+response.status+").");
 return data;
}
function fmtDate(value){const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):"Date not recorded";}
async function pipelineAnswer(){
 const data=await request("/api/customer/sales/leads"),leads=Array.isArray(data.leads)?data.leads:[];
 const active=leads.filter(x=>!["won","lost"].includes(String(x.stage||"").toLowerCase()));
 const qualified=active.filter(x=>["qualified","pilot","proposal","negotiation"].includes(String(x.stage||"").toLowerCase()));
 const due=active.filter(x=>x.next_follow_up_at&&Number.isFinite(Date.parse(x.next_follow_up_at))&&Date.parse(x.next_follow_up_at)<=Date.now());
 const byCurrency=new Map();
 for(const lead of active){const amount=Number(lead.deal_value),currency=String(lead.currency||"").trim().toUpperCase();if(Number.isFinite(amount)&&amount>=0&&/^[A-Z]{3}$/.test(currency))byCurrency.set(currency,(byCurrency.get(currency)||0)+amount)}
 const stats=[{label:"Open opportunities",value:active.length},{label:"Qualified stages",value:qualified.length},{label:"Follow-ups due",value:due.length}];
 const items=[...byCurrency.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([currency,value])=>({title:"Recorded open value · "+currency,description:value.toLocaleString(undefined,{maximumFractionDigits:2})+" "+currency+" · values are not converted."}));
 return {text:"Here is the current pipeline snapshot from the records in this workspace.",detail:{description:leads.length+" opportunity records were returned. Won and lost records are excluded from open-pipeline counts. Deal values are grouped by currency; Vishn AI does not combine unlike currencies.",stats,items,meta:"Source: customer workspace sales records · retrieved "+new Date().toLocaleString()}};
}
async function overdueAnswer(){
 const data=await request("/api/customer/sales/leads");
 const leads=(data.leads||[]).filter(x=>!["won","lost"].includes(String(x.stage||"").toLowerCase())&&x.next_follow_up_at&&Number.isFinite(Date.parse(x.next_follow_up_at))&&Date.parse(x.next_follow_up_at)<=Date.now()).sort((a,b)=>Date.parse(a.next_follow_up_at)-Date.parse(b.next_follow_up_at));
 const items=leads.slice(0,12).map(x=>({title:x.company||x.name||"Unnamed opportunity",description:"Due "+fmtDate(x.next_follow_up_at)+" · "+(x.stage||"stage not recorded")+" · "+(x.name||"contact not recorded")}));
 return {text:leads.length?"These open opportunities have follow-up dates at or before the current date.":"No overdue follow-up dates are recorded in the current workspace data.",detail:{description:"This is a date-based record check. It does not establish whether a customer was contacted outside Vishn AI or whether they remain interested.",stats:[{label:"Overdue records",value:leads.length}],items,meta:"Source: customer workspace sales records · due dates compared with the current date."}};
}
async function tasksAnswer(){
 const data=await request("/api/customer/sales/tasks"),tasks=Array.isArray(data.tasks)?data.tasks:[];
 const items=tasks.slice(0,12).map(x=>({title:x.title||"Untitled task",description:[x.priority||"priority not set",x.status||"status not set",x.due_at?"Due "+fmtDate(x.due_at):"No due date"].join(" · ")}));
 return {text:tasks.length?"These are the open internal tasks currently recorded.":"No open internal tasks are currently recorded.",detail:{description:"Tasks are internal review work. Their presence does not mean a customer-facing action has been completed.",stats:[{label:"Open tasks returned",value:tasks.length}],items,meta:"Source: customer workspace task queue."}};
}
async function reviewAnswer(prompt){
 const objective=String(prompt||"Review revenue operations and prepare evidence-backed internal work products.").trim().slice(0,1200);
 const data=await request("/api/customer/sales/agent/operate",{method:"POST",body:JSON.stringify({objective})});
 const assets=data.assets||[];
 const stats=[
  {label:"Workstreams completed",value:String(data.completed_workstreams??0)+"/"+String(data.workstream_count??0)},
  {label:"Deliverables produced",value:assets.length},
  {label:"Opportunities reviewed",value:data.input_count??0},
  {label:"Workstreams failed",value:data.failed_workstreams??0}
 ];
 const items=(data.steps||[]).map(step=>({title:step.title||step.agent_key,description:step.summary||step.error||step.status}));
 return {
  text:"Vishn AI completed "+(data.completed_workstreams??0)+" of "+(data.workstream_count??0)+" evidence-selected workstreams and saved "+assets.length+" source-linked work products.",
  detail:{
   description:"Central Intelligence built the canonical state and selected only workstreams warranted by this authenticated workspace. Each work product is tied to recorded source fields. Review every asset before accepting it. Vishn AI does not generate customer messages or change external systems.",
   stats,items,assets,
   meta:"JOB "+data.job_id+" · "+data.model+" · "+data.status.toUpperCase()+" · HUMAN REVIEW REQUIRED"
  }
 };
}
async function searchAnswer(prompt){
 const data=await request("/api/customer/sales/leads");
 const q=prompt.toLowerCase().replace(/^(find|search|show|look up)\s+(for\s+)?/,"").trim();
 if(!q)return {text:"Add a company, contact, stage or keyword to search.",detail:{description:"No records were queried because the search term was empty."}};
 const matches=(data.leads||[]).filter(x=>[x.name,x.company,x.email,x.role,x.need,x.stage].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,12);
 return {text:matches.length?"I found matching opportunity records.":"No matching opportunity records were found in this workspace.",detail:{description:"Matches are based on text in the current workspace records; they are not an assessment of customer intent.",stats:[{label:"Matching records",value:matches.length}],items:matches.map(x=>({title:x.company||x.name||"Unnamed opportunity",description:[x.name,x.stage,x.email].filter(Boolean).join(" · ")||"No additional contact details recorded"})),meta:"Source: customer workspace sales records."}};
}
async function answer(prompt){
 const q=prompt.toLowerCase();
 if(/\\b(help|what can you do|capabilit)/.test(q))return {text:"I can run the Vishn AI operating cycle against the current workspace. Central Intelligence builds the canonical state, selects only workstreams justified by evidence, verifies source fields and produces internal work products for operator review. The workstreams cover pipeline diagnostics, opportunity strategy, customer continuity and revenue review. Vishn AI does not generate customer-facing messages or execute external actions. I can also inspect overdue follow-ups, open tasks and pipeline values.",detail:{description:"Vishn AI does not send messages, contact customers, change prices, negotiate, close deals or modify external systems. Every generated asset remains a draft until you review it.",items:[{title:"Run Vishn AI operating cycle",description:"Evaluate the canonical workspace state and activate only evidence-relevant workstreams."},{title:"Review my pipeline",description:"Analyse current opportunities and produce evidence-backed actions."},{title:"Prepare opportunity briefs",description:"Create internal next-step briefs for active opportunities."},{title:"Show overdue follow-ups",description:"List open records with past follow-up dates."}]}};
 if(/\b(review|analyse|analyze|priorit|revenue review|run nodus|operating cycle|workstream|opportunity briefs|delegate)\b/.test(q))return reviewAnswer(prompt);
 if(/\b(overdue|follow.?ups? due|past due)\b/.test(q))return overdueAnswer();
 if(/\b(tasks?|task queue|work queue)\b/.test(q))return tasksAnswer();
 if(/\b(find|search|look up)\b/.test(q))return searchAnswer(prompt);
 if(/\b(pipeline|opportunit|deal value|revenue value|by currency|snapshot)\b/.test(q))return pipelineAnswer();
 return {text:"I can answer from the current workspace records, but this request is outside the supported operations in this release.",detail:{description:"No action was taken. Try a pipeline review, overdue follow-up check, open-task summary, pipeline value by currency, or an opportunity-record search. Vishn AI does not perform external customer communications or commercial commitments."}};
}
let busy=false;
submitPrompt=async()=>{
 const prompt=input.value.trim();if(!prompt||busy)return;
 input.value="";input.style.height="";
 addMessage("user",prompt);
 busy=true;send.disabled=true;send.textContent="…";
 const pending=addMessage("assistant","Checking the workspace records…");
 try{const result=await answer(prompt);pending.textNode.textContent=result.text;if(result.detail)appendDetail(pending.body,result.detail);}
 catch(error){pending.textNode.textContent=error.message;pending.body.append(create("div","nodus-chat-meta","No successful operation was confirmed. Check the workspace connection and retry if appropriate."));}
 finally{busy=false;send.disabled=false;send.textContent="↑";input.focus();}
};
composer.addEventListener("submit",event=>{event.preventDefault();submitPrompt()});
input.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();submitPrompt()}});
input.addEventListener("input",()=>{input.style.height="auto";input.style.height=Math.min(input.scrollHeight,180)+"px"});
newChat.addEventListener("click",()=>{thread.replaceChildren();welcome.scrollIntoView({behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});input.value="";input.focus()});
})();
