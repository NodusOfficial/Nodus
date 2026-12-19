import { runVishnOperatingCycle, nodusWorkstreamRegistry } from "./specialist-agents.js";

const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const FIELDS = new Set([
  "name","company","role","need","stage","deal_value","currency","sales_notes",
  "next_follow_up_at","last_contacted_at","next_action","created_at",
  "activity_type","activity_body","activity_created_at","outcome_type",
  "recorded_value","outcome_occurred_at","verification_status"
]);
const PORTFOLIO_TYPES = new Set(["pipeline_exception_report","data_quality_checklist","revenue_operations_memo"]);
const MAX_CONTEXT_CHARS = 18000;

function text(value, limit=1800) {
  return typeof value === "string" ? value.trim().slice(0,limit) : "";
}
function parseOutput(value) {
  if (value?.response && typeof value.response === "object" && !Array.isArray(value.response)) return value.response;
  const raw = typeof value?.response === "string" ? value.response : typeof value === "string" ? value : "";
  const parsed = JSON.parse(raw.replace(/^\s*```(?:json)?/i,"").replace(/```\s*$/,"").trim());
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Specialist returned an invalid JSON object");
  return parsed;
}
function indexSources(leads, activities, outcomes) {
  const index = new Map();
  const add = (id, fields) => {
    const key = String(id || "");
    if (!key) return;
    const known = index.get(key) || new Set();
    for (const field of fields) if (FIELDS.has(field)) known.add(field);
    index.set(key, known);
  };
  for (const lead of leads) add(lead.id,Object.keys(lead));
  for (const activity of activities) add(activity.lead_id,Object.keys(activity).filter(key=>key!=="lead_id"));
  for (const outcome of outcomes) add(outcome.lead_id,Object.keys(outcome).filter(key=>key!=="lead_id"));
  return index;
}
function validateAgentResult(step, output, sourceIndex) {
  const validRefs = refs => Array.isArray(refs) ? refs.filter(ref => {
    const id=String(ref?.lead_id||""), field=String(ref?.field||"");
    return sourceIndex.has(id) && FIELDS.has(field) && sourceIndex.get(id).has(field);
  }).slice(0,12).map(ref=>({lead_id:String(ref.lead_id),field:String(ref.field)})) : [];
  const findings = (Array.isArray(output.findings)?output.findings:[]).map(item=>{
    const id=typeof item?.lead_id==="string"&&sourceIndex.has(item.lead_id)?item.lead_id:null;
    const refs=validRefs(item?.source_refs);
    return {title:text(item?.title,160),detail:text(item?.detail,900),
      priority:["urgent","high","normal","low"].includes(item?.priority)?item.priority:"normal",
      lead_id:id,source_refs:refs};
  }).filter(item=>item.title&&item.detail&&item.lead_id&&item.source_refs.length&&item.source_refs.every(ref=>ref.lead_id===item.lead_id)).slice(0,4);
  const assets=(Array.isArray(output.assets)?output.assets:[]).map(item=>{
    const type=String(item?.asset_type||"");
    const rawId=item?.lead_id;
    const id=typeof rawId==="string"&&sourceIndex.has(rawId)?rawId:null;
    const portfolio=rawId===null&&PORTFOLIO_TYPES.has(type);
    const refs=validRefs(item?.source_refs);
    return {asset_type:type,title:text(item?.title,180),content_markdown:text(item?.content_markdown,5000),
      lead_id:id,source_refs:refs,portfolio};
  }).filter(item=>step.allowed_asset_types.includes(item.asset_type)&&item.title&&item.content_markdown&&item.source_refs.length&&
    (item.portfolio||item.lead_id)&&(!item.lead_id||item.source_refs.every(ref=>ref.lead_id===item.lead_id)))
    .slice(0,2).map(({portfolio,...item})=>item);
  return {summary:text(output.summary,1400),findings,assets,discarded_unreferenced_items:true};
}
function safeContext(leads, activities, outcomes) {
  const allowed = value => Object.fromEntries(Object.entries(value).filter(([key])=>FIELDS.has(key)).map(([key,val])=>[key,typeof val==="string"?val.slice(0,700):val]));
  return {
    leads:leads.slice(0,50).map(lead=>({id:lead.id,...allowed(lead)})),
    activities:activities.slice(0,80).map(row=>allowed(row)),
    outcomes:outcomes.slice(0,40).map(row=>allowed(row))
  };
}
function specialistSystem(step, objective) {
  return [
    "You are a bounded specialist inside an independent business operating intelligence system.",
    "Your workstream: "+step.purpose,
    "Your objective: "+objective,
    "Use only the structured records in the user message. Do not invent missing facts or treat blank fields as proof that an event did not occur.",
    "Return valid JSON only, with keys summary, findings, assets.",
    "findings items: {title,detail,priority,lead_id,source_refs}; each source_refs item must cite an exact present source field.",
    "assets items: {asset_type,title,content_markdown,lead_id,source_refs}. Allowed asset types: "+step.allowed_asset_types.join(", ")+".",
    "Do not create unsupported facts. If evidence is insufficient, return empty findings/assets and explain the gap. No customer-facing messages, sending, external writes or irreversible actions."
  ].join("\n");
}
async function runOne({AI,model,step,objective,context,sourceIndex}) {
  const started=Date.now();
  try {
    const generated=await AI.run(model,{
      messages:[
        {role:"system",content:specialistSystem(step,objective)},
        {role:"user",content:JSON.stringify(context)}
      ],
      response_format:{type:"json_object"},
      max_tokens:1000,
      temperature:0.1
    });
    const raw=parseOutput(generated);
    const validated=validateAgentResult(step,raw,sourceIndex);
    if(!validated.summary&&!validated.findings.length&&!validated.assets.length) {
      return {...step,status:"completed",model,execution_ms:Date.now()-started,
        output:{...step.output,model_summary:"No additional model-supported finding passed validation.",model_findings:[],model_assets:[]}};
    }
    return {...step,status:"completed",model,execution_ms:Date.now()-started,
      output:{...step.output,model_summary:validated.summary,model_findings:validated.findings,model_assets:validated.assets}};
  } catch(error) {
    return {...step,status:"partial_failure",model,execution_ms:Date.now()-started,
      error:text(error?.message||"Specialist execution failed",280),
      output:{...step.output,model_summary:"Model specialist failed. Deterministic source-backed work products remain available for review.",model_findings:[],model_assets:[]}};
  }
}

