import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;const session=await createClient();const {data:{user}}=await session.auth.getUser();
  if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
  const {data:membership}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
  if(!membership)return NextResponse.json({error:"No organization membership."},{status:403});
  let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid JSON."},{status:400});}
  const admin=createAdminClient();
  const {data:rec,error:readError}=await admin.from("recommendations").select("id,title,status,cycle_id").eq("id",id).eq("organization_id",membership.organization_id).eq("status","published").maybeSingle();
  if(readError||!rec)return NextResponse.json({error:"This deliverable is no longer available for feedback."},{status:404});
  let {data:workRequest}=await admin.from("work_requests").select("id").eq("organization_id",membership.organization_id).eq("cycle_id",rec.cycle_id).limit(1).maybeSingle();
  if(!workRequest){
    const {data:created,error}=await admin.from("work_requests").insert({organization_id:membership.organization_id,created_by:user.id,cycle_id:rec.cycle_id,objective:"Feedback and outcome review for the NODUS deliverable: "+rec.title,request_type:"one_off",status:"completed",access_mode:"free"}).select("id").single();
    if(error||!created)return NextResponse.json({error:"Could not link feedback to its work record."},{status:500});
    workRequest=created;
  }
  const message=typeof body.message==="string"?body.message.trim().slice(0,2000):"";
  const feedbackType=typeof body.feedback_type==="string"?body.feedback_type:"";
  const allowed=["useful","not_useful","correction","priority_change"];
  if(feedbackType){
    if(!allowed.includes(feedbackType))return NextResponse.json({error:"Unsupported feedback category."},{status:400});
    if(message.length<4)return NextResponse.json({error:"Add a short explanation so Central Intelligence can act on the feedback."},{status:400});
    const {error}=await admin.from("work_feedback").insert({organization_id:membership.organization_id,work_request_id:workRequest.id,created_by:user.id,feedback_type:feedbackType,message:"Deliverable "+id+" ("+rec.title+"): "+message});
    if(error)return NextResponse.json({error:"Feedback could not be saved: "+error.message},{status:500});
    await admin.from("activity_logs").insert({organization_id:membership.organization_id,actor_user_id:user.id,actor_type:"user",action:"deliverable_feedback_submitted",entity_type:"recommendation",entity_id:id,details:{feedback_type:feedbackType,message,work_request_id:workRequest.id}});
    return NextResponse.json({ok:true,message:"Feedback recorded for Central Intelligence."});
  }
  const status=body.status;
  if(!["completed","dismissed"].includes(status))return NextResponse.json({error:"Choose completed, dismissed or submit a correction."},{status:400});
  const {data:updated,error}=await admin.from("recommendations").update({status}).eq("id",id).eq("organization_id",membership.organization_id).eq("status","published").select("id,title").maybeSingle();
  if(error||!updated)return NextResponse.json({error:error?.message??"Deliverable could not be updated."},{status:404});
  if(message){
    const {error:feedbackError}=await admin.from("work_feedback").insert({organization_id:membership.organization_id,work_request_id:workRequest.id,created_by:user.id,feedback_type:status==="completed"?"useful":"not_useful",message:"Deliverable "+id+" ("+rec.title+") marked "+status+": "+message});
    if(feedbackError)return NextResponse.json({error:"Status updated, but feedback could not be saved: "+feedbackError.message},{status:500});
  }
  await admin.from("activity_logs").insert({organization_id:membership.organization_id,actor_user_id:user.id,actor_type:"user",action:"recommendation_"+status,entity_type:"recommendation",entity_id:updated.id,details:{title:updated.title,message,work_request_id:workRequest.id}});
  return NextResponse.json({ok:true,recommendation:updated});
}
