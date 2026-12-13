import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {runOrganizationCycle} from "@nodus/orchestration-engine";
import {planIntelligenceWork} from "@nodus/orchestration-engine/intelligence";

export const maxDuration=60;

const entityTables={clients:"clients",projects:"projects",tasks:"tasks",opportunities:"opportunities"} as const;
async function quickBusinessReply(db:any,organizationId:string,message:string):Promise<string|null>{
 const text=message.trim().toLowerCase().replace(/[?!.,]+$/,"");
 if(/^(hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you)$/.test(text))return "I am Central Intelligence, the operating intelligence for this workspace. I already know the work NODUS is responsible for: keeping clients, projects, tasks and opportunities in view; identifying risks and revenue opportunities; and publishing evidence-backed priorities. Ask about your business or give me an outcome to investigate.";
 if(/^(what do you do|what can you do|how do you work|help|what is nodus)$/.test(text))return "NODUS maintains business memory, detects follow-up and expansion opportunities, identifies neglected clients and stalled work, ranks priorities, and verifies recommendations against current source records. You do not need to manage the internal systems. Tell me what business outcome you need, or ask what deserves attention.";
 const count=text.match(/\bhow many\s+(clients|projects|tasks|opportunities)\b/);
 if(count){
  const table=entityTables[count[1] as keyof typeof entityTables];
  const{count:total,error}=await db.from(table).select("id",{count:"exact",head:true}).eq("organization_id",organizationId);
  if(error)throw new Error("Business record count could not be loaded.");
  return `There are ${total??0} ${count[1]} recorded in this workspace. This count reflects the records NODUS can currently inspect; it does not include disconnected systems.`;
 }
 const list=text.match(/\b(?:list|show|display)\s+(?:my\s+)?(clients|projects|tasks|opportunities)\b/);
 if(list){
  const table=entityTables[list[1] as keyof typeof entityTables];
  const columns=table==="clients"?"name,company,status,last_interaction_at":table==="projects"?"name,status,due_at":table==="tasks"?"title,status,priority,due_at":"title,stage,estimated_value,currency";
  const{data,error}=await db.from(table).select(columns).eq("organization_id",organizationId).order("created_at",{ascending:false}).limit(12);
  if(error)throw new Error("Business records could not be loaded.");
  if(!data?.length)return `There are no ${list[1]} records in this workspace yet.`;
  return "Here are the latest records in your workspace:\n"+data.map((row:any,i:number)=>{const label=row.name??row.title??"Untitled";const detail=row.company??row.status??row.stage??row.priority??"record";return `${i+1}. ${label} — ${detail}`;}).join("\n");
 }
 if(/\b(priorit|what should i focus|what needs attention|top actions|current risks|current opportunities)\b/.test(text)){
  const{data,error}=await db.from("recommendations").select("title,priority,rationale,suggested_action,created_at").eq("organization_id",organizationId).eq("status","published").order("created_at",{ascending:false}).limit(12);
  if(error)throw new Error("The verified operations feed could not be loaded.");
  const rank={urgent:4,high:3,medium:2,low:1};const rows=(data??[]).sort((a:any,b:any)=>(rank[b.priority as keyof typeof rank]??0)-(rank[a.priority as keyof typeof rank]??0)).slice(0,5);
  if(rows.length)return "Your latest verified priorities are:\n"+rows.map((x:any,i:number)=>`${i+1}. ${x.title} [${String(x.priority).toUpperCase()}]\n   Why: ${x.rationale}\n   Next: ${x.suggested_action}`).join("\n");
 }
 return null;
}

export async function GET(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:member,error}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(error||!member)return NextResponse.json({error:"No workspace membership."},{status:403});
 const url=new URL(request.url);const conversationId=url.searchParams.get("conversationId");
 const [conversations,directives]=await Promise.all([
  session.from("intelligence_conversations").select("id,title,status,created_at,updated_at").eq("organization_id",member.organization_id).eq("status","open").order("updated_at",{ascending:false}).limit(20),
  session.from("business_directives").select("id,title,objective,status,cadence,priority,last_run_at,created_at").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(30)
 ]);
 if(conversations.error||directives.error)return NextResponse.json({error:conversations.error?.message??directives.error?.message},{status:500});
 const selected=conversationId??conversations.data?.[0]?.id??null;
 if(selected&&!conversations.data?.some(x=>x.id===selected))return NextResponse.json({error:"Conversation not found."},{status:404});
 const {data:messages,error:messageError}=selected?await session.from("intelligence_messages").select("id,role,content,metadata,created_at,work_request_id").eq("organization_id",member.organization_id).eq("conversation_id",selected).order("created_at",{ascending:true}).limit(80):{data:[],error:null};
 if(messageError)return NextResponse.json({error:messageError.message},{status:500});
 return NextResponse.json({conversations:conversations.data??[],conversationId:selected,messages:messages??[],directives:directives.data??[]});
}

