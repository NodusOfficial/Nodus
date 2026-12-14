import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {runOrganizationCycle} from "@nodus/orchestration-engine";

export const maxDuration=60;

export async function POST(request:Request){
  const session=await createClient();const {data:{user}}=await session.auth.getUser();
  if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
  const {data:membership,error:membershipError}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
  if(membershipError||!membership)return NextResponse.json({error:"No organization membership found."},{status:403});
  const {data:organization}=await session.from("organizations").select("access_status,plan,access_expires_at").eq("id",membership.organization_id).maybeSingle();
  const freeAccess=organization?.plan==="free"&&["free","active"].includes(organization?.access_status??"");
  const advancedAccess=organization?.access_status==="active"&&organization?.plan!=="free"&&(!organization?.access_expires_at||Date.parse(organization.access_expires_at)>Date.now());
  if(!freeAccess&&!advancedAccess)return NextResponse.json({error:"Workspace intelligence access is not active."},{status:402});
  const workMode=advancedAccess?"advanced":"free";
  let objective="";try{const form=await request.formData();objective=String(form.get("objective")??"").trim();}catch{}
  if(objective.length<10||objective.length>1200)return NextResponse.json({error:"Describe a business outcome in 10 to 1,200 characters."},{status:400});
  const admin=createAdminClient();
  const {data:activeCycle,error:activeCycleError}=await admin.from("orchestration_cycles").select("id").eq("organization_id",membership.organization_id).eq("status","running").limit(1).maybeSingle();
  if(activeCycleError)return NextResponse.json({error:"Current work status could not be checked safely."},{status:503});
  if(activeCycle)return NextResponse.json({error:"Central Intelligence is already supervising an active cycle. This objective has not been queued; submit it after the current work finishes."},{status:409});
  const now=new Date();const dayStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())).toISOString();
  const dailyLimit=workMode==="free"?1:5;
  const {count,error:quotaError}=await admin.from("work_requests").select("id",{count:"exact",head:true}).eq("organization_id",membership.organization_id).eq("access_mode",workMode).gte("created_at",dayStart);
  if(quotaError)return NextResponse.json({error:"Usage could not be checked safely. Please try again later."},{status:503});
  if((count??0)>=dailyLimit)return NextResponse.json({error:workMode==="free"?"The free objective allowance for today has been used.":"The daily advanced-work limit has been reached. Your usage allowance will reset tomorrow."},{status:429});
  const {data:workRequest,error:requestError}=await admin.from("work_requests").insert({organization_id:membership.organization_id,created_by:user.id,objective,request_type:"one_off",status:"planning",access_mode:workMode}).select("id").single();
  if(requestError||!workRequest)return NextResponse.json({error:"Central Intelligence could not register this objective: "+(requestError?.message??"unknown error")},{status:500});
  try{
    await admin.from("work_requests").update({status:"running",started_at:new Date().toISOString()}).eq("id",workRequest.id);
    const result=await runOrganizationCycle(admin,membership.organization_id,"manual",objective,workMode);
    const workStatus=result.status==="running"?"running":result.status==="partial"?"partial":result.status==="failed"?"failed":"completed";
    const {error:updateError}=await admin.from("work_requests").update({cycle_id:result.cycleId,status:workStatus,plan:result.plan??{},result:{summary:result.summary,published:result.published,rejected:result.rejected,counts:result.counts,workMode:result.workMode},completed_at:workStatus==="running"?null:new Date().toISOString()}).eq("id",workRequest.id);
    if(updateError)throw new Error("Work completed, but its request receipt could not be updated: "+updateError.message);
    const destination=new URL("/",request.url);destination.searchParams.set("objective",workStatus);destination.searchParams.set("request",workRequest.id);
    return NextResponse.redirect(destination,{status:303});
  }catch(e){
    await admin.from("work_requests").update({status:"failed",error:{message:e instanceof Error?e.message:"Unknown execution failure"},completed_at:new Date().toISOString()}).eq("id",workRequest.id);
    return NextResponse.json({error:e instanceof Error?e.message:"Central Intelligence could not complete this objective."},{status:500});
  }
}
