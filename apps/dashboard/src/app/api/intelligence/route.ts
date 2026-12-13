import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {runOrganizationCycle} from "@nodus/orchestration-engine";
import {planIntelligenceWork} from "@nodus/orchestration-engine/intelligence";

export const maxDuration=60;

export async function GET(){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:member,error}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(error||!member)return NextResponse.json({error:"No workspace membership."},{status:403});
 const[requests,directives]=await Promise.all([
  session.from("work_requests").select("id,objective,request_type,status,access_mode,plan,result,created_at,completed_at,cycle_id").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(20),
  session.from("business_directives").select("id,title,objective,status,cadence,priority,last_run_at,created_at").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(30)
 ]);
 if(requests.error||directives.error)return NextResponse.json({error:requests.error?.message??directives.error?.message},{status:500});
 return NextResponse.json({requests:requests.data??[],directives:directives.data??[]});
}

export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:member,error:memberError}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(memberError||!member)return NextResponse.json({error:"No workspace membership."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request body."},{status:400});}
 const objective=String(body.objective??"").trim();
 if(objective.length<10||objective.length>4000)return NextResponse.json({error:"Give NODUS an objective between 10 and 4,000 characters."},{status:400});
 const mode=body.mode==="advanced"?"advanced":"free";
 const persistent=Boolean(body.persistent);
 const cadence=["event","daily","weekly","manual"].includes(body.cadence)?body.cadence:"event";
 const priority=["low","normal","high","critical"].includes(body.priority)?body.priority:"normal";
 const admin=createAdminClient();
 const{data:org,error:orgError}=await admin.from("organizations").select("id,name,plan,access_status").eq("id",member.organization_id).maybeSingle();
 if(orgError||!org)return NextResponse.json({error:"Workspace could not be loaded."},{status:500});
 if(org.access_status==="suspended")return NextResponse.json({error:"This workspace is suspended. Contact the workspace administrator."},{status:403});
 if(mode==="advanced"&&org.access_status!=="active")return NextResponse.json({error:"Advanced Work is a paid capability. Your workspace can continue using standard intelligence for free.",upgradeRequired:true},{status:402});
 if(mode==="free"){
  const start=new Date();start.setHours(0,0,0,0);
  const{count,error:usageError}=await admin.from("work_requests").select("id",{count:"exact",head:true}).eq("organization_id",member.organization_id).eq("access_mode","free").gte("created_at",start.toISOString());
  if(usageError)return NextResponse.json({error:usageError.message},{status:500});
  if((count??0)>=5)return NextResponse.json({error:"Today's free intensive request allowance has been used. Your standing monitoring continues; Advanced Work provides higher request capacity and larger analysis scope.",upgradeRequired:true},{status:402});
 }
 const plan=await planIntelligenceWork(objective);
 let directiveId:string|null=null;
 if(persistent){
  const title=String(body.title??objective.split(/[.!?]/)[0]).trim().slice(0,120)||"Standing business objective";
  const{data:directive,error}=await admin.from("business_directives").insert({organization_id:member.organization_id,created_by:user.id,title,objective,status:"active",cadence,priority,success_criteria:plan.successCriteria, constraints:plan.assumptions}).select("id").single();
  if(error||!directive)return NextResponse.json({error:"Could not save the standing objective: "+(error?.message??"unknown error")},{status:500});
  directiveId=directive.id;
 }
 const{data:work,error:workError}=await admin.from("work_requests").insert({organization_id:member.organization_id,created_by:user.id,directive_id:directiveId,objective,request_type:persistent?"directive_run":"one_off",status:"running",access_mode:mode,plan:{...plan,createdAt:new Date().toISOString()}}).select("id").single();
 if(workError||!work)return NextResponse.json({error:"Could not create intelligence request: "+(workError?.message??"unknown error")},{status:500});
 try{
  const cycle=await runOrganizationCycle(admin,member.organization_id,"manual",objective,mode);
  const{data:recommendations,error:recommendationError}=await admin.from("recommendations").select("id,title,rationale,suggested_action,priority,confidence,confidence_basis,verification_result,status").eq("organization_id",member.organization_id).eq("cycle_id",cycle.cycleId).eq("status","published").order("confidence",{ascending:false}).limit(mode==="advanced"?100:25);
  if(recommendationError)throw new Error("Read verified outputs: "+recommendationError.message);
  const result={cycleId:cycle.cycleId,cycleStatus:cycle.status,summary:cycle.summary,counts:cycle.counts,recommendations:recommendations??[],published:cycle.published,rejected:cycle.rejected,workMode:mode};
  const status=cycle.status==="failed"?"failed":cycle.status==="partial"?"partial":"completed";
  const{error:updateError}=await admin.from("work_requests").update({cycle_id:cycle.cycleId,status,result,work_units:Math.max(1,Number(cycle.published??0)+Number(cycle.rejected??0)),completed_at:new Date().toISOString()}).eq("id",work.id).eq("organization_id",member.organization_id);
  if(updateError)throw new Error("Save completed work: "+updateError.message);
  await admin.from("activity_logs").insert({organization_id:member.organization_id,actor_user_id:user.id,actor_type:"central_intelligence",action:"intelligence_request_completed",entity_type:"work_request",entity_id:work.id,details:{objective,mode,persistent,directiveId,cycleId:cycle.cycleId,planModel:plan.plannerModel,published:cycle.published,rejected:cycle.rejected}});
  return NextResponse.json({workRequest:{id:work.id,objective,status,result,plan,directiveId},message:"Central Intelligence completed the request using verified business records."});
 }catch(error){
  const message=error instanceof Error?error.message:"Intelligence execution failed.";
  await admin.from("work_requests").update({status:"failed",error:{message},completed_at:new Date().toISOString()}).eq("id",work.id).eq("organization_id",member.organization_id);
  return NextResponse.json({error:message,workRequestId:work.id},{status:500});
 }
}
