import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export const runtime="edge";
export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 const{data:member}=await session.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member||!["owner","admin"].includes(member.role))return NextResponse.json({error:"Workspace owner or admin access is required."},{status:403});
 const{data:org}=await session.from("organizations").select("plan,access_tier,access_status,access_expires_at").eq("id",member.organization_id).maybeSingle();
 if(org?.plan!=="manual"||org?.access_status!=="active"||org?.access_tier!=="growth"||(org.access_expires_at&&Date.parse(org.access_expires_at)<=Date.now()))return NextResponse.json({error:"Team invitations are included with active Growth access."},{status:402});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";const role=body.role==="viewer"?"viewer":"member";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return NextResponse.json({error:"Enter a valid work email."},{status:400});
 const admin=createAdminClient();const{data:invitation,error:insertError}=await admin.from("workspace_invitations").insert({organization_id:member.organization_id,email,role,invited_by:user.id}).select("id").single();
 if(insertError||!invitation)return NextResponse.json({error:insertError?.code==="23505"?"A pending invitation already exists for this email.":"The invitation could not be created."},{status:409});
 const dashboard=process.env.NEXT_PUBLIC_DASHBOARD_URL?.replace(/\/$/,"");const redirectTo=dashboard?dashboard+"/auth/confirm":new URL("/auth/confirm",request.url).toString();
 const{error:inviteError}=await admin.auth.admin.inviteUserByEmail(email,{redirectTo,data:{nodus_invitation_id:invitation.id}});
 if(inviteError){await admin.from("workspace_invitations").update({status:"revoked",updated_at:new Date().toISOString()}).eq("id",invitation.id);return NextResponse.json({error:"Supabase could not send the invitation: "+inviteError.message},{status:502});}
 await admin.from("activity_logs").insert({organization_id:member.organization_id,actor_user_id:user.id,actor_type:"user",action:"workspace_invitation_sent",entity_type:"workspace_invitation",entity_id:invitation.id,details:{email,role}});
 return NextResponse.json({ok:true,invitationId:invitation.id,email,role});
}
