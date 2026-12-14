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
 const db=createAdminClient();const access_status=action==="suspend"?"suspended":"active";
 const{data:updated,error:updateError}=await db.rpc("set_manual_access_status",{p_org_id:organizationId,p_user_id:user.id,p_status:access_status});
 if(updateError||!updated)return NextResponse.json({error:"Workspace access could not be updated atomically: "+(updateError?.message??"missing status receipt")},{status:503});
 return NextResponse.json({ok:true,access_status:updated});
}
