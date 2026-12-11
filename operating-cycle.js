import { analyzeSalesPipeline } from "./engine/sales-agent.js";

const DAY = 86400000;
const ago = (now, days) => new Date(now.getTime() - days * DAY).toISOString();
export function buildDemoReport(now = new Date()) {
  const leads = [
    { id:"demo-001", name:"Maya Chen", company:"Northstar Components", stage:"proposal", deal_value:48000, currency:"USD", created_at:ago(now,22), last_contacted_at:ago(now,9), next_follow_up_at:ago(now,5), next_action:"Confirm procurement review" },
    { id:"demo-002", name:"Arjun Rao", company:"Meridian Supply", stage:"qualified", deal_value:25000, currency:"USD", created_at:ago(now,24), last_contacted_at:ago(now,16), next_action:"Prepare fulfilment comparison" },
    { id:"demo-003", name:"Elena Park", company:"Atlas Industrial", stage:"new", deal_value:12000, currency:"USD", created_at:ago(now,2), next_action:"" },
    { id:"demo-004", name:"Noah Patel", company:"Cedar Works", stage:"contacted", deal_value:9000, currency:"USD", created_at:ago(now,14), last_contacted_at:ago(now,1), next_follow_up_at:ago(now,-3), next_action:"Wait for buyer's technical response" },
    { id:"demo-005", name:"Iris Morgan", company:"Harbour Systems", stage:"won", deal_value:30000, currency:"USD", created_at:ago(now,35), last_contacted_at:ago(now,2) }
  ];
  const result = analyzeSalesPipeline({ leads, activities:[], now, tenantId:"public-demo", policy:{ stale_after_days:7 } });
  const flagged = new Set(result.proposals.map(item => item.lead_id));
  const totals = {};
  for (const lead of leads) if (flagged.has(lead.id) && Number(lead.deal_value)>0 && lead.currency) {
    const currency = String(lead.currency).toUpperCase();
    totals[currency] = (totals[currency] || 0) + Number(lead.deal_value);
  }
  return { ...result, value_under_review_by_currency:totals };
}
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const money = totals => Object.entries(totals).map(([currency, amount]) => new Intl.NumberFormat("en-US",{style:"currency",currency,maximumFractionDigits:0}).format(amount)).join(" · ") || "Not recorded";
function render(report) {
  const s = report.summary;
  document.querySelector("#active").textContent = s.active_leads_reviewed;
  document.querySelector("#attention").textContent = s.proposals;
  document.querySelector("#overdue").textContent = s.overdue_follow_ups;
  document.querySelector("#value").textContent = money(report.value_under_review_by_currency);
  document.querySelector("#findings").innerHTML = report.proposals.length ? report.proposals.map(p => {
    const evidence = p.evidence.map(e => e.finding.replaceAll("_"," ") + (Number.isFinite(e.days) ? " · "+e.days+"d" : "")).join(" / ");
    return '<article class="finding"><div class="finding-head"><h3>'+esc(p.title)+'</h3><span class="pill">SCORE '+p.priority_score+'</span></div><p>'+esc(p.description)+'</p><div class="evidence">REASON: '+esc(p.reason.replaceAll("_"," "))+' · '+esc(evidence)+'</div></article>';
  }).join("") : '<p class="foot">No exceptions found in this sample.</p>';
  document.querySelector("#tasks").innerHTML = report.proposals.length ? report.proposals.map(p =>
    '<article class="task"><strong>'+esc(p.title)+'</strong><span>'+esc(p.description)+' · HUMAN REVIEW REQUIRED · INTERNAL TASK ONLY</span></article>'
  ).join("") : '<p class="foot">No internal tasks proposed.</p>';
  document.querySelector("#status").textContent = "Analysis complete · "+report.generated_at+" · deterministic engine · external actions: none";
}
if (typeof document !== "undefined") {
document.querySelector("#run").addEventListener("click", () => {
  const button = document.querySelector("#run");
  button.disabled = true;
  try { render(buildDemoReport()); }
  catch (error) { document.querySelector("#status").textContent = "Analysis failed: "+error.message; }
  finally { button.disabled = false; }
});
  render(buildDemoReport());
}
