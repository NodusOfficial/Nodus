import { orchestrateObjective } from "./agent-runtime.js";
import { createAgentPlanner, createReasoningAgent } from "./model-adapter.js";

const MAX_LEADS = 80;
const MAX_ACTIVITY = 160;
const MAX_FINDINGS = 3;
const MAX_ASSETS = 2;
const PORTFOLIO_ASSET_TYPES = new Set(["pipeline_exception_report","data_quality_checklist","revenue_operations_memo"]);
const FIELD_ALLOWLIST = new Set([
  "name","company","role","need","stage","deal_value","currency","sales_notes",
  "next_follow_up_at","last_contacted_at","next_action","created_at",
  "activity_type","activity_body","activity_created_at","outcome_type",
  "recorded_value","outcome_occurred_at","verification_status"
]);

// These are internal capabilities of one NODUS operating system, not independent
// products. Central Intelligence selects only the workstreams justified by evidence.
const WORKSTREAMS = [
  {
    key:"pipeline_diagnostics",
    title:"Pipeline diagnostics",
    purpose:"Diagnose operational exceptions, missing evidence, stale records and data-quality problems in the supplied revenue system.",
    assetTypes:["pipeline_exception_report","data_quality_checklist"]
  },
  {
    key:"opportunity_strategy",
    title:"Opportunity strategy",
    purpose:"Turn independently verified Central Intelligence priorities into specific internal action briefs. Each brief must cite the opportunity and a concrete next internal step.",
    assetTypes:["opportunity_action_brief"]
  },
  {
    key:"customer_continuity",
    title:"Customer continuity",
    purpose:"Prepare an internal contact-readiness or meeting brief from recorded customer history. Identify confirmed context, missing information and questions an authorised operator should resolve. Never write customer-facing messages, scripts or outreach copy.",
    assetTypes:["contact_readiness_brief","meeting_brief"]
  },
  {
    key:"revenue_review",
    title:"Revenue review",
    purpose:"Deterministically compile a portfolio-level revenue memo from recorded outcome rows and source-linked metrics. Label operator-reported outcomes; never claim causality or guaranteed improvement.",
    assetTypes:["revenue_operations_memo"]
  }
];

function parseModelJson(value) {
  if (value?.response && typeof value.response === "object" && !Array.isArray(value.response)) return value.response;
  const raw = typeof value?.response === "string" ? value.response : typeof value === "string" ? value : "";
  if (!raw || raw.length > 18000) throw new Error("Model response was empty or exceeded the output limit");
  const cleaned = raw.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Workstream output must be a JSON object");
  return parsed;
}

function safeText(value, limit=5000) {
  return typeof value === "string" ? value.trim().slice(0,limit) : "";
}

function sourceIndexFor(leads, activities, outcomes) {
  const index = new Map();
  const add = (leadId, fields) => {
    const id = String(leadId || "");
    if (!id) return;
    const set = index.get(id) || new Set();
    for (const field of fields) if (FIELD_ALLOWLIST.has(field)) set.add(field);
    index.set(id, set);
  };
  for (const lead of leads) add(lead.id, Object.entries(lead).filter(([,value])=>value!==undefined).map(([field])=>field));
  for (const activity of activities) if (index.has(String(activity.lead_id || ""))) add(activity.lead_id, Object.keys(activity).filter(field=>field!=="lead_id"));
  for (const outcome of outcomes) if (index.has(String(outcome.lead_id || ""))) add(outcome.lead_id, Object.keys(outcome).filter(field=>field!=="lead_id"));
  return index;
}