export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:member,error:memberError}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(memberError||!member)return NextResponse.json({error:"No workspace membership."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request body."},{status:400});}
 const message=String(body.message??body.objective??"").trim();
 if(message.length<2||message.length>4000)return NextResponse.json({error:"Write a message between 2 and 4,000 characters."},{status:400});
 const admin=createAdminClient();
 const{data:org,error:orgError}=await admin.from("organizations").select("id,name,plan,access_status").eq("id",member.organization_id).maybeSingle();
 if(orgError||!org)return NextResponse.json({error:"Workspace could not be loaded."},{status:500});
 if(org.access_status==="suspended")return NextResponse.json({error:"This workspace is suspended."},{status:403});
 const mode=body.mode==="advanced"?"advanced":"free";
 if(mode==="advanced"&&(!["starter","growth"].includes(org.plan)||org.access_status!=="active"))return NextResponse.json({error:"Advanced intelligence requires an active Starter or Growth subscription.",upgradeRequired:true},{status:402});
 const dailyLimit=mode==="free"?5:org.plan==="growth"?30:10;
 const start=new Date();start.setUTCHours(0,0,0,0);
 const{count:usageCount,error:usageError}=await admin.from("work_requests").select("id",{count:"exact",head:true}).eq("organization_id",member.organization_id).eq("access_mode",mode).gte("created_at",start.toISOString());
 if(usageError)return NextResponse.json({error:"Usage could not be checked safely."},{status:503});
 if((usageCount??0)>=dailyLimit)return NextResponse.json({error:"Today's included intelligence allowance has been used. The allowance resets at 00:00 UTC."},{status:429});
 const{data:activeCycle,error:activeError}=await admin.from("orchestration_cycles").select("id").eq("organization_id",member.organization_id).eq("status","running").limit(1).maybeSingle();
 if(activeError)return NextResponse.json({error:"Current operations could not be checked safely."},{status:503});
 if(activeCycle)return NextResponse.json({error:"Central Intelligence is already supervising a business analysis cycle. Your message has not been submitted; try again when it finishes."},{status:409});
 let conversationId=typeof body.conversationId==="string"?body.conversationId:null;
 if(conversationId){
  const{data:existing,error}=await admin.from("intelligence_conversations").select("id").eq("id",conversationId).eq("organization_id",member.organization_id).eq("status","open").maybeSingle();
  if(error||!existing)return NextResponse.json({error:"Conversation not found."},{status:404});
 }else{
  const title=message.replace(/\s+/g," ").slice(0,112);
  const{data:created,error}=await admin.from("intelligence_conversations").insert({organization_id:member.organization_id,created_by:user.id,title}).select("id").single();
  if(error||!created)return NextResponse.json({error:"Could not start a Central Intelligence conversation."},{status:500});
  conversationId=created.id;
 }
 const{data:history,error:historyError}=await admin.from("intelligence_messages").select("role,content").eq("organization_id",member.organization_id).eq("conversation_id",conversationId).order("created_at",{ascending:false}).limit(10);
 if(historyError)return NextResponse.json({error:"Conversation context could not be loaded."},{status:500});
 const prior=(history??[]).reverse().map(x=>String(x.role).toUpperCase()+": "+x.content).join("\n");
 const{data:userMessage,error:userMessageError}=await admin.from("intelligence_messages").insert({organization_id:member.organization_id,conversation_id:conversationId,user_id:user.id,role:"user",content:message}).select("id").single();
 if(userMessageError||!userMessage)return NextResponse.json({error:"Your message could not be saved."},{status:500});
 const quickReply=await quickBusinessReply(admin,member.organization_id,message);
 if(quickReply||message.length<10){
  const reply=quickReply??"I have your message. Give me a little more detail about the business outcome or question so I can work from the correct records.";
  const{data:assistantMessage,error:assistantError}=await admin.from("intelligence_messages").insert({organization_id:member.organization_id,conversation_id:conversationId,role:"assistant",content:reply,metadata:{responseType:"business_context"}}).select("id,role,content,metadata,created_at,work_request_id").single();
  if(assistantError||!assistantMessage)return NextResponse.json({error:"The response could not be saved."},{status:500});
  await admin.from("intelligence_conversations").update({updated_at:new Date().toISOString()}).eq("id",conversationId).eq("organization_id",member.organization_id);
  return NextResponse.json({conversationId,userMessage:{id:userMessage.id,role:"user",content:message},assistantMessage,quick:true});
 }
 const objectiveContext=[prior,message].filter(Boolean).join("\n\n").slice(-7000);
 const plan=await planIntelligenceWork(objectiveContext,mode==="advanced"&&process.env.NODUS_ENABLE_MODEL_PLANNING==="true");
 const{data:work,error:workError}=await admin.from("work_requests").insert({organization_id:member.organization_id,created_by:user.id,objective:message,request_type:"one_off",status:"running",access_mode:mode,plan:{...plan,createdAt:new Date().toISOString()}}).select("id").single();
 if(workError||!work)return NextResponse.json({error:"Central Intelligence could not register this request."},{status:500});
 try{
  const cycle=await runOrganizationCycle(admin,member.organization_id,"manual",objectiveContext,mode);
  if(cycle.status==="running"&&Number(cycle.published??0)===0)throw new Error("Another analysis cycle acquired the workspace before this request could start.");
  const{data:recommendations,error:recommendationError}=await admin.from("recommendations").select("id,title,rationale,suggested_action,priority,confidence,verification_result").eq("organization_id",member.organization_id).eq("cycle_id",cycle.cycleId).eq("status","published").order("confidence",{ascending:false}).limit(mode==="advanced"?100:25);
  if(recommendationError)throw new Error("Could not load verified recommendations.");
  const result={cycleId:cycle.cycleId,cycleStatus:cycle.status,summary:cycle.summary,counts:cycle.counts,recommendations:recommendations??[],published:cycle.published,rejected:cycle.rejected,workMode:mode};
  const assistantText=cycle.published
   ?`I reviewed the current business records for ${org.name}. ${cycle.summary} I published ${cycle.published} verified recommendation(s). ${cycle.rejected?cycle.rejected+" candidate finding(s) were withheld because they did not pass verification.":""} Open the Operations Feed to inspect the evidence and decide what should happen next.`
   :`I completed a review of the available records for ${org.name}, but no recommendation passed the publication checks. I have not invented a finding to fill the feed. ${cycle.rejected?cycle.rejected+" candidate(s) were withheld.":""} Add or correct the relevant client, project, task or opportunity records, then ask me to review them again.`;
  const{error:updateError}=await admin.from("work_requests").update({cycle_id:cycle.cycleId,status:cycle.status==="partial"?"partial":"completed",plan:{...plan,createdAt:new Date().toISOString()},result,work_units:Math.max(1,Number(cycle.published??0)+Number(cycle.rejected??0)),completed_at:new Date().toISOString()}).eq("id",work.id).eq("organization_id",member.organization_id);
  if(updateError)throw new Error("Could not save the work receipt.");
  const{data:assistantMessage,error:assistantError}=await admin.from("intelligence_messages").insert({organization_id:member.organization_id,conversation_id:conversationId,role:"assistant",content:assistantText,work_request_id:work.id,metadata:{cycleId:cycle.cycleId,workMode:mode,published:cycle.published,rejected:cycle.rejected,counts:cycle.counts}}).select("id,role,content,metadata,created_at,work_request_id").single();
  if(assistantError||!assistantMessage)throw new Error("The result was completed, but the conversation receipt could not be saved.");
  await admin.from("intelligence_conversations").update({updated_at:new Date().toISOString()}).eq("id",conversationId).eq("organization_id",member.organization_id);
  return NextResponse.json({conversationId,userMessage:{id:userMessage.id,role:"user",content:message},assistantMessage,result,workRequestId:work.id});
 }catch(error){
  const reason=error instanceof Error?error.message:"Intelligence execution failed.";
  await admin.from("work_requests").update({status:"failed",error:{message:reason},completed_at:new Date().toISOString()}).eq("id",work.id).eq("organization_id",member.organization_id);
  const safeMessage="I could not complete this analysis. The request has been recorded for inspection, but no successful result will be reported. "+reason;
  await admin.from("intelligence_messages").insert({organization_id:member.organization_id,conversation_id:conversationId,role:"assistant",content:safeMessage,work_request_id:work.id,metadata:{status:"failed"}});
  return NextResponse.json({error:reason,conversationId,workRequestId:work.id},{status:500});
 }
}
