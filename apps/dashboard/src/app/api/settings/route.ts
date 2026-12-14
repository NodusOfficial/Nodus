import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export const runtime="edge";
const lines=(value:unknown,max=20)=>Array.isArray(value)?value.filter((x):x is string=>typeof x==="string").map(x=>x.trim()).filter(Boolean).slice(0,max):[];
export async function PATCH(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 const{data:member}=await session.from("organization_members").select("organization_id,role,organizations(plan,access_status,access_expires_at)").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member||!["owner","admin"].includes(member.role))return NextResponse.json({error:"Workspace owner or admin access is required."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const name=typeof body.name==="string"?body.name.trim():"";const industry=String(body.industry??"");const teamSize=String(body.teamSize??"");
 const interval=Number(body.analysisIntervalHours),neglected=Number(body.neglectedClientDays),stalled=Number(body.stalledProjectDays);
 const allowedIndustries=["service_business","marketing_agency","web_agency","consulting","recruitment"];
 if(name.length<2||name.length>100||!allowedIndustries.includes(industry)||!["solo","2-10","11-50","50+"].includes(teamSize))return NextResponse.json({error:"Enter a valid organization name and business type."},{status:400});
 if(![1,2,4,6,12,24].includes(interval)||!Number.isInteger(neglected)||neglected<3||neglected>180||!Number.isInteger(stalled)||stalled<3||stalled>90)return NextResponse.json({error:"Analysis interval or risk thresholds are outside the allowed range."},{status:400});
 const scheduled=body.scheduledAnalysisEnabled===true;const access=(member as any).organizations;
 const allowedSchedule=(access.plan==="manual"&&access.access_status==="active"&&(!access.access_expires_at||Date.parse(access.access_expires_at)>Date.now()))||(access.plan==="free"&&access.access_status==="free"&&interval===24);if(scheduled&&!allowedSchedule)return NextResponse.json({error:"Free workspaces are limited to daily intelligence. Continuous scheduling requires active private access."},{status:409});
 const db=createAdminClient();const{data:saved,error:saveError}=await db.rpc("update_workspace_settings",{p_org_id:member.organization_id,p_user_id:user.id,p_name:name,p_industry:industry,p_services:lines(body.services),p_current_challenges:lines(body.currentChallenges),p_analysis_interval_hours:interval,p_scheduled_analysis_enabled:scheduled,p_neglected_client_days:neglected,p_stalled_project_days:stalled,p_team_size:teamSize});
 if(saveError||!saved)return NextResponse.json({error:"Settings could not be saved atomically: "+(saveError?.message??"missing save receipt")},{status:503});
 return NextResponse.json({ok:true});
}
