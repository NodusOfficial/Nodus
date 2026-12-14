import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
const attempts=new Map<string,{count:number;reset:number}>();
async function equalSecret(candidate:string,expected:string){const encoder=new TextEncoder();const[a,b]=await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(candidate)),crypto.subtle.digest("SHA-256",encoder.encode(expected))]);const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;}
export const runtime="edge";
export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 const{data:member}=await session.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();if(!member)return NextResponse.json({error:"No workspace membership found."},{status:403});
 if(!["owner","admin"].includes(member.role))return NextResponse.json({error:"Only a workspace owner or admin can activate access."},{status:403});
 const key=user.id;const now=Date.now();const previous=attempts.get(key);if(previous&&previous.reset>now&&previous.count>=5)return NextResponse.json({error:"Too many activation attempts. Try again later."},{status:429});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const code=typeof body.code==="string"?body.code.trim():"";if(code.length<8||code.length>128)return NextResponse.json({error:"Enter a valid activation code."},{status:400});
 const expected=process.env.NODUS_ACCESS_CODE;if(!expected)return NextResponse.json({error:"Manual activation is not configured. Contact the NODUS operator."},{status:503});
 attempts.set(key,{count:previous&&previous.reset>now?previous.count+1:1,reset:previous&&previous.reset>now?previous.reset:now+15*60*1000});
 if(!await equalSecret(code,expected))return NextResponse.json({error:"That activation code is not valid."},{status:403});
 const admin=createAdminClient();const{data:organization,error:readError}=await admin.from("organizations").select("id,plan,access_status").eq("id",member.organization_id).single();
 if(readError||!organization)return NextResponse.json({error:"Workspace access could not be checked."},{status:503});
 if(organization.plan==="manual"&&organization.access_status==="active")return NextResponse.json({ok:true,alreadyActive:true});
 const{error:updateError}=await admin.from("organizations").update({plan:"manual",access_status:"active"}).eq("id",member.organization_id);
 if(updateError)return NextResponse.json({error:"The workspace could not be activated: "+updateError.message},{status:503});
 const version=process.env.NODUS_ACCESS_CODE_VERSION??"manual-v1";
 const{error:activationError}=await admin.from("manual_access_activations").upsert({organization_id:member.organization_id,activated_by:user.id,code_version:version},{onConflict:"organization_id"});
 if(activationError)return NextResponse.json({error:"Access was enabled but its audit receipt could not be saved: "+activationError.message},{status:503});
 await admin.from("activity_logs").insert({organization_id:member.organization_id,actor_user_id:user.id,actor_type:"user",action:"manual_workspace_access_activated",entity_type:"organization",entity_id:member.organization_id,details:{code_version:version}});
 attempts.delete(key);
 return NextResponse.json({ok:true});
}
