import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export const runtime="edge";
export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();const adminEmail=process.env.NODUS_ADMIN_EMAIL?.trim().toLowerCase();
 if(!user||!adminEmail||user.email?.toLowerCase()!==adminEmail)return NextResponse.json({error:"Not authorized."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const requestId=String(body.requestId??"");const decision=String(body.decision??"");const note=typeof body.note==="string"?body.note.trim().slice(0,1000):"";
 if(!/^[0-9a-f-]{36}$/i.test(requestId)||!["approve","reject"].includes(decision))return NextResponse.json({error:"Invalid payment review action."},{status:400});
 const admin=createAdminClient();const{data,error}=await admin.rpc("review_manual_payment_request",{p_request_id:requestId,p_user_id:user.id,p_decision:decision,p_note:note});
 if(error||!data)return NextResponse.json({error:"Payment request could not be reviewed: "+(error?.message??"missing review receipt")},{status:503});
 return NextResponse.json({ok:true,result:data});
}
