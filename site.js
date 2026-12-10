const byId=id=>document.getElementById(id);
const header=byId('site-header');
const onScroll=()=>header?.classList.toggle('scrolled',window.scrollY>24);
window.addEventListener('scroll',onScroll,{passive:true});onScroll();
byId('menu-toggle')?.addEventListener('click',()=>byId('main-nav')?.classList.toggle('open'));
document.querySelectorAll('#main-nav a').forEach(a=>a.addEventListener('click',()=>byId('main-nav')?.classList.remove('open')));
const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target)}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
const form=byId('diagnostic-form');
form?.addEventListener('submit',event=>{
 event.preventDefault();
 const open=Number(byId('open-count').value),overdue=Number(byId('overdue-count').value),missing=Number(byId('missing-count').value),stale=Number(byId('stale-count').value);
 const out=byId('diagnostic-output');
 if(!Number.isInteger(open)||open<1||[overdue,missing,stale].some(n=>!Number.isInteger(n)||n<0||n>open)){out.innerHTML='<span class="tag">INPUT CHECK</span><h3>Review the figures.</h3><p>Use whole numbers. Each issue count must be between zero and the number of open opportunities.</p>';return}
 const rows=[{label:'Overdue follow-ups',value:overdue},{label:'Missing next steps',value:missing},{label:'Inactive for 14+ days',value:stale}].map(x=>({...x,rate:x.value/open*100})).sort((a,b)=>b.rate-a.rate);
 const exposed=rows.reduce((s,x)=>s+x.value,0);
 const overlap='Issue categories can overlap; the combined count is not a count of unique deals.';
 const first=rows[0];
 out.innerHTML='<span class="tag">SAMPLE DIAGNOSTIC · LOCAL CALCULATION</span><h3>'+ (first.rate>=30?'A material operating gap is visible.':first.rate>=12?'There are follow-up gaps worth reviewing.':'The sample shows relatively low recorded exposure.')+'</h3><p>'+open+' open opportunities reviewed. Start with '+first.label.toLowerCase()+'.</p>'+rows.map(x=>'<div class="result-row"><span>'+x.label+'<small style="display:block;color:#858171;margin-top:4px">'+x.value+' of '+open+' records</small></span><b>'+x.rate.toFixed(1)+'%</b></div>').join('')+'<div class="result-callout">'+overlap+' NODUS ranks records using their underlying evidence; this sample calculator does not inspect a CRM or predict revenue.</div><p style="margin-top:20px"><a class="text-link" href="/assessment.html">Run the full browser-local assessment ↗</a></p>';
});
