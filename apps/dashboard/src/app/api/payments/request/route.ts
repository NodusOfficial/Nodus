import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export const runtime="edge";
const plans={starter:{amount:99},growth:{amount:299}} as const;
export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:"Sign in to request paid access."},{status:401});
 const{data:member,error:memberError}=await session.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
 if(memberError||!member)return NextResponse.json({error:"Create a workspace before requesting access."},{status:403});
 if(!["owner","admin"].includes(member.role))return NextResponse.json({error:"Only a workspace owner or admin can submit payment confirmation."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const plan=String(body.plan??"");if(!Object.hasOwn(plans,plan))return NextResponse.json({error:"Choose Starter or Growth."},{status:400});
 const payerEmail=typeof body.payerEmail==="string"?body.payerEmail.trim().toLowerCase():"";
 const transactionReference=typeof body.transactionReference==="string"?body.transactionReference.trim():"";
 const note=typeof body.note==="string"?body.note.trim().slice(0,1000):"";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)||transactionReference.length<5||transactionReference.length>160)return NextResponse.json({error:"Enter the PayPal payer email and the transaction reference from your receipt."},{status:400});
 const admin=createAdminClient();
 const{data:existing}=await admin.from("manual_payment_requests").select("id,status").eq("organization_id",member.organization_id).eq("status","pending").limit(1).maybeSingle();
 if(existing)return NextResponse.json({error:"A payment request is already awaiting review for this workspace."},{status:409});
 const{data,error}=await admin.from("manual_payment_requests").insert({organization_id:member.organization_id,requested_by:user.id,requested_plan:plan,amount:plans[plan as keyof typeof plans].amount,currency:"USD",payer_email:payerEmail,transaction_reference:transactionReference,customer_note:note||null}).select("id,status,requested_plan,amount,currency,created_at").single();
 if(error||!data){if(error?.code==="23505")return NextResponse.json({error:"This PayPal transaction reference has already been submitted, or another request is already pending."},{status:409});return NextResponse.json({error:"The payment confirmation could not be recorded. Contact NODUS with your transaction reference."},{status:503});}
 return NextResponse.json({ok:true,request:data});
}
