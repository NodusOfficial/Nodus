import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const{id}=await params;const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:member}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return NextResponse.json({error:"No workspace membership."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid JSON."},{status:400});}
 const type=["useful","not_useful","correction","priority_change"].includes(body.feedback_type)?body.feedback_type:null;
 const message=String(body.message??"").trim().slice(0,2000);
 if(!type||(!message&&type!=="useful"&&type!=="not_useful"))return NextResponse.json({error:"Feedback type and any correction are required."},{status:400});
 const admin=createAdminClient();
 const{data:work,error}=await admin.from("work_requests").select("id,objective,directive_id").eq("id",id).eq("organization_id",member.organization_id).maybeSingle();
 if(error||!work)return NextResponse.json({error:"Work request not found."},{status:404});
 const{error:insertError}=await admin.from("work_feedback").insert({organization_id:member.organization_id,work_request_id:id,created_by:user.id,feedback_type:type,message:message||null});
 if(insertError)return NextResponse.json({error:insertError.message},{status:500});
 await admin.from("activity_logs").insert({organization_id:member.organization_id,actor_user_id:user.id,actor_type:"user",action:"intelligence_feedback_submitted",entity_type:"work_request",entity_id:id,details:{feedbackType:type,message}});
 return NextResponse.json({ok:true,message:"Feedback added to Central Intelligence's working context for future cycles."});
}