function validateWorkstreamOutput(workstream, output, sourceIndex) {
  const validRefs = refs => Array.isArray(refs) ? refs.filter(ref => {
    const leadId = String(ref?.lead_id || "");
    const field = String(ref?.field || "");
    return !!ref && typeof ref === "object" && sourceIndex.has(leadId) &&
      FIELD_ALLOWLIST.has(field) && sourceIndex.get(leadId).has(field);
  }).slice(0,12).map(ref=>({lead_id:String(ref.lead_id),field:String(ref.field)})) : [];
  const findings = Array.isArray(output.findings) ? output.findings.map(item=>({
    title:safeText(item?.title,160),
    detail:safeText(item?.detail,1200),
    priority:["urgent","high","normal","low"].includes(item?.priority)?item.priority:"normal",
    lead_id:typeof item?.lead_id==="string"&&sourceIndex.has(item.lead_id)?item.lead_id:null,
    source_refs:validRefs(item?.source_refs)
  })).filter(item=>item.title && item.detail && item.lead_id && item.source_refs.length &&
    item.source_refs.every(ref=>ref.lead_id===item.lead_id)).slice(0,MAX_FINDINGS) : [];
  const assets = Array.isArray(output.assets) ? output.assets.map(item=>{
    const asset_type=String(item?.asset_type||"");
    const rawLeadId=item?.lead_id;
    const lead_id=typeof rawLeadId==="string"&&sourceIndex.has(rawLeadId)?rawLeadId:null;
    const portfolio=rawLeadId===null&&PORTFOLIO_ASSET_TYPES.has(asset_type);
    return {
      asset_type,
      title:safeText(item?.title,180),
      content_markdown:safeText(item?.content_markdown,1200),
      lead_id,
      portfolio,
      source_refs:validRefs(item?.source_refs)
    };
  }).filter(item=>workstream.assetTypes.includes(item.asset_type) && item.title && item.content_markdown &&
    item.source_refs.length && (item.portfolio || (item.lead_id && item.source_refs.every(ref=>ref.lead_id===item.lead_id))) &&
    (workstream.key!=="revenue_review" || (item.portfolio && item.source_refs.some(ref=>ref.field==="outcome_type"))))
    .slice(0,MAX_ASSETS).map(({portfolio,...item})=>item) : [];
  return {
    summary:safeText(output.summary,1600).split(/\s+/).slice(0,60).join(" "),
    findings,
    assets,
    discarded_unreferenced_items:true
  };
}

function buildDeterministicRevenueMemo({leads,outcomes,sourceIndex}) {
  const leadById=new Map(leads.map(lead=>[String(lead.id),lead]));
  const linked=outcomes.filter(outcome=>sourceIndex.has(String(outcome.lead_id||"")) &&
    sourceIndex.get(String(outcome.lead_id||"")).has("outcome_type")).slice(0,2);
  if(!linked.length)return null;
  const refs=[];
  const seen=new Set();
  for(const outcome of linked){
    const leadId=String(outcome.lead_id);
    const available=sourceIndex.get(leadId);
    const fields=["company","name","outcome_type","recorded_value","currency","outcome_occurred_at","verification_status"];
    for(const field of fields){
      if(!available.has(field))continue;
      const key=leadId+"|"+field;
      if(seen.has(key))continue;
      seen.add(key);
      refs.push({lead_id:leadId,field});
      if(refs.length>=12)break;
    }
    if(refs.length>=12)break;
  }
  if(!refs.some(ref=>ref.field==="outcome_type"))return null;
  const counts=new Map();
  const totals=new Map();
  const records=linked.map(outcome=>{
    const leadId=String(outcome.lead_id);
    const lead=leadById.get(leadId)||{};
    const type=safeText(outcome.outcome_type,60)||"not recorded";
    counts.set(type,(counts.get(type)||0)+1);
    const currency=safeText(outcome.currency,12).toUpperCase();
    const rawValue=outcome.recorded_value===null||outcome.recorded_value===undefined?NaN:Number(outcome.recorded_value);
    const value=Number.isFinite(rawValue)?rawValue:null;
    if(currency&&value!==null)totals.set(currency,(totals.get(currency)||0)+value);
    const label=safeText(lead.company||lead.name,120)||"Recorded opportunity";
    return "- "+label+": "+type+"; recorded value "+(value===null?"not supplied":String(value))+" "+(currency||"currency not supplied")+"; occurred "+(safeText(outcome.outcome_occurred_at,80)||"date not supplied")+"; verification "+(safeText(outcome.verification_status,80)||"not supplied")+".";
  });
  const typeSummary=[...counts.entries()].map(([type,count])=>type+": "+count).join("; ");
  const valueSummary=[...totals.entries()].map(([currency,value])=>currency+" "+String(Math.round((value+Number.EPSILON)*100)/100)).join("; ")||"No numeric values supplied";
  const content_markdown=[
    "## Recorded revenue outcomes",
    "Source-linked outcomes reviewed: "+linked.length+" of "+outcomes.length+".",
    "Outcome types: "+typeSummary+".",
    "Recorded value by currency: "+valueSummary+".",
    "",
    "## Source records",
    ...records,
    "",
    "## Interpretation limits",
    "These are operator-recorded outcome signals, not independently verified revenue, causal evidence, or a forecast. A human reviewer must verify the underlying transaction before using these figures externally."
  ].join("\n");
  return {
    summary:"Compiled a deterministic portfolio memo from "+linked.length+" source-linked recorded outcome(s).",
    findings:[],
    assets:[{
      asset_type:"revenue_operations_memo",
      title:"Recorded revenue outcome review",
      content_markdown,
      lead_id:null,
      source_refs:refs
    }]
  };
}

