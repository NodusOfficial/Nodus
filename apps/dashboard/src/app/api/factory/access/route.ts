import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export const runtime="edge";
export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();const adminEmail=process.env.NODUS_ADMIN_EMAIL?.trim().toLowerCase();
 if(!user||!adminEmail||user.email?.toLowerCase()!==adminEmail)return NextResponse.json({error:"Not authorized."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const organizationId=String(body.organizationId??"");const action=String(body.action??"");
 if(!/^[0-9a-f-]{36}$/i.test(organizationId)||!["suspend","reactivate"].includes(action))return NextResponse.json({error:"Invalid workspace action."},{status:400});
 const db=createAdminClient();const{data:organization,error:readError}=await db.from("organizations").select("id,plan,access_status").eq("id",organizationId).maybeSingle();
 if(readError||!organization)return NextResponse.json({error:"Workspace not found."},{status:404});
 if(action==="reactivate"&&organization.plan!=="manual")return NextResponse.json({error:"Only manually activated workspaces can be reactivated."},{status:409});
 const access_status=action==="suspend"?"suspended":"active";
 const{error:updateError}=await db.from("organizations").update({access_status}).eq("id",organizationId);
 if(updateError)return NextResponse.json({error:"Workspace access could not be updated."},{status:503});
 const{error:settingsError}=await db.from("organization_settings").update({scheduled_analysis_enabled:action==="reactivate"}).eq("organization_id",organizationId);
 if(settingsError)return NextResponse.json({error:"Access changed but scheduled intelligence state could not be updated."},{status:503});
 await db.from("activity_logs").insert({organization_id:organizationId,actor_user_id:user.id,actor_type:"admin",action:action==="suspend"?"workspace_access_suspended":"workspace_access_reactivated",entity_type:"organization",entity_id:organizationId,details:{previous_status:organization.access_status,access_status}});
 return NextResponse.json({ok:true,access_status});
}
