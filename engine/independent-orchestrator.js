import { runCommercialAssurance } from "./commercial-assurance.js";

const LIMITS = Object.freeze({ leads: 200, invoices: 5000, payments: 10000, contracts: 2000, commitments: 5000 });
const text = (value, max = 300) => typeof value === "string" ? value.trim().slice(0, max) : "";
const timestamp = value => { const parsed = Date.parse(value); return Number.isFinite(parsed) ? parsed : null; };
const money = value => value === null || value === undefined || value === "" ? null : Number(value);
const priority = score => score >= 80 ? "critical" : score >= 60 ? "high" : score >= 35 ? "medium" : "low";

function boundedRows(rows, key) {
  if (!Array.isArray(rows)) throw new Error(key + " must be an array");
  if (rows.length > LIMITS[key]) throw new Error(key + " exceeds the configured record limit");
  return rows;
}
function ref(type, id, field) { return { record_type: type, record_id: String(id), field }; }
function finding(agent, category, title, summary, score, refs, action) {
  return { id: agent + ":" + refs.map(item => item.record_type + ":" + item.record_id).join("|") + ":" + category,
    agent_key: agent, category, title, summary, priority_score: score, severity: priority(score),
    source_refs: refs, proposed_internal_action: action, requires_human_review: true };
}
function runReceivables(records, now) {
  const report = runCommercialAssurance({ workspaceId: records.workspaceId, now,
    invoices: records.invoices, payments: records.payments, contracts: [], commitments: [] });
  return { summary: "Reconciled supplied invoice and payment records using explicit currency-safe rules.",
    findings: report.findings.map(item => ({ id: item.id, agent_key: "receivables_agent", category: item.category,
      title: item.title, summary: item.summary, priority_score: item.priority_score, severity: item.severity,
      source_refs: item.evidence.map(e => ref(e.record_type, e.record_id, "record")),
      proposed_internal_action: item.recommended_resolution, requires_human_review: true })),
    diagnostics: report.diagnostics, metrics: report.summary };
}
function runPipeline(leads, now) {
  const findings = [];
  for (const lead of leads) {
    const id = text(lead.id, 120); if (!id) continue;
    const company = text(lead.company || lead.name, 120) || "Opportunity " + id;
    const due = timestamp(lead.next_follow_up_at);
    if (due !== null && due < now.getTime()) findings.push(finding("pipeline_agent", "overdue_follow_up",
      "Recorded follow-up is overdue", company + " has a supplied follow-up date before the analysis time.",
      76, [ref("lead", id, "next_follow_up_at"), ref("lead", id, "stage")],
      "Confirm whether the follow-up remains active, then assign an owner and revised date."));
    if (!text(lead.next_action, 240)) findings.push(finding("pipeline_agent", "missing_next_action",
      "Next action is not recorded", company + " has no next_action value in the supplied record.",
      48, [ref("lead", id, "next_action"), ref("lead", id, "stage")],
      "Ask the accountable operator to record the next internal step."));
    if (!text(lead.stage, 80)) findings.push(finding("pipeline_agent", "missing_stage",
      "Opportunity stage is missing", company + " has no stage value in the supplied record.",
      28, [ref("lead", id, "stage")],
      "Reconcile the current stage against the authoritative sales record."));
  }
  return { summary: "Checked supplied opportunity dates, stages and next-action fields.",
    findings: findings.slice(0, 40), diagnostics: [], metrics: { leads_reviewed: leads.length } };
}
function runCommitments(records, now) {
  const report = runCommercialAssurance({ workspaceId: records.workspaceId, now,
    invoices: [], payments: [], contracts: records.contracts, commitments: records.commitments });
  return { summary: "Checked renewal windows, notice dates and outstanding commitment deadlines.",
    findings: report.findings.map(item => ({ id: item.id, agent_key: "commitments_agent", category: item.category,
      title: item.title, summary: item.summary, priority_score: item.priority_score, severity: item.severity,
      source_refs: item.evidence.map(e => ref(e.record_type, e.record_id, "record")),
      proposed_internal_action: item.recommended_resolution, requires_human_review: true })),
    diagnostics: report.diagnostics, metrics: report.summary };
}
function runOpportunityStrategy(leads, now) {
  const ranked = leads.map(lead => {
    const id = text(lead.id, 120), due = timestamp(lead.next_follow_up_at);
    let score = 0; const reasons = [], refs = [];
    if (due !== null && due < now.getTime()) { score += 35; reasons.push("recorded follow-up is overdue"); refs.push(ref("lead", id, "next_follow_up_at")); }
    if (!text(lead.next_action, 240)) { score += 20; reasons.push("next action is missing"); refs.push(ref("lead", id, "next_action")); }
    if (text(lead.stage, 80).toLowerCase() === "proposal") { score += 20; reasons.push("record is at proposal stage"); refs.push(ref("lead", id, "stage")); }
    const value = money(lead.deal_value);
    if (Number.isFinite(value) && value >= 10000) { score += 15; reasons.push("recorded deal value is at least 10,000"); refs.push(ref("lead", id, "deal_value")); }
    if (timestamp(lead.last_contacted_at) === null) { score += 10; reasons.push("last-contacted date is not supplied"); refs.push(ref("lead", id, "last_contacted_at")); }
    return { lead, id, score: Math.min(100, score), reasons, refs };
  }).filter(item => item.id && item.score > 0).sort((a,b) => b.score-a.score).slice(0, 8);
  return { summary: "Ranked opportunities using explicit urgency and completeness rules; no probability-of-win estimate is inferred.",
    findings: ranked.map(item => finding("opportunity_agent", "priority_candidate",
      "Opportunity needs operator attention: " + (text(item.lead.company || item.lead.name, 100) || item.id),
      "Rule signals: " + item.reasons.join("; ") + ".", item.score, item.refs,
      "Review the cited fields, confirm commercial context and choose an accountable next action.")),
    diagnostics: [], metrics: { opportunities_ranked: ranked.length } };
}
export function verifyAndCoordinate(outputs, allowedIds) {
  const checks = [], accepted = [], rejected = [];
  for (const output of outputs) {
    for (const item of output.findings || []) {
      const refs = Array.isArray(item.source_refs) ? item.source_refs : [];
      const valid = refs.length > 0 && refs.every(source => allowedIds[source.record_type]?.has(String(source.record_id)));
      if (!valid) { rejected.push({ finding_id: item.id, reason: "Missing or unresolved source reference" }); continue; }
      accepted.push(item);
    }
  }
  const unique = [...new Map(accepted.map(item => [item.id, item])).values()]
    .sort((a,b) => b.priority_score-a.priority_score || a.title.localeCompare(b.title));
  checks.push("Each retained finding has at least one source reference that resolves to a supplied record.");
  checks.push("Findings are sorted by explicit deterministic priority rules; no model inference was used.");
  checks.push("Unsupported findings were discarded: " + rejected.length + ".");
  checks.push("No external action was executed; every proposed action requires human review.");
  const top = unique.slice(0, 8);
  const assets = [{
    agent_key: "central_coordinator", asset_type: "coordinated_decision_brief",
    title: "Coordinated operating brief",
    content_markdown: [
      "## Objective", "Review the supplied synthetic business records and identify the highest-priority internal work.",
      "", "## Priority findings",
      ...(top.length ? top.map((item,index) => (index+1)+". **"+item.title+"** ("+item.severity+"): "+item.summary+" Next: "+item.proposed_internal_action) : ["No configured exception was detected in the supplied fields. This is not proof that the business has no risk."]),
      "", "## Coordination result", "Specialist findings were independently produced, source-checked and ranked by explicit rules.",
      "", "## Limits", "This is a deterministic demonstration on synthetic records. It is not an audit, forecast, legal opinion or customer result. Human review is required."
    ].join("\n"),
    provenance: { source: "synthetic_demo_records", verification: "source_reference_check_passed", source_refs: top.flatMap(item=>item.source_refs).slice(0,32) }
  }];
  assets.push(...top.map(item => ({
    agent_key: item.agent_key, asset_type: item.category, title: item.title,
    content_markdown: item.summary + "\n\n**Proposed internal review:** " + item.proposed_internal_action +
      "\n\n**Priority:** " + item.severity + " (" + item.priority_score + "/100 rule score)." +
      "\n\n**Evidence:** " + item.source_refs.map(source=>source.record_type+":"+source.record_id+"."+source.field).join(", "),
    provenance: { source: "synthetic_demo_records", verification: "source_reference_check_passed", source_refs: item.source_refs }
  })));
  return { accepted: unique, rejected, checks, assets };
}

