import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export const runtime="edge";
const lines=(value:unknown,max=20)=>Array.isArray(value)?value.filter((x):x is string=>typeof x==="string").map(x=>x.trim()).filter(Boolean).slice(0,max):[];
export async function PATCH(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 const{data:member}=await session.from("organization_members").select("organization_id,role,organizations(plan,access_status)").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member||!["owner","admin"].includes(member.role))return NextResponse.json({error:"Workspace owner or admin access is required."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const name=typeof body.name==="string"?body.name.trim():"";const industry=String(body.industry??"");
 const interval=Number(body.analysisIntervalHours),neglected=Number(body.neglectedClientDays),stalled=Number(body.stalledProjectDays);
 const allowedIndustries=["service_business","agency","consultancy","recruitment","professional_services","other"];
 if(name.length<2||name.length>100||!allowedIndustries.includes(industry))return NextResponse.json({error:"Enter a valid organization name and business type."},{status:400});
 if(![1,2,4,6,12,24].includes(interval)||!Number.isInteger(neglected)||neglected<3||neglected>180||!Number.isInteger(stalled)||stalled<3||stalled>90)return NextResponse.json({error:"Analysis interval or risk thresholds are outside the allowed range."},{status:400});
 const scheduled=body.scheduledAnalysisEnabled===true;const access=(member as any).organizations;
 if(scheduled&&(access.plan!=="manual"||access.access_status!=="active"))return NextResponse.json({error:"Continuous scheduling requires active private access."},{status:409});
 const db=createAdminClient();const{error:orgError}=await db.from("organizations").update({name,industry,updated_at:new Date().toISOString()}).eq("id",member.organization_id);
 if(orgError)return NextResponse.json({error:"Organization details could not be saved."},{status:503});
 const{error:settingsError}=await db.from("organization_settings").update({services:lines(body.services),current_challenges:lines(body.currentChallenges),analysis_interval_hours:interval,scheduled_analysis_enabled:scheduled,auto_create_internal_tasks:body.autoCreateInternalTasks===true,neglected_client_days:neglected,stalled_project_days:stalled,updated_at:new Date().toISOString()}).eq("organization_id",member.organization_id);
 if(settingsError)return NextResponse.json({error:"Intelligence settings could not be saved."},{status:503});
 await db.from("activity_logs").insert({organization_id:member.organization_id,actor_user_id:user.id,actor_type:"user",action:"workspace_settings_updated",entity_type:"organization",entity_id:member.organization_id,details:{industry,analysis_interval_hours:interval,scheduled_analysis_enabled:scheduled}});
 return NextResponse.json({ok:true});
}
