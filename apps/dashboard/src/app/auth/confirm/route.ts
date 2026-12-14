import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import type {EmailOtpType} from "@supabase/supabase-js";
const allowedTypes=new Set<EmailOtpType>(["signup","invite","magiclink","recovery","email_change","email"]);
const industryMap:Record<string,string>={agency:"marketing_agency",consulting:"consulting",recruitment:"recruitment",service_business:"service_business"};
async function continueAssessment(request:Request,db:Awaited<ReturnType<typeof createClient>>){
 const{data:{user}}=await db.auth.getUser();if(!user)return NextResponse.redirect(new URL("/login?error=confirmation_failed",request.url));
 const invitationId=typeof user.user_metadata?.nodus_invitation_id==="string"?user.user_metadata.nodus_invitation_id:"";
 if(invitationId){
  if(!user.email)return NextResponse.redirect(new URL("/login?error=invitation_email_missing",request.url));
  const admin=createAdminClient();
  const{data:invitation}=await admin.from("workspace_invitations").select("id,status,expires_at,email").eq("id",invitationId).maybeSingle();
  if(!invitation||invitation.status!=="pending"||Date.parse(invitation.expires_at)<=Date.now()||invitation.email.toLowerCase()!==user.email.toLowerCase())return NextResponse.redirect(new URL("/login?error=invitation_invalid",request.url));
  const{data:accepted,error:acceptError}=await admin.rpc("accept_workspace_invitation",{p_invitation_id:invitationId,p_user_id:user.id,p_email:user.email});
  if(acceptError||!accepted)return NextResponse.redirect(new URL("/login?error=invitation_accept_failed",request.url));
  return NextResponse.redirect(new URL("/",request.url));
 }
 const{data:membership,error:membershipError}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(membershipError)return NextResponse.redirect(new URL("/login?error=workspace_lookup_failed",request.url));
 if(membership)return NextResponse.redirect(new URL("/",request.url));
 const assessment=user.user_metadata?.nodus_assessment;
 if(!assessment||typeof assessment!=="object"||Array.isArray(assessment))return NextResponse.redirect(new URL("/?onboarding=required",request.url));
 const name=typeof assessment.workspaceName==="string"?assessment.workspaceName.trim():"";
 const industry=industryMap[String(assessment.businessType)]??"service_business";
 const teamSize=String(assessment.teamSize??"").slice(0,20);
 const challenge=String(assessment.primaryProblem??"").slice(0,80);
 const services=typeof assessment.services==="string"?assessment.services.split(/[\r\n,]/).map((x:string)=>x.trim()).filter(Boolean).slice(0,30):[];
 if(name.length<2||name.length>100||!["solo","2-10","11-50","50+"].includes(teamSize)||!challenge)return NextResponse.redirect(new URL("/signup?error=assessment_incomplete",request.url));
 const base=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"workspace";
 const slug=base+"-"+crypto.randomUUID().slice(0,6);
 const challengeLabels:Record<string,string>={opportunities:"Invisible opportunities",delays:"Project delays",retention:"Client retention",scaling:"Scaling operations",visibility:"Team visibility"};
 const{data:orgId,error}=await db.rpc("create_organization_with_context",{p_name:name,p_slug:slug,p_industry:industry,p_services:services,p_current_challenges:[challengeLabels[challenge]??challenge,"Team size: "+teamSize] ,p_initial_clients:[],p_initial_projects:[]});
 if(error||!orgId)return NextResponse.redirect(new URL("/signup?error=workspace_creation_failed",request.url));
 const plan=String(assessment.plan??"free");
 return NextResponse.redirect(new URL(plan==="free"?"/":"/access?plan="+(plan==="starter"||plan==="growth"?plan:"free"),request.url));
}
export async function GET(request:Request){
 const url=new URL(request.url);const db=await createClient();
 const tokenHash=url.searchParams.get("token_hash");const type=url.searchParams.get("type") as EmailOtpType|null;const code=url.searchParams.get("code");
 if(tokenHash&&type&&allowedTypes.has(type)){const{error}=await db.auth.verifyOtp({token_hash:tokenHash,type});if(!error)return continueAssessment(request,db);}
 if(code){const{error}=await db.auth.exchangeCodeForSession(code);if(!error)return continueAssessment(request,db);}
 return NextResponse.redirect(new URL("/login?error=confirmation_failed",request.url));
}