function selectWorkstreams({leads,activities,outcomes,deterministicReview}) {
  const proposals=Array.isArray(deterministicReview?.proposals)?deterministicReview.proposals:[];
  const hasVerifiedActions=proposals.length>0;
  const hasContinuitySignals=activities.length>0 || proposals.some(item =>
    ["overdue_follow_up","no_recent_customer_activity","missing_next_step"].includes(item.reason)
  );
  const hasOutcomes=outcomes.length>0;
  const reasons={
    pipeline_diagnostics:leads.length?"Pipeline records are available.":"No pipeline records are available.",
    opportunity_strategy:hasVerifiedActions?"Central Intelligence has independently verified priority actions.":"No independently verified priority action is available.",
    customer_continuity:hasContinuitySignals?"Recorded customer activity or a verified follow-through signal is available.":"No customer-continuity evidence requires a work product.",
    revenue_review:hasOutcomes?"Recorded commercial outcomes are available for review.":"No recorded outcome history is available."
  };
  const selected=WORKSTREAMS.filter(workstream => {
    if(workstream.key==="pipeline_diagnostics")return leads.length>0;
    if(workstream.key==="opportunity_strategy")return hasVerifiedActions;
    if(workstream.key==="customer_continuity")return hasContinuitySignals;
    if(workstream.key==="revenue_review")return hasOutcomes;
    return false;
  });
  return {
    selected,
    skipped:WORKSTREAMS.filter(workstream=>!selected.includes(workstream)).map(workstream=>({
      workstream_key:workstream.key,reason:reasons[workstream.key]
    }))
  };
}


