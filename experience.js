(()=>{
 const $=(id)=>document.getElementById(id);
 const menu=$('menu'),nav=$('nav');
 if(menu&&nav){
  menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu')});
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}));
 }
 const cycle={
  understand:{kicker:'BUSINESS CONTEXT / 01',title:'Understand the business before touching the pipeline.',copy:"NODUS builds a working model of the company's offer, customers, sales motion, constraints, targets and operating preferences. New work begins with relevant history, not a blank prompt.",rows:[['01','Objectives and revenue model mapped','CONTEXT'],['02','Customer and offer history structured','MEMORY'],['03','Permissions and operating boundaries loaded','CONTROL']]},
  decide:{kicker:'COMMERCIAL INTELLIGENCE / 02',title:'Determine which work deserves attention.',copy:'The system evaluates available evidence against business rules, urgency, value, confidence and risk. Recommendations retain their sources and disclose missing information.',rows:[['01','Pipeline activity and recency examined','EVIDENCE'],['02','Exceptions and follow-up gaps ranked','PRIORITY'],['03','Recommendation and rationale recorded','DECISION']]},
  coordinate:{kicker:'CONTROLLED EXECUTION / 03',title:'Move from recommendation to authorised work.',copy:'Each proposed action is checked against workspace permissions, configured policies and required approvals. The system distinguishes a prepared action from one that has been authorised and executed.',rows:[['01','Action plan and owner established','OWNERSHIP'],['02','Permission and approval checks applied','POLICY'],['03','Execution attempt and response recorded','AUDIT']]},
  verify:{kicker:'OUTCOME VERIFICATION / 04',title:'Check the result before reporting completion.',copy:'A separate verification pass reads the resulting state and compares it with the expected outcome. Discrepancies are recorded for reconciliation; uncertain results are not presented as success.',rows:[['01','Persisted state read back','READ-BACK'],['02','Expected and actual outcomes compared','CHECK'],['03','Discrepancy recorded or outcome confirmed','RESULT']]}
 };
 const tabs=[...document.querySelectorAll('[data-cycle]')];
 function showCycle(key){
  const d=cycle[key];if(!d)return;
  tabs.forEach(b=>{const on=b.dataset.cycle===key;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))});
  $('cycle-kicker').textContent=d.kicker;$('cycle-title').textContent=d.title;$('cycle-copy').textContent=d.copy;
  $('cycle-records').replaceChildren(...d.rows.map(([n,t,s])=>{const row=document.createElement('div'),i=document.createElement('i'),span=document.createElement('span'),b=document.createElement('b');i.textContent=n;span.textContent=t;b.textContent=s;row.append(i,span,b);return row;}));
 }
 tabs.forEach(b=>b.addEventListener('click',()=>showCycle(b.dataset.cycle)));
 const business={
  commerce:{title:'Recover qualified repeat demand.',summary:'Identify customers with a prior purchase pattern, check available context and prepare a relevant follow-up for review.',observe:['Read customer and order context','Review available order history, customer status and prior interactions.'],decide:['Rank relevant opportunities','Use evidence, recency and business rules to prioritise the next action.'],prepare:['Prepare a reviewable action','Create a draft with its source evidence and approval requirement.']},
  b2b:{title:'Restore momentum in qualified accounts.',summary:'Identify opportunities without a current next step, examine account history and prepare owner-led follow-up.',observe:['Review account and opportunity history','Read stage changes, prior conversations, open commitments and account ownership.'],decide:['Identify stalled opportunities','Compare stage age, buying signals, deal value and recorded blockers.'],prepare:['Prepare an owner action brief','Set out the recommended next step, evidence and approval boundary.']},
  saas:{title:'Address trial and renewal risk.',summary:'Review account activity and lifecycle signals to identify trials or renewals that require timely attention.',observe:['Read account lifecycle signals','Review trial activity, product engagement, renewal dates and prior support context.'],decide:['Prioritise accounts for review','Rank by lifecycle stage, activity, contract context and confidence.'],prepare:['Prepare a customer success action','Create a contextual follow-up draft for an authorised team member.']},
  services:{title:'Improve proposal follow-through.',summary:'Connect incoming enquiries, qualification notes and proposal status to establish the next responsible action.',observe:['Review enquiry and proposal records','Read service requirements, qualification notes, proposal dates and owner history.'],decide:['Identify follow-up priorities','Compare fit, proposal age, client response and delivery capacity.'],prepare:['Prepare a structured follow-up','Draft a relevant next step with its context and review requirement.']}
 };
 let selected='commerce',running=false;
 function setBusiness(key){
  selected=key;const d=business[key];if(!d)return;
  document.querySelectorAll('[data-business]').forEach(b=>{const on=b.dataset.business===key;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))});
  $('studio-title').textContent=d.title;$('studio-summary').textContent=d.summary;
  [['observe',d.observe],['decide',d.decide],['prepare',d.prepare]].forEach(([id,values])=>{$('studio-'+id+'-title').textContent=values[0];$('studio-'+id+'-copy').textContent=values[1]});
  document.querySelectorAll('.studio-step').forEach(s=>{s.classList.remove('complete','current');s.querySelector('.step-state').textContent='READY'});
  $('studio-result').textContent='Select a business context, then run the sample workflow.';
  $('studio-run').disabled=false;$('studio-run').innerHTML='Run sample workflow <span>↗</span>';
 }
 document.querySelectorAll('[data-business]').forEach(b=>b.addEventListener('click',()=>{if(!running)setBusiness(b.dataset.business)}));
 const run=$('studio-run');
 if(run)run.addEventListener('click',()=>{
  if(running)return;running=true;run.disabled=true;run.textContent='Running sample…';
  const steps=[...document.querySelectorAll('.studio-step')];steps.forEach(s=>{s.classList.remove('complete','current');s.querySelector('.step-state').textContent='READY'});
  const messages=['Reading sample business records…','Applying the illustrative decision rules…','Preparing a reviewable action…'];
  let i=0;
  const advance=()=>{
   if(i>0){steps[i-1].classList.remove('current');steps[i-1].classList.add('complete');steps[i-1].querySelector('.step-state').textContent='CHECKED'}
   if(i<steps.length){steps[i].classList.add('current');steps[i].querySelector('.step-state').textContent='IN PROGRESS';$('studio-result').textContent=messages[i];i++;window.setTimeout(advance,720)}
   else{$('studio-result').textContent='Sample complete. A draft action is ready for human review; no external action was performed.';run.disabled=false;run.textContent='Run again ↗';running=false}
  };advance();
 });
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!reduce&&'IntersectionObserver'in window){
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}}),{threshold:.1});
  document.querySelectorAll('.section-index,.split-heading,.difference-grid,.capability,.operations-grid article,.agent-system,.studio-frame,.market-grid article,.control-grid article').forEach(el=>{el.classList.add('reveal');observer.observe(el)});
 }
})();