export async function runIndependentOrchestration({ workspaceId, objective, leads = [], invoices = [], payments = [], contracts = [], commitments = [], now = new Date() } = {}) {
  const tenant = text(workspaceId, 160), goal = text(objective, 1200);
  if (!tenant) throw new Error("workspaceId is required");
  if (!goal) throw new Error("A non-empty objective is required");
  const at = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(at.getTime())) throw new Error("A valid analysis timestamp is required");
  const input = { workspaceId: tenant, leads: boundedRows(leads,"leads"), invoices: boundedRows(invoices,"invoices"),
    payments: boundedRows(payments,"payments"), contracts: boundedRows(contracts,"contracts"),
    commitments: boundedRows(commitments,"commitments") };
  const started = Date.now();
  const assignments = [
    { agent_key:"receivables_agent", title:"Receivables and payment integrity", responsibility:"Invoice/payment reconciliation and exception detection." },
    { agent_key:"pipeline_agent", title:"Pipeline integrity", responsibility:"Overdue follow-ups, missing stages and next actions." },
    { agent_key:"commitments_agent", title:"Commitment and renewal monitoring", responsibility:"Overdue commitments and contract renewal windows." },
    { agent_key:"opportunity_agent", title:"Opportunity prioritisation", responsibility:"Rank explicit opportunity attention signals without win-probability claims." }
  ];
  const jobs = [
    () => runReceivables(input, at.toISOString()),
    () => runPipeline(input.leads, at),
    () => runCommitments(input, at.toISOString()),
    () => runOpportunityStrategy(input.leads, at)
  ];
  const settled = await Promise.allSettled(jobs.map(async job => {
    const jobStarted = Date.now();
    const value = await job();
    return { value, execution_ms: Date.now() - jobStarted };
  }));
  const steps = settled.map((result,index) => {
    const assignment = assignments[index], ok = result.status === "fulfilled";
    const output = ok ? result.value.value : { summary:"Specialist failed; no deliverable was fabricated.", findings:[], diagnostics:[], metrics:{} };
    return { ...assignment, status:ok?"completed":"failed", model:"deterministic", execution_ms:ok?result.value.execution_ms:null,
      summary:output.summary, findings:output.findings, diagnostics:output.diagnostics, metrics:output.metrics,
      error:ok?null:text(result.reason?.message || "Specialist failed",300) };
  });
  const successful = steps.filter(step=>step.status==="completed").length;
  const allowedIds = {
    lead: new Set(input.leads.map(row=>String(row.id||"")).filter(Boolean)),
    invoice: new Set(input.invoices.map(row=>String(row.id||"")).filter(Boolean)),
    payment: new Set(input.payments.map(row=>String(row.id||"")).filter(Boolean)),
    contract: new Set(input.contracts.map(row=>String(row.id||"")).filter(Boolean)),
    commitment: new Set(input.commitments.map(row=>String(row.id||"")).filter(Boolean))
  };
  const coordinated = verifyAndCoordinate(steps, allowedIds);
  const findings = coordinated.accepted;
  const duration = Date.now()-started;
  const status = successful===steps.length ? "completed" : successful ? "partial_failure" : "failed";
  return { ok:status!=="failed", status, engine_mode:"model_free_deterministic", model:"none",
    model_calls:0, objective:goal, workspace_id:tenant, generated_at:at.toISOString(), duration_ms:duration,
    orchestration:{ mode:"parallel_specialists_shared_supervisor", assigned:assignments.length,
      completed:successful, failed:steps.length-successful, coordination_policy:"source_resolve_then_rank",
      assignments, supervisor:{status:"completed",checks:coordinated.checks,rejected_findings:coordinated.rejected.length}},
    workstream_count:steps.length, completed_agents:successful, failed_agents:steps.length-successful,
    steps, findings, assets:coordinated.assets, supervisor:{status:"completed",checks:coordinated.checks,
      rejected:coordinated.rejected,human_review_required:true},
    execution_boundary:{external_actions:false,records_mutated:false,customer_data:false,human_review_required:true} };
}