function sourceRefsFor(leadId, sourceIndex, preferred = []) {
  const id = String(leadId || "");
  const available = sourceIndex.get(id);
  if (!available) return [];
  const fields = [...preferred, ...available].filter((field, index, all) => available.has(field) && all.indexOf(field) === index);
  return fields.slice(0, 12).map(field => ({ lead_id: id, field }));
}
function proposalPriority(proposal) {
  const supplied = String(proposal?.priority || "").toLowerCase();
  if (["urgent", "high", "normal", "low"].includes(supplied)) return supplied;
  const score = Number(proposal?.priority_score);
  if (Number.isFinite(score) && score >= 70) return "urgent";
  if (Number.isFinite(score) && score >= 45) return "high";
  if (Number.isFinite(score) && score >= 20) return "normal";
  return "low";
}
function proposalReason(reason) {
  const labels = {
    overdue_follow_up: "The recorded next follow-up date is overdue.",
    no_recent_customer_activity: "The supplied record does not show recent customer activity.",
    missing_next_step: "No next action is recorded for this opportunity.",
    missing_next_action: "No next action is recorded for this opportunity.",
    stale_opportunity: "The recorded opportunity activity is stale under the current review rules.",
    missing_follow_up: "No next follow-up date is supplied."
  };
  return labels[String(reason || "")] || "Central Intelligence independently verified an operational recommendation against the supplied workspace records.";
}
function buildDeterministicPipelineDiagnostics({ leads, sourceIndex, now }) {
  const issueRows = [];
  const findings = [];
  for (const lead of leads) {
    const leadId = String(lead.id || "");
    const refs = sourceRefsFor(leadId, sourceIndex, ["next_action", "next_follow_up_at", "last_contacted_at", "stage", "deal_value", "company", "name"]);
    if (!refs.length) continue;
    const issues = [];
    if (!safeText(lead.next_action, 240)) issues.push({ title: "Next action not recorded", detail: "The supplied record has no next_action value. An authorised operator must confirm the next step.", priority: "normal" });
    const followUp = safeText(lead.next_follow_up_at, 100);
    const followUpTime = followUp ? Date.parse(followUp) : NaN;
    if (Number.isFinite(followUpTime) && followUpTime < now.getTime()) issues.push({ title: "Recorded follow-up is overdue", detail: "The supplied next_follow_up_at value is earlier than this review time. Confirm whether the commitment remains active.", priority: "high" });
    if (!safeText(lead.last_contacted_at, 100)) issues.push({ title: "Contact date not supplied", detail: "No last_contacted_at value is present in the supplied record. This does not establish that contact did not occur.", priority: "low" });
    if (!safeText(lead.stage, 80)) issues.push({ title: "Opportunity stage not supplied", detail: "The supplied record has no stage value. Confirm the current stage against the source system.", priority: "low" });
    if (issues.length) {
      issueRows.push({ leadId, label: safeText(lead.company || lead.name, 100) || "Opportunity " + leadId, issues });
      for (const issue of issues) {
        if (findings.length >= MAX_FINDINGS) break;
        findings.push({ ...issue, lead_id: leadId, source_refs: refs });
      }
    }
  }
  const portfolioRefs = leads.slice(0, 8).flatMap(lead => sourceRefsFor(lead.id, sourceIndex, ["stage", "next_action", "next_follow_up_at", "last_contacted_at", "deal_value", "company", "name"])).slice(0, 12);
  if (!portfolioRefs.length) return { summary: "No source fields were available for deterministic pipeline diagnostics.", findings: [], assets: [] };
  const exceptionLines = issueRows.length ? issueRows.map(row => "- " + row.label + ": " + row.issues.map(issue => issue.title + " — " + issue.detail).join(" ")) : ["- No configured follow-up or data-quality exception was detected in the supplied fields."];
  const report = ["## Pipeline exceptions", "Records reviewed: " + leads.length + ". Records with configured exceptions: " + issueRows.length + ".", ...exceptionLines, "", "## Interpretation limits", "This report checks only the supplied fields and deterministic date rules. Missing fields are data-quality gaps, not proof that an event did not occur. No revenue or customer statement was independently verified."].join("\n");
  const checklist = ["## Record-quality checks", "- Confirm each opportunity has a current stage.", "- Confirm each active opportunity has a specific next action.", "- Reconcile next_follow_up_at against the authoritative calendar or CRM.", "- Reconcile last_contacted_at against recorded activity.", "- Confirm deal value and currency before using them in forecasts.", "", "## Records flagged", ...(issueRows.length ? issueRows.map(row => "- " + row.label + ": " + row.issues.map(issue => issue.title).join("; ")) : ["- No configured record-quality gap was detected."]), "", "These checks do not replace reconciliation with the source system."].join("\n");
  return { summary: "Deterministically reviewed " + leads.length + " pipeline record(s); " + issueRows.length + " contained configured data-quality or follow-up exceptions.", findings, assets: [
    { asset_type: "pipeline_exception_report", title: "Pipeline exception report", content_markdown: report + "\n\n" + checklist, lead_id: null, source_refs: portfolioRefs }
  ] };
}
function buildDeterministicOpportunityStrategy({ leads, deterministicReview, sourceIndex }) {
  const leadById = new Map(leads.map(lead => [String(lead.id), lead]));
  const proposals = Array.isArray(deterministicReview?.proposals) ? deterministicReview.proposals : [];
  const findings = [], assets = [];
  for (const proposal of proposals.slice(0, 1)) {
    const leadId = String(proposal?.lead_id || ""), lead = leadById.get(leadId);
    const refs = sourceRefsFor(leadId, sourceIndex, ["stage", "next_action", "next_follow_up_at", "last_contacted_at", "deal_value", "company", "name", "sales_notes"]);
    if (!lead || !refs.length) continue;
    const reason = proposalReason(proposal.reason);
    const observed = safeText(proposal.verification?.observed || proposal.observed, 300);
    const evidence = safeText(proposal.verification?.evidence || proposal.evidence, 360);
    const nextStep = safeText(proposal.verification?.expected_outcome || proposal.next_step || lead.next_action, 360) || "Confirm a specific internal next step and owner against the source record.";
    const title = safeText(proposal.title, 160) || "Verified opportunity action";
    const stage = safeText(lead.stage, 80) || "not supplied";
    const followUp = safeText(lead.next_follow_up_at, 100) || "not supplied";
    const value = lead.deal_value === undefined || lead.deal_value === null ? "not supplied" : String(lead.deal_value) + " " + (safeText(lead.currency, 12) || "currency not supplied");
    const content = ["## Verified signal", reason, observed ? "Observed: " + observed : "", evidence ? "Verification evidence: " + evidence : "", "", "## Supplied opportunity fields", "Stage: " + stage + ".", "Next action: " + (safeText(lead.next_action, 240) || "not supplied") + ".", "Next follow-up: " + followUp + ".", "Recorded value: " + value + ".", "", "## Internal next step", nextStep, "", "This is an internal recommendation. Human approval is required; no customer communication or external action is performed."].filter(Boolean).join("\n");
    assets.push({ asset_type: "opportunity_action_brief", title, content_markdown: content, lead_id: leadId, source_refs: refs });
    if (findings.length < MAX_FINDINGS) findings.push({ title, detail: [reason, observed, evidence].filter(Boolean).join(" "), priority: proposalPriority(proposal), lead_id: leadId, source_refs: refs });
  }
  return { summary: "Prepared " + assets.length + " deterministic opportunity action brief(s) from independently verified Central Intelligence proposals.", findings, assets };
}
function buildDeterministicCustomerContinuity({ leads, activities, deterministicReview, sourceIndex }) {
  const leadById = new Map(leads.map(lead => [String(lead.id), lead]));
  const proposals = Array.isArray(deterministicReview?.proposals) ? deterministicReview.proposals : [];
  const reasons = new Set(["overdue_follow_up", "no_recent_customer_activity", "missing_next_step", "missing_next_action"]);
  const ids = [...new Set([...activities.map(activity => String(activity.lead_id || "")), ...proposals.filter(proposal => reasons.has(String(proposal.reason || ""))).map(proposal => String(proposal.lead_id || ""))])].filter(Boolean);
  const assets = [];
  for (const leadId of ids.slice(0, 1)) {
    const lead = leadById.get(leadId);
    const refs = sourceRefsFor(leadId, sourceIndex, ["activity_type", "activity_body", "activity_created_at", "last_contacted_at", "next_action", "next_follow_up_at", "stage", "company", "name"]);
    if (!lead || !refs.length) continue;
    const history = activities.filter(activity => String(activity.lead_id || "") === leadId).slice(0, 5);
    const historyLines = history.length ? history.map(activity => "- " + (safeText(activity.activity_type, 80) || "Activity") + ": " + (safeText(activity.activity_body, 300) || "No activity detail supplied") + " (" + (safeText(activity.activity_created_at, 100) || "date not supplied") + ").") : ["- No activity rows were supplied for this opportunity."];
    const gaps = [];
    if (!safeText(lead.last_contacted_at, 100)) gaps.push("Last-contacted date is not supplied.");
    if (!safeText(lead.next_action, 240)) gaps.push("Next action is not supplied.");
    if (!safeText(lead.next_follow_up_at, 100)) gaps.push("Next follow-up date is not supplied.");
    const label = safeText(lead.company || lead.name, 120) || "Opportunity " + leadId;
    const content = ["## Recorded customer context", ...historyLines, "", "## Readiness gaps", ...(gaps.length ? gaps.map(item => "- " + item) : ["- No configured contact-readiness gap was detected in the supplied fields."]), "", "## Operator review", "- Reconcile the recorded history with the authorised source system.", "- Confirm the owner, next action and follow-up date before contacting the customer.", "- Do not treat missing fields as proof that an interaction did not occur.", "", "No customer-facing message was generated."].join("\n");
    assets.push({ asset_type: "contact_readiness_brief", title: "Contact readiness: " + label, content_markdown: content, lead_id: leadId, source_refs: refs });
  }
  return { summary: "Prepared " + assets.length + " source-linked contact-readiness brief(s) from recorded activity and verified follow-through signals.", findings: [], assets };
}
function buildDeterministicWorkstream(workstream, context) {
  if (workstream.key === "pipeline_diagnostics") return buildDeterministicPipelineDiagnostics(context);
  if (workstream.key === "opportunity_strategy") return buildDeterministicOpportunityStrategy(context);
  if (workstream.key === "customer_continuity") return buildDeterministicCustomerContinuity(context);
  return { summary: "No deterministic implementation is registered for this workstream.", findings: [], assets: [] };
}

