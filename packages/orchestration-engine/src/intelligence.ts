export type SpecialistName="memory"|"opportunity"|"risk"|"recommendation"|"verification";
export type AgentAssignment={agent:SpecialistName;purpose:string;inputs:string[];expectedOutput:string;acceptanceChecks:string[]};
export type IntelligencePlan={interpretedObjective:string;desiredOutcome:string;successCriteria:string[];assumptions:string[];requiredClarifications:string[];assignments:AgentAssignment[];riskNotes:string[];plannerModel:string};

const allowed=new Set<SpecialistName>(["memory","opportunity","risk","recommendation","verification"]);
function fallbackPlan(objective:string):IntelligencePlan{
 const lower=objective.toLowerCase();
 const assignments:AgentAssignment[]=[
  {agent:"memory",purpose:"Establish the current, tenant-scoped business context relevant to this objective.",inputs:["clients","projects","tasks","opportunities","recent events"],expectedOutput:"A source-linked business context snapshot.",acceptanceChecks:["Every record belongs to this organization.","No missing facts are inferred."]},
  {agent:"opportunity",purpose:"Identify relevant follow-up, inactivity and expansion opportunities.",inputs:["opportunities","client activity","project activity"],expectedOutput:"Rule-backed opportunity findings with source fields.",acceptanceChecks:["Every finding maps to a registered rule and source row."]},
  {agent:"risk",purpose:"Identify relevant overdue work, neglected relationships and stalled projects.",inputs:["tasks","clients","projects"],expectedOutput:"Prioritized operational risk findings.",acceptanceChecks:["Every finding maps to a registered rule and source row."]},
  {agent:"recommendation",purpose:"Convert accepted findings into prioritized next actions aligned with the objective.",inputs:["supervised findings"],expectedOutput:"Ranked recommendations with rationale and action.",acceptanceChecks:["Recommendations derive only from accepted findings."]},
  {agent:"verification",purpose:"Independently reload source rows and challenge every proposed recommendation.",inputs:["candidate recommendations","current source records"],expectedOutput:"Accept/reject decisions with verification reasons.",acceptanceChecks:["Tenant, source, field, value and rule checks pass."]}
 ];
 const focus=lower.includes("risk")?"Prioritize exposure, overdue commitments and stalled work.":lower.includes("revenue")||lower.includes("sales")?"Prioritize revenue opportunities, follow-ups and leakage signals.":lower.includes("client")?"Prioritize client health, relationship continuity and account opportunities.":"Prioritize the highest-impact, evidence-backed business actions.";
 return{interpretedObjective:objective,desiredOutcome:focus,successCriteria:["Findings are grounded in current business records.","Each accepted recommendation has traceable evidence.","Unsupported or stale findings are withheld."],assumptions:["The current workspace records are the available source of truth.","This run does not authorize external messages or irreversible actions."],requiredClarifications:[],assignments,riskNotes:["The current release analyzes clients, projects, tasks and opportunities; it does not read unconnected CRM, ATS, email or calendar systems."],plannerModel:"deterministic-plan"};
}

export async function planIntelligenceWork(objective:string,allowModel=true):Promise<IntelligencePlan>{
 const fallback=fallbackPlan(objective);
 if(!allowModel)return fallback;
 const key=process.env.OPENAI_API_KEY;if(!key)return fallback;
 const schema={type:"object",additionalProperties:false,required:["interpretedObjective","desiredOutcome","successCriteria","assumptions","requiredClarifications","assignments","riskNotes"],properties:{
  interpretedObjective:{type:"string"},desiredOutcome:{type:"string"},successCriteria:{type:"array",items:{type:"string"}},assumptions:{type:"array",items:{type:"string"}},requiredClarifications:{type:"array",items:{type:"string"}},riskNotes:{type:"array",items:{type:"string"}},
  assignments:{type:"array",items:{type:"object",additionalProperties:false,required:["agent","purpose","inputs","expectedOutput","acceptanceChecks"],properties:{agent:{type:"string",enum:["memory","opportunity","risk","recommendation","verification"]},purpose:{type:"string"},inputs:{type:"array",items:{type:"string"}},expectedOutput:{type:"string"},acceptanceChecks:{type:"array",items:{type:"string"}}}}}
 }};
 try{
  const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+key},body:JSON.stringify({model:process.env.OPENAI_MODEL??"gpt-4.1-mini",temperature:0.1,max_tokens:1200,response_format:{type:"json_schema",json_schema:{name:"nodus_intelligence_plan",strict:true,schema}},messages:[
   {role:"system",content:"You are the planning and task-allocation function inside NODUS Central Intelligence. You are not a user-facing chatbot and not a sixth agent. Translate the user's business objective into a bounded execution plan for exactly these five specialist systems: memory, opportunity, risk, recommendation, verification. Do not perform the work, invent business facts, claim access to external systems, or authorize external side effects. The current data tools cover clients, projects, tasks and opportunities. Memory establishes source context; opportunity and risk inspect signals; recommendation turns accepted findings into actions; verification independently challenges outputs. Include only agents needed, but always include memory, recommendation and verification when an operational finding is requested. If the request cannot be fulfilled from available data, state that in riskNotes or requiredClarifications. Never claim that a task will be completed if no supported data or capability exists."},
   {role:"user",content:objective}
  ]})});
  if(!response.ok)return fallback;
  const payload=await response.json() as {choices?:Array<{message?:{content?:string|null}}>};
  const parsed=JSON.parse(payload.choices?.[0]?.message?.content??"{}") as Omit<IntelligencePlan,"plannerModel">;
  if(!parsed.interpretedObjective||!Array.isArray(parsed.assignments)||parsed.assignments.some(x=>!allowed.has(x.agent)))return fallback;
  const assignments=parsed.assignments.filter(x=>allowed.has(x.agent));
  for(const required of ["memory","recommendation","verification"] as SpecialistName[])if(!assignments.some(x=>x.agent===required)){const original=fallback.assignments.find(x=>x.agent===required)!;assignments.push(original);}
  return{...parsed,assignments,plannerModel:process.env.OPENAI_MODEL??"gpt-4.1-mini"};
 }catch{return fallback;}
}
