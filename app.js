const toast=document.getElementById('toast');let toastTimer;function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2800)}
const views={overview:['Good work starts with clarity.','A single view of priorities, decisions and work in motion.','Work that needs attention'],intelligence:['Understand before you act.','Business context, decision support and operational reasoning.','Intelligence workspace'],workflows:['Make repeatable work reliable.','Coordinate tasks, approvals, exceptions and outcomes.','Workflow operations'],customers:['Keep every commitment in context.','Customer relationships, onboarding and service delivery.','Customer operations'],analytics:['See the signals that matter.','Operational performance, bottlenecks and decision-ready insight.','Business intelligence'],approvals:['Keep authority where it belongs.','Review consequential actions before execution.','Awaiting human review'],settings:['Control the operating environment.','Manage permissions, integrations and workspace configuration.','Workspace configuration']};
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-view]').forEach(b=>b.classList.remove('selected'));button.classList.add('selected');const v=views[button.dataset.view];document.getElementById('crumb').textContent=button.dataset.view.toUpperCase();document.getElementById('view-title').textContent=v[0];document.getElementById('view-subtitle').textContent=v[1];document.getElementById('task-heading').textContent=v[2]}));
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{document.getElementById('chat-input').value=button.dataset.prompt;document.getElementById('chat-input').focus()}));
document.getElementById('demo-chat').addEventListener('submit',e=>{e.preventDefault();const value=document.getElementById('chat-input').value.trim();if(!value)return;notify('Preview only: connect the Vishn AI intelligence service to enable responses.');document.getElementById('chat-input').value=''});
document.getElementById('create-task').addEventListener('click',()=>notify('Task creation requires the authenticated Vishn AI workspace backend.'));
document.getElementById('show-all').addEventListener('click',()=>notify('This is a demonstration workspace. No live task records are connected.'));
document.querySelector('.menu').addEventListener('click',()=>{const nav=document.querySelector('.nav nav');const open=nav.classList.toggle('mobile-open');document.querySelector('.menu').setAttribute('aria-expanded',String(open))});
document.querySelectorAll('.nav nav a').forEach(a=>a.addEventListener('click',()=>document.querySelector('.nav nav').classList.remove('mobile-open')));

const leadForm=document.getElementById('lead-form');
if(leadForm){
 leadForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=document.getElementById('lead-submit');
  const status=document.getElementById('lead-status');
  const payload=Object.fromEntries(new FormData(leadForm).entries());
  submit.disabled=true;status.textContent='Submitting your enquiry…';
  try{
   const response=await fetch('/api/leads',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Enquiry could not be submitted.');
   leadForm.reset();status.textContent='Enquiry received. It is now in the Vishn AI sales pipeline.';
  }catch(error){status.textContent=error.message==='Failed to fetch'?'The enquiry service is not available yet. Please try again shortly.':error.message;}
  finally{submit.disabled=false;}
 });
}
