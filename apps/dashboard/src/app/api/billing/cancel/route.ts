import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";

export const runtime="nodejs";
function base(){return process.env.PAYPAL_ENV==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";}
async function getToken(){const id=process.env.PAYPAL_CLIENT_ID,secret=process.env.PAYPAL_CLIENT_SECRET;if(!id||!secret)throw new Error("Payment provider is not configured.");const r=await fetch(base()+"/v1/oauth2/token",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64"),"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials",cache:"no-store"});const j=await r.json();if(!r.ok||!j.access_token)throw new Error("Could not authenticate with the payment provider.");return String(j.access_token);}
export async function POST(){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const{data:member}=await session.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();if(!member)return NextResponse.json({error:"No workspace membership."},{status:403});
 if(!["owner","admin"].includes(member.role))return NextResponse.json({error:"Only a workspace owner or admin can change billing."},{status:403});
 const db=createAdminClient();const{data:sub,error}=await db.from("billing_subscriptions").select("id,provider_subscription_id,status").eq("organization_id",member.organization_id).eq("status","active").order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(error||!sub)return NextResponse.json({error:"No active subscription was found."},{status:404});
 try{const access=await getToken();const response=await fetch(base()+"/v1/billing/subscriptions/"+encodeURIComponent(sub.provider_subscription_id)+"/cancel",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({reason:"Cancelled by workspace owner through NODUS billing settings."}),cache:"no-store"});if(!response.ok&&response.status!==204){const body=await response.text();throw new Error("Payment provider rejected the cancellation request: "+body.slice(0,300));}await db.from("billing_subscriptions").update({cancel_at_period_end:true,provider_payload:{cancellationRequestedAt:new Date().toISOString()}}).eq("id",sub.id);return NextResponse.json({ok:true,message:"Cancellation requested. Access will update when the payment provider confirms the subscription state."});}
 catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Cancellation could not be completed."},{status:503});}
}
