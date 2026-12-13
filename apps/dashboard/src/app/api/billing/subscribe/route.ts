import {NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";

export const runtime="nodejs";
const plans={starter:{price:99,env:"PAYPAL_PLAN_STARTER_ID"},growth:{price:299,env:"PAYPAL_PLAN_GROWTH_ID"}} as const;
type Plan=keyof typeof plans;
function paypalBase(){return process.env.PAYPAL_ENV==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";}
async function accessToken(){
 const id=process.env.PAYPAL_CLIENT_ID,secret=process.env.PAYPAL_CLIENT_SECRET;
 if(!id||!secret)throw new Error("Subscription checkout is not configured.");
 const auth=Buffer.from(id+":"+secret).toString("base64");
 const response=await fetch(paypalBase()+"/v1/oauth2/token",{method:"POST",headers:{Authorization:"Basic "+auth,"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials",cache:"no-store"});
 const data=await response.json();if(!response.ok||!data.access_token)throw new Error("Payment provider authentication failed.");
 return String(data.access_token);
}
export async function POST(request:Request){
 const session=await createClient();const{data:{user}}=await session.auth.getUser();
 if(!user)return NextResponse.json({error:"Sign in before choosing a plan."},{status:401});
 const{data:member,error:memberError}=await session.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
 if(memberError||!member)return NextResponse.json({error:"Create a business workspace first."},{status:403});
 if(!["owner","admin"].includes(member.role))return NextResponse.json({error:"Only a workspace owner or admin can change billing."},{status:403});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const plan=String(body.plan??"") as Plan;if(!(plan in plans))return NextResponse.json({error:"Choose Starter or Growth."},{status:400});
 const planId=process.env[plans[plan].env];if(!planId)return NextResponse.json({error:"This subscription plan has not been configured by the NODUS operator."},{status:503});
 const appUrl=process.env.NODUS_APP_URL??new URL(request.url).origin;
 const admin=createAdminClient();
 const{data:current,error:currentError}=await admin.from("billing_subscriptions").select("id,status").eq("organization_id",member.organization_id).in("status",["approval_pending","active"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(currentError)return NextResponse.json({error:"Current subscription status could not be checked."},{status:503});
 if(current?.status==="active")return NextResponse.json({error:"This workspace already has an active subscription. Manage the current plan before starting another."},{status:409});
 if(current?.status==="approval_pending")return NextResponse.json({error:"A subscription checkout is already awaiting approval. Complete or cancel that checkout first."},{status:409});
 const requestId=randomUUID();
 const{data:attempt,error:attemptError}=await admin.from("billing_subscriptions").insert({organization_id:member.organization_id,provider:"paypal",provider_subscription_id:"pending:"+requestId,provider_plan_id:planId,plan,status:"approval_pending",amount:plans[plan].price,currency:"USD",provider_payload:{requestId}}).select("id").single();
 if(attemptError||!attempt)return NextResponse.json({error:"A checkout is already open or the subscription record could not be created."},{status:409});
 try{
  const token=await accessToken();
  const response=await fetch(paypalBase()+"/v1/billing/subscriptions",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json","PayPal-Request-Id":requestId,Prefer:"return=representation"},body:JSON.stringify({plan_id:planId,custom_id:member.organization_id,subscriber:user.email?{email_address:user.email}:undefined,application_context:{brand_name:"NODUS",locale:"en-US",user_action:"SUBSCRIBE_NOW",shipping_preference:"NO_SHIPPING",return_url:appUrl.replace(/\/$/,"")+"/billing/return",cancel_url:appUrl.replace(/\/$/,"")+"/billing?checkout=cancelled"}}),cache:"no-store"});
  const data=await response.json();if(!response.ok||!data.id)throw new Error("The payment provider could not create the subscription.");
  const approval=data.links?.find((x:any)=>x.rel==="approve")?.href;
  if(typeof approval!=="string")throw new Error("The payment provider did not return an approval link.");
  const{error:saveError}=await admin.from("billing_subscriptions").update({provider_subscription_id:data.id,provider_payload:{status:data.status,create_time:data.create_time,requestId}}).eq("id",attempt.id);
  if(saveError)throw new Error("The provider created a subscription but NODUS could not save its receipt. Contact support before retrying.");
  await admin.from("organizations").update({plan,access_status:"pending_payment"}).eq("id",member.organization_id);
  return NextResponse.json({approvalUrl:approval,subscriptionId:data.id});
 }catch(error){
  const reason=error instanceof Error?error.message:"Checkout could not be started.";
  await admin.from("billing_subscriptions").update({status:"payment_failed",provider_payload:{requestId,checkoutError:reason}}).eq("id",attempt.id);
  return NextResponse.json({error:reason},{status:503});
 }
}