/**
 * Deterministic Central Intelligence selects the work. Bounded model specialists
 * execute in parallel. A strict provenance validator gates every model-generated
 * finding and asset before the supervisor returns it.
 */
export async function runSupervisedAgentTeam({AI,model=DEFAULT_MODEL,objective,workspaceId,leads=[],activities=[],outcomes=[],businessProfile=null,deterministicReview,now=new Date()}={}) {
  if (!AI || typeof AI.run!=="function") throw new Error("A configured inference provider is required for specialist execution");
  const plan=await runVishnOperatingCycle({objective,workspaceId,leads,activities,outcomes,businessProfile,deterministicReview,now});
  if (!plan.steps.length) return {...plan,model,engine_mode:"deterministic_no_data",supervisor:{...plan.supervisor,checks:[...(plan.supervisor?.checks||[]),"No model specialist was started because there were no source records."]}};
  const sourceIndex=indexSources(leads,activities,outcomes);
  const context=safeContext(leads,activities,outcomes);
  if(JSON.stringify(context).length>MAX_CONTEXT_CHARS)throw new Error("Specialist context exceeds the safe processing limit");
  const registry=new Map(nodusWorkstreamRegistry.map(item=>[item.key,item]));
  const jobs=plan.steps.map(step=>{
    const entry=registry.get(step.workstream_key||step.agent_key);
    if(!entry) return Promise.resolve({...step,status:"partial_failure",error:"No specialist contract is registered"});
    return runOne({AI,model,step:{...step,purpose:entry.purpose,allowed_asset_types:entry.assetTypes},objective,context,sourceIndex});
  });
  const steps=await Promise.all(jobs);
  const merged=steps.map(({allowed_asset_types,...step})=>step);
  const modelAssets=merged.flatMap(step=>(step.output?.model_assets||[]).map(asset=>({
    ...asset,agent_key:step.agent_key,workstream_key:step.workstream_key,workstream_title:step.title,
    provenance:{source:"model_specialist_with_authenticated_workspace_records",verification:"source_reference_validated_human_review_required",source_refs:asset.source_refs}
  })));
  const deterministicAssets=plan.assets;
  const assets=[...deterministicAssets,...modelAssets];
  const successful=merged.filter(step=>step.status==="completed").length;
  const failed=merged.length-successful;
  const finalAssets=merged.flatMap(step=>{
    const modelOutput=(step.output?.model_assets||[]).map(asset=>({
      ...asset,agent_key:step.agent_key,workstream_key:step.workstream_key,workstream_title:step.title,
      provenance:{source:"model_specialist_with_authenticated_workspace_records",verification:"source_reference_validated_human_review_required",source_refs:asset.source_refs}
    }));
    if(modelOutput.length)return modelOutput;
    return plan.assets.filter(asset=>asset.agent_key===step.agent_key);
  });
  return {
    ...plan,model,engine_mode:"supervised_parallel_specialists",
    job_status:failed===0?"completed":successful>0?"partial_failure":"failed",
    completed_agents:successful,failed_agents:failed,completed_workstreams:successful,failed_workstreams:failed,
    steps:merged,assets:finalAssets,
    supervisor:{status:"completed",checks:[
      "Central Intelligence selected bounded workstreams from deterministic, workspace-scoped business analysis.",
      "Selected model specialists executed concurrently under separate role contracts.",
      "Every model-generated finding and asset was checked against the actual source field allowlist.",
      "Unreferenced, unsupported and cross-record findings were discarded.",
      "Deterministic source-backed deliverables were retained even when a model specialist failed.",
      "No customer-facing communication or external write was executed; human review remains required."
    ],human_review_required:true}
  };
}
