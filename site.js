const $=id=>document.getElementById(id);
const topbar=$('topbar');
const onScroll=()=>topbar?.classList.toggle('scrolled',window.scrollY>16);
window.addEventListener('scroll',onScroll,{passive:true});onScroll();
const menu=$('mobile-menu'),nav=$('main-nav');
menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu?.setAttribute('aria-expanded','false');}));
const tabs=[...document.querySelectorAll('.lab-nav')];
const panels=[...document.querySelectorAll('.lab-panel')];
const titles={overview:'Morning pipeline review',evidence:'Evidence behind the flags',actions:'Proposed internal work',run:'Run record and verification'};
function activateTab(name){tabs.forEach(t=>t.classList.toggle('active',t.dataset.tab===name));panels.forEach(p=>p.classList.toggle('active',p.id==='panel-'+name));$('lab-title').textContent=titles[name]||titles.overview;}
tabs.forEach(t=>t.addEventListener('click',()=>activateTab(t.dataset.tab)));
const run=$('run-analysis');
run?.addEventListener('click',()=>{
 if(run.disabled)return;
 run.disabled=true;run.textContent='Reviewing sample…';
 $('run-state').textContent='Review in progress';
 $('run-substate').textContent='Applying deterministic sample rules';
 $('trace-status').textContent='RUNNING';
 const steps=[...document.querySelectorAll('#panel-overview .trace-line')];
 steps.forEach(s=>{s.classList.remove('complete');s.querySelector('span').textContent='WAITING';});
 let i=0;
 const advance=()=>{
   if(i<steps.length){steps[i].classList.add('complete');steps[i].querySelector('span').textContent='CHECKED';i++;setTimeout(advance,260);return;}
   $('run-state').textContent='Review complete';
   $('run-substate').textContent='3 sample records flagged · 3 internal actions proposed';
   $('trace-status').textContent='COMPLETE';
   $('record-title').textContent='Sample review completed.';
   $('record-copy').textContent='Four review stages completed in this browser session. Three evidence-backed sample priorities were identified. No external action was taken and no customer data was transmitted.';
   $('record-verify').textContent='LOCAL CHECK';
   run.disabled=false;run.innerHTML='Run sample again <span>↗</span>';
   activateTab('actions');
 };
 setTimeout(advance,250);
});
