import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
const outcomes=new Set(["accepted","rejected","ignored","completed"]);
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const{id}=await params;const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:membership}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(!membership)return NextResponse.json({error:"No organization membership."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid JSON."},{status:400});}
 const admin=createAdminClient();const org=membership.organization_id;
 const{data:rec,error:readError}=await admin.from("recommendations").select("id,title,rationale,suggested_action,status,cycle_id,priority").eq("id",id).eq("organization_id",org).in("status",["published","accepted","ignored"]).maybeSingle();
 if(readError||!rec)return NextResponse.json({error:"This recommendation is no longer available for feedback."},{status:404});
 let{data:workRequest}=await admin.from("work_requests").select("id").eq("organization_id",org).eq("cycle_id",rec.cycle_id).limit(1).maybeSingle();
 if(!workRequest){
  const{data:created,error}=await admin.from("work_requests").insert({organization_id:org,created_by:user.id,cycle_id:rec.cycle_id,objective:"Outcome review for NODUS recommendation: "+rec.title,request_type:"one_off",status:"completed",access_mode:"free"}).select("id").single();
  if(error||!created)return NextResponse.json({error:"Could not link this outcome to its work record."},{status:500});workRequest=created;
 }
 const message=typeof body.message==="string"?body.message.trim().slice(0,2000):"";
 const feedbackType=typeof body.feedback_type==="string"?body.feedback_type:"";
 if(feedbackType){
  const allowed=["useful","not_useful","correction","priority_change"];
  if(!allowed.includes(feedbackType))return NextResponse.json({error:"Unsupported feedback category."},{status:400});
  if(message.length<4)return NextResponse.json({error:"Add a short explanation so Central Intelligence can learn from this feedback."},{status:400});
  const{error}=await admin.from("work_feedback").insert({organization_id:org,work_request_id:workRequest.id,created_by:user.id,feedback_type:feedbackType,message:"Recommendation "+id+" ("+rec.title+"): "+message});
  if(error)return NextResponse.json({error:"Feedback could not be saved: "+error.message},{status:500});
  await admin.from("activity_logs").insert({organization_id:org,actor_user_id:user.id,actor_type:"user",action:"recommendation_feedback_submitted",entity_type:"recommendation",entity_id:id,details:{feedback_type:feedbackType,work_request_id:workRequest.id}});
  return NextResponse.json({ok:true,message:"Feedback recorded for Central Intelligence."});
 }
 const outcome=String(body.status??"");
 if(!outcomes.has(outcome))return NextResponse.json({error:"Choose accepted, rejected, ignored or completed."},{status:400});
 const{error:outcomeError}=await admin.from("recommendation_outcomes").insert({organization_id:org,recommendation_id:id,created_by:user.id,outcome,note:message||null});
 if(outcomeError)return NextResponse.json({error:"Outcome could not be recorded: "+outcomeError.message},{status:500});
 const{data:updated,error:updateError}=await admin.from("recommendations").update({status:outcome}).eq("id",id).eq("organization_id",org).select("id,title,status").single();
 if(updateError||!updated)return NextResponse.json({error:"Outcome was recorded, but the recommendation state could not be updated: "+(updateError?.message??"unknown error")},{status:500});
 await admin.from("activity_logs").insert({organization_id:org,actor_user_id:user.id,actor_type:"user",action:"recommendation_"+outcome,entity_type:"recommendation",entity_id:id,details:{title:updated.title,note:message,work_request_id:workRequest.id}});
 return NextResponse.json({ok:true,recommendation:updated,message:"Outcome recorded. Future ranking will learn from it."});
}
