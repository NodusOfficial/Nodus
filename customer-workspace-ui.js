(()=>{
"use strict";
const shell=document.querySelector("main.shell");
const header=shell?.querySelector(".top");
if(!shell||!header||shell.querySelector(".workspace-nav"))return;
const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;
const definitions=[
 {label:"Overview",selector:".metrics",id:"workspace-overview"},
 {label:"Business context",selector:"#business-profile-form",id:"workspace-business-context"},
 {label:"Opportunities",selector:"#leads",id:"workspace-opportunities"},
 {label:"Interactions",selector:"#activity-form",id:"workspace-interactions"},
 {label:"Import",selector:"#lead-csv",id:"workspace-import"},
 {label:"Agent review",selector:"#run",id:"workspace-agent-review"},
 {label:"Tasks",selector:"#tasks",id:"workspace-task-queue"},
 {label:"Add opportunity",selector:"#lead-form",id:"workspace-add-opportunity"}
];
const entries=definitions.map(item=>{
 const node=shell.querySelector(item.selector);
 if(!node)return null;
 const target=node.matches(".metrics")?node:node.closest(".panel")||node;
 target.id=item.id;
 return {...item,target};
}).filter(Boolean);
if(!entries.length)return;
const nav=document.createElement("nav");
nav.className="workspace-nav";
nav.setAttribute("aria-label","Workspace sections");
const links=document.createElement("div");
links.className="workspace-nav-links";
const linkById=new Map();
for(const item of entries){
 const a=document.createElement("a");
 a.className="workspace-nav-link";
 a.href="#"+item.id;
 a.textContent=item.label;
 a.addEventListener("click",()=>setActive(item.id));
 links.append(a);linkById.set(item.id,a);
}
const tools=document.createElement("div");tools.className="workspace-nav-tools";
const openButton=document.createElement("button");
openButton.type="button";openButton.className="workspace-command-trigger";
openButton.setAttribute("aria-label","Open workspace navigation");
openButton.innerHTML='<span>Find anything</span><kbd>Ctrl K</kbd>';
tools.append(openButton);nav.append(links,tools);header.insertAdjacentElement("afterend",nav);
function setActive(id){for(const [key,a] of linkById){if(key===id)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")}}
setActive(entries[0].id);
const dialog=document.createElement("dialog");
dialog.className="workspace-command-dialog";
dialog.setAttribute("aria-labelledby","workspace-command-title");
const frame=document.createElement("div");frame.className="workspace-command-frame";
const top=document.createElement("div");top.className="workspace-command-top";
const heading=document.createElement("strong");heading.id="workspace-command-title";heading.textContent="Vishn AI / QUICK NAVIGATION";
const close=document.createElement("button");close.type="button";close.className="workspace-command-close";close.setAttribute("aria-label","Close navigation");close.textContent="×";
top.append(heading,close);
const search=document.createElement("input");search.type="search";search.className="workspace-command-input";search.placeholder="Search sections or actions…";search.setAttribute("aria-label","Search workspace commands");search.autocomplete="off";
const results=document.createElement("div");results.className="workspace-command-results";results.setAttribute("role","listbox");results.setAttribute("aria-label","Workspace commands");
const hint=document.createElement("p");hint.className="workspace-command-hint";hint.textContent="↑ ↓ to navigate · Enter to open · Esc to close";
frame.append(top,search,results,hint);dialog.append(frame);document.body.append(dialog);
const commands=[
 ...entries.map(item=>({label:"Go to "+item.label,detail:"Workspace section",target:item.id})),
 {label:"Run revenue review",detail:"Analyse current workspace records",action:"run"},
 {label:"Refresh pipeline",detail:"Reload opportunities and internal tasks",action:"refresh"}
];
let visible=commands.slice(),active=0;
function choose(command){
 if(command.target){const target=document.getElementById(command.target);if(target){target.scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"});setActive(command.target)}}
 if(command.action==="run")document.getElementById("run")?.click();
 if(command.action==="refresh")document.getElementById("refresh")?.click();
 closeDialog();
}
function render(){
 results.replaceChildren();visible=commands.filter(x=>(x.label+" "+x.detail).toLowerCase().includes(search.value.trim().toLowerCase()));
 active=Math.min(active,Math.max(0,visible.length-1));
 if(!visible.length){const empty=document.createElement("p");empty.className="workspace-command-empty";empty.textContent="No matching workspace actions.";results.append(empty);return}
 visible.forEach((command,index)=>{
  const button=document.createElement("button");button.type="button";button.className="workspace-command-item";button.setAttribute("role","option");button.setAttribute("aria-selected",String(index===active));
  const label=document.createElement("strong");label.textContent=command.label;
  const detail=document.createElement("small");detail.textContent=command.detail;
  button.append(label,detail);button.addEventListener("mouseenter",()=>{active=index;syncActive()});button.addEventListener("click",()=>choose(command));results.append(button);
 });
}
function syncActive(){[...results.querySelectorAll("[role=option]")].forEach((node,index)=>node.setAttribute("aria-selected",String(index===active)))}
function openDialog(){search.value="";active=0;render();if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");search.focus()}
function closeDialog(){if(typeof dialog.close==="function"&&dialog.open)dialog.close();else dialog.removeAttribute("open")}
openButton.addEventListener("click",openDialog);close.addEventListener("click",closeDialog);
dialog.addEventListener("click",event=>{if(event.target===dialog)closeDialog()});
search.addEventListener("input",()=>{active=0;render()});
search.addEventListener("keydown",event=>{
 if(event.key==="ArrowDown"&&visible.length){event.preventDefault();active=(active+1)%visible.length;syncActive()}
 if(event.key==="ArrowUp"&&visible.length){event.preventDefault();active=(active-1+visible.length)%visible.length;syncActive()}
 if(event.key==="Enter"&&visible.length){event.preventDefault();choose(visible[active])}
});
document.addEventListener("keydown",event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();openDialog()}
 if(event.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"")){event.preventDefault();openDialog()}
});
if("IntersectionObserver"in window){
 const observer=new IntersectionObserver(items=>{
  const current=items.filter(item=>item.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
  if(current)setActive(current.target.id);
 },{rootMargin:"-105px 0px -62% 0px",threshold:[0,.1,.25,.5]});
 entries.forEach(item=>observer.observe(item.target));
}

/* Fast pipeline search and evidence-safe filters. */
const leadRoot=document.getElementById("leads");
if(leadRoot&&!leadRoot.parentElement.querySelector(".pipeline-filterbar")){
 const bar=document.createElement("div");bar.className="pipeline-filterbar";
 const searchInput=document.createElement("input");searchInput.type="search";searchInput.placeholder="Search name, company, need…";searchInput.setAttribute("aria-label","Search opportunities");
 const stageSelect=document.createElement("select");stageSelect.setAttribute("aria-label","Filter by sales stage");
 [["","All stages"],["new","New"],["qualified","Qualified"],["contacted","Contacted"],["pilot","Pilot"],["proposal","Proposal"],["negotiation","Negotiation"],["won","Won"],["lost","Lost"]].forEach(([value,label])=>stageSelect.add(new Option(label,value)));
 const followSelect=document.createElement("select");followSelect.setAttribute("aria-label","Filter by follow-up date");
 [["","All follow-ups"],["overdue","Overdue"],["upcoming","Upcoming"],["missing","No date recorded"]].forEach(([value,label])=>followSelect.add(new Option(label,value)));
 const count=document.createElement("span");count.className="pipeline-filter-count";count.setAttribute("aria-live","polite");
 const clear=document.createElement("button");clear.type="button";clear.className="pipeline-filter-clear";clear.textContent="Clear";
 bar.append(searchInput,stageSelect,followSelect,count,clear);
 leadRoot.insertAdjacentElement("beforebegin",bar);
 const noMatches=document.createElement("p");noMatches.className="pipeline-filter-empty";noMatches.textContent="No opportunities match these filters.";noMatches.hidden=true;leadRoot.insertAdjacentElement("afterend",noMatches);
 function applyPipelineFilters(){
  const rows=[...leadRoot.querySelectorAll("article.item")];
  const query=searchInput.value.trim().toLowerCase(),stage=stageSelect.value,follow=followSelect.value;
  let shown=0;
  rows.forEach(row=>{
   const stageValue=row.querySelector("select")?.value||"";
   const dateValue=row.querySelector('input[type="date"]')?.value||"";
   let followState="missing";
   if(dateValue){const d=new Date(dateValue+"T00:00:00");const today=new Date();today.setHours(0,0,0,0);followState=d.getTime()<today.getTime()?"overdue":"upcoming"}
   const searchable=row.cloneNode(true);searchable.querySelectorAll("select,input,button").forEach(node=>node.remove());
   const matches=(!query||searchable.textContent.toLowerCase().includes(query))&&(!stage||stageValue===stage)&&(!follow||followState===follow);
   row.hidden=!matches;if(matches)shown++;
  });
  count.textContent=rows.length?("Showing "+shown+" of "+rows.length+" opportunities"):"";noMatches.hidden=!rows.length||shown>0;
 }
 searchInput.addEventListener("input",applyPipelineFilters);
 stageSelect.addEventListener("change",applyPipelineFilters);
 followSelect.addEventListener("change",applyPipelineFilters);
 leadRoot.addEventListener("change",applyPipelineFilters);
 clear.addEventListener("click",()=>{searchInput.value="";stageSelect.value="";followSelect.value="";applyPipelineFilters();searchInput.focus()});
 if("MutationObserver"in window){new MutationObserver(applyPipelineFilters).observe(leadRoot,{childList:true,subtree:true})}
 applyPipelineFilters();
}

})();