export async function runNodusOperatingCycle({
  objective, workspaceId, leads=[], activities=[], outcomes=[], deterministicReview,
  businessProfile=null, modelAdapter=null, onTask, onPlan, planOverride, initialReceipts=[], now=new Date(), maxConcurrency=3
}={}) {
  if (!workspaceId) throw new Error("Authenticated workspace is required");
  if (!Array.isArray(leads) || !Array.isArray(activities) || !Array.isArray(outcomes)) throw new Error("Invalid operating-cycle input");
  const timestamp = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(timestamp.getTime())) throw new Error("A valid operating-cycle timestamp is required");
  const safeObjective = safeText(objective, 1200);
  if (!safeObjective) throw new Error("A non-empty operating objective is required");
  const scopedLeads = leads.slice(0, MAX_LEADS).map(lead => ({
    id: lead.id,
    ...(lead.name !== undefined ? { name: safeText(lead.name, 160) } : {}),
    ...(lead.company !== undefined ? { company: safeText(lead.company, 160) } : {}),
    ...(lead.role !== undefined ? { role: safeText(lead.role, 120) } : {}),
    ...(lead.need !== undefined ? { need: safeText(lead.need, 500) } : {}),
    ...(lead.stage !== undefined ? { stage: safeText(lead.stage, 80) } : {}),
    ...(lead.deal_value !== undefined ? { deal_value: lead.deal_value } : {}),
    ...(lead.currency !== undefined ? { currency: safeText(lead.currency, 12) } : {}),
    ...(lead.sales_notes !== undefined || lead.notes !== undefined ? { sales_notes: safeText(lead.sales_notes || lead.notes, 800) } : {}),
    ...(lead.next_follow_up_at !== undefined ? { next_follow_up_at: lead.next_follow_up_at } : {}),
    ...(lead.last_contacted_at !== undefined ? { last_contacted_at: lead.last_contacted_at } : {}),
    ...(lead.next_action !== undefined ? { next_action: safeText(lead.next_action, 300) } : {}),
    ...(lead.created_at !== undefined ? { created_at: lead.created_at } : {})
  }));
  const activityRows = activities.slice(0, MAX_ACTIVITY).map(activity => ({
    lead_id: activity.lead_id,
    ...(activity.activity_type !== undefined ? { activity_type: safeText(activity.activity_type, 80) } : {}),
    ...(activity.body !== undefined ? { activity_body: safeText(activity.body, 500) } : {}),
    ...(activity.created_at !== undefined ? { activity_created_at: activity.created_at } : {})
  }));
  const outcomeRows = outcomes.slice(0, 100).map(outcome => ({
    lead_id: outcome.lead_id,
    ...(outcome.outcome_type !== undefined ? { outcome_type: safeText(outcome.outcome_type, 80) } : {}),
    ...(outcome.recorded_value !== undefined ? { recorded_value: outcome.recorded_value } : {}),
    ...(outcome.currency !== undefined ? { currency: safeText(outcome.currency, 12) } : {}),
    ...(outcome.occurred_at !== undefined ? { outcome_occurred_at: outcome.occurred_at } : {}),
    ...(outcome.verification_status !== undefined ? { verification_status: safeText(outcome.verification_status, 80) } : {})
  }));
  const modelName = modelAdapter?.model || "deterministic";
  if (!scopedLeads.length) return {
    job_status:"completed", readiness:"insufficient_data", model:modelName,
    engine_mode:modelAdapter ? "provider_backed" : "deterministic_fallback",
    workstream_count:0, completed_workstreams:0, failed_workstreams:0,
    generated_at:timestamp.toISOString(), objective:safeObjective, steps:[], assets:[],
    skipped_workstreams:WORKSTREAMS.map(item=>({workstream_key:item.key,reason:"No opportunity records are available."})),
    supervisor:{status:"completed",checks:["No work was fabricated without source opportunity records."],human_review_required:true}
  };

  const selection = selectWorkstreams({leads:scopedLeads,activities:activityRows,outcomes:outcomeRows,deterministicReview});
  const sourceIndex = sourceIndexFor(scopedLeads,activityRows,outcomeRows);
  const deterministicContext = {leads:scopedLeads,activities:activityRows,outcomes:outcomeRows,deterministicReview,sourceIndex,now:timestamp};
  const modelContext = {
    business_profile:businessProfile || {},
    leads:scopedLeads, activities:activityRows, outcomes:outcomeRows,
    deterministic_review:deterministicReview || {},
    generated_at:timestamp.toISOString()
  };
  const selectedByKey = new Map(selection.selected.map(item=>[item.key,item]));
  const agents = {};
  for (const workstream of selection.selected) {
    const verify = async ({output}) => {
      const normalized = validateWorkstreamOutput(workstream,output,sourceIndex);
      if (workstream.key==="revenue_review" && (!normalized.assets.length || !normalized.assets[0].source_refs.some(ref=>ref.field==="outcome_type"))) {
        return {ok:false,reason:"Revenue memo failed deterministic outcome provenance checks"};
      }
      if (!normalized.assets.length && !normalized.findings.length) return {ok:false,reason:"No source-backed finding or deliverable passed validation"};
      return {ok:true,evidence:["Allowed asset types checked","Source IDs and fields checked against authenticated workspace records","Unsupported or unreferenced claims discarded"],normalized_output:normalized};
    };
    if (workstream.key==="revenue_review") {
      agents[workstream.key] = {
        async run(){const result=buildDeterministicRevenueMemo({leads:scopedLeads,outcomes:outcomeRows,sourceIndex});if(!result)throw new Error("No source-linked recorded outcome is available");return result;},
        verify
      };
    } else if (modelAdapter) {
      agents[workstream.key] = createReasoningAgent({
        key:workstream.key, adapter:modelAdapter, verify,
        system:[
          "Purpose: "+workstream.purpose,
          "Allowed asset types: "+workstream.assetTypes.join(", ")+".",
          "Return JSON with keys summary, findings, assets.",
          "Each finding must include title, detail, priority, lead_id and source_refs.",
          "Each asset must include asset_type, title, content_markdown, lead_id and source_refs.",
          "Each source_ref must be {lead_id,field}, and both must exist in the supplied records.",
          "Never invent a customer, date, amount, event, owner, commitment or outcome.",
          "Do not generate customer-facing messages or claim an external action occurred."
        ].join("\n")
      });
    } else {
      agents[workstream.key] = {
        async run(){return workstream.key==="revenue_review"
          ? buildDeterministicRevenueMemo({leads:scopedLeads,outcomes:outcomeRows,sourceIndex})
          : buildDeterministicWorkstream(workstream,deterministicContext);},
        verify
      };
    }
  }

  const defaultTasks = selection.selected.map(workstream=>({
    id:"task-"+workstream.key,agent_key:workstream.key,depends_on:[],
    effect:"internal_artifact",input:{workstream_key:workstream.key}
  }));
  let planningFallback = false;
  let planner = async()=>({tasks:defaultTasks});
  if (modelAdapter) {
    const modelPlanner = createAgentPlanner({adapter:modelAdapter,system:"Only plan the selected NODUS workstreams. Keep independent work in parallel. Use dependencies only when one workstream needs another's result."});
    planner = async args => {
      try {
        const proposal = await modelPlanner({
          tenant_id:workspaceId,objective:safeObjective,
          context:{business_profile:businessProfile || {},record_counts:{leads:scopedLeads.length,activities:activityRows.length,outcomes:outcomeRows.length},verified_action_count:Array.isArray(deterministicReview?.proposals)?deterministicReview.proposals.length:0},
          agent_registry:selection.selected.map(item=>({key:item.key,purpose:item.purpose,asset_types:item.assetTypes}))
        });
        if (!Array.isArray(proposal.tasks) || !proposal.tasks.length) throw new Error("Planner returned an empty task graph");
        const plannedKeys = new Set();
        const tasks = proposal.tasks.map(task=>{
          if (!selectedByKey.has(task.agent_key)) throw new Error("Planner selected an unavailable workstream");
          if (plannedKeys.has(task.agent_key)) throw new Error("Planner duplicated a specialist workstream");
          plannedKeys.add(task.agent_key);
          return {...task,input:{workstream_key:task.agent_key}};
        });
        return {tasks};
      } catch {
        planningFallback = true;
        return {tasks:defaultTasks};
      }
    };
  }

  let proposal;
  if (Array.isArray(planOverride)) proposal = {tasks:planOverride};
  else proposal = await planner({
    tenant_id:workspaceId,objective:safeObjective,
    context:{business_profile:businessProfile || {},record_counts:{leads:scopedLeads.length,activities:activityRows.length,outcomes:outcomeRows.length},verified_action_count:Array.isArray(deterministicReview?.proposals)?deterministicReview.proposals.length:0},
    agent_registry:selection.selected.map(item=>({key:item.key,purpose:item.purpose,asset_types:item.assetTypes}))
  });
  if (!Array.isArray(proposal?.tasks) || !proposal.tasks.length) throw new Error("NODUS planner returned an empty task graph");
  const plannedKeys = new Set();
  const plannedTasks = proposal.tasks.map(task=>{
    if (!selectedByKey.has(task.agent_key)) throw new Error("Planner selected an unavailable workstream");
    if (plannedKeys.has(task.agent_key)) throw new Error("Planner duplicated a specialist workstream");
    plannedKeys.add(task.agent_key);
    return {...task,input:{workstream_key:task.agent_key}};
  });
  if (typeof onPlan === "function") await onPlan(plannedTasks);
  const run = await orchestrateObjective({
    tenantId:workspaceId,objective:safeObjective,context:modelContext,
    planOverride:plannedTasks,initialReceipts,agents,maxConcurrency,maxAttempts:2,onTask
  });
  const workstreamByKey = new Map(selection.selected.map(item=>[item.key,item]));
  const steps = run.receipts.map(receipt=>{
    const workstream=workstreamByKey.get(receipt.agent_key);
    return {
      agent_key:receipt.agent_key,workstream_key:receipt.agent_key,title:workstream?.title || receipt.agent_key,
      status:receipt.status==="succeeded"?"completed":receipt.status,
      model:receipt.status==="succeeded"?(receipt.agent_key==="revenue_review"?"deterministic":modelAdapter?.model||"deterministic"):"not_completed",
      started_at:receipt.started_at || run.started_at,completed_at:receipt.completed_at || run.completed_at,
      error:receipt.error || (receipt.status==="blocked"?"A dependency did not complete":null),
      output:receipt.verification?.normalized_output || {summary:"No verified deliverable was produced.",findings:[],assets:[]}
    };
  });
  const assets = steps.flatMap(step=>(step.output.assets||[]).map(asset=>({
    ...asset,agent_key:step.agent_key,workstream_key:step.workstream_key,workstream_title:step.title,
    provenance:{source:"authenticated_workspace_records",verification:"independent_source_reference_validation",source_refs:asset.source_refs}
  })));
  const executedKeys = new Set(run.receipts.map(item=>item.agent_key));
  const skipped = [
    ...selection.skipped,
    ...selection.selected.filter(item=>!executedKeys.has(item.key)).map(item=>({workstream_key:item.key,reason:"Not selected by the supervisory plan."}))
  ];
  const successful = run.succeeded, failed = run.failed + run.blocked;
  return {
    job_status:run.status,readiness:assets.length?"review_ready":"insufficient_data",
    model:modelName,engine_mode:modelAdapter?"provider_backed":"deterministic_fallback",
    agent_count:run.task_count,completed_agents:successful,failed_agents:failed,
    workstream_count:run.task_count,completed_workstreams:successful,failed_workstreams:failed,
    generated_at:run.completed_at,objective:safeObjective,steps,assets,skipped_workstreams:skipped,
    planner:{mode:modelAdapter?(planningFallback?"model_with_deterministic_plan_fallback":"model_planned"):"deterministic_plan",fallback_used:planningFallback},
    supervisor:{status:"completed",checks:[
      "Central Intelligence selected workstreams from the authenticated workspace state.",
      "The supervisory planner produced a dependency graph; unavailable workstreams and unsafe effects were rejected.",
      "Every specialist output passed independent schema and source-reference verification before delivery.",
      "Failed or blocked tasks were not represented as completed.",
      "No external communications, CRM writes or irreversible actions were executed."
    ],human_review_required:true}
  };
}
export const runSpecialistTeam = runNodusOperatingCycle;
export const nodusWorkstreamRegistry = WORKSTREAMS.map(({key,title,purpose,assetTypes})=>({key,title,purpose,assetTypes}));
export const specialistAgentRegistry = nodusWorkstreamRegistry;
