import {NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";

export const runtime="nodejs";
function base(){return process.env.PAYPAL_ENV==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";}
async function token(){
 const id=process.env.PAYPAL_CLIENT_ID,secret=process.env.PAYPAL_CLIENT_SECRET;
 if(!id||!secret)throw new Error("Payment provider credentials are missing.");
 const response=await fetch(base()+"/v1/oauth2/token",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64"),"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials",cache:"no-store"});
 const data=await response.json();if(!response.ok||!data.access_token)throw new Error("Could not authenticate with payment provider.");
 return String(data.access_token);
}
async function verify(event:unknown,request:Request){
 const webhookId=process.env.PAYPAL_WEBHOOK_ID;if(!webhookId)return false;
 const access=await token();
 const response=await fetch(base()+"/v1/notifications/verify-webhook-signature",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({
  auth_algo:request.headers.get("paypal-auth-algo"),
  cert_url:request.headers.get("paypal-cert-url"),
  transmission_id:request.headers.get("paypal-transmission-id"),
  transmission_sig:request.headers.get("paypal-transmission-sig"),
  transmission_time:request.headers.get("paypal-transmission-time"),
  webhook_id:webhookId,
  webhook_event:event
 }),cache:"no-store"});
 const result=await response.json();return response.ok&&result.verification_status==="SUCCESS";
}
export async function POST(request:Request){
 const raw=await request.text();let event:any;try{event=JSON.parse(raw);}catch{return NextResponse.json({error:"Invalid webhook payload."},{status:400});}
 if(!event?.id||!event?.event_type)return NextResponse.json({error:"Incomplete webhook event."},{status:400});
 try{
  if(!await verify(event,request))return NextResponse.json({error:"Webhook signature verification failed."},{status:400});
  const db=createAdminClient();
  const{data:existing}=await db.from("billing_webhook_events").select("id,processed_at").eq("provider","paypal").eq("provider_event_id",event.id).maybeSingle();
  if(existing?.processed_at)return NextResponse.json({ok:true,duplicate:true});
  if(!existing){
   const{error:insertError}=await db.from("billing_webhook_events").insert({provider:"paypal",provider_event_id:event.id,event_type:event.event_type,payload:{resourceId:event.resource?.id??event.resource?.billing_agreement_id??null,resourceStatus:event.resource?.status??null,createTime:event.create_time??null}});
   if(insertError)return NextResponse.json({error:"Could not record webhook receipt."},{status:503});
  }
  const subscriptionId=String(event.resource?.id??event.resource?.billing_agreement_id??"");
  const subscriptionEvents=new Set(["BILLING.SUBSCRIPTION.CREATED","BILLING.SUBSCRIPTION.ACTIVATED","BILLING.SUBSCRIPTION.UPDATED","BILLING.SUBSCRIPTION.CANCELLED","BILLING.SUBSCRIPTION.SUSPENDED","BILLING.SUBSCRIPTION.EXPIRED","BILLING.SUBSCRIPTION.PAYMENT.FAILED","PAYMENT.SALE.COMPLETED","PAYMENT.SALE.REFUNDED","PAYMENT.SALE.REVERSED"]);
  if(!subscriptionEvents.has(event.event_type)){
   await db.from("billing_webhook_events").update({processed_at:new Date().toISOString()}).eq("provider","paypal").eq("provider_event_id",event.id);
   return NextResponse.json({ok:true,ignored:true});
  }
  if(!subscriptionId)return NextResponse.json({error:"Subscription identifier missing from event."},{status:422});
  const{data:sub,error:subError}=await db.from("billing_subscriptions").select("id,organization_id,plan,provider_plan_id,status").eq("provider","paypal").eq("provider_subscription_id",subscriptionId).maybeSingle();
  if(subError||!sub)return NextResponse.json({error:"Subscription record not found; webhook will be retried."},{status:503});
  if(event.resource?.plan_id&&String(event.resource.plan_id)!==sub.provider_plan_id)return NextResponse.json({error:"Webhook plan does not match the stored subscription."},{status:422});
  if(event.resource?.custom_id&&String(event.resource.custom_id)!==sub.organization_id)return NextResponse.json({error:"Webhook organization does not match the stored subscription."},{status:422});
  const type=String(event.event_type);
  let status:string=sub.status;
  if(type==="BILLING.SUBSCRIPTION.CREATED")status="approval_pending";
  if(type==="BILLING.SUBSCRIPTION.ACTIVATED")status="active";
  if(type==="BILLING.SUBSCRIPTION.UPDATED"){
   const providerStatus=String(event.resource?.status??"").toUpperCase();
   status=providerStatus==="ACTIVE"?"active":providerStatus==="SUSPENDED"?"suspended":providerStatus==="CANCELLED"?"cancelled":sub.status;
  }
  if(type==="BILLING.SUBSCRIPTION.CANCELLED"||type==="BILLING.SUBSCRIPTION.EXPIRED")status=type.endsWith("EXPIRED")?"expired":"cancelled";
  if(type==="BILLING.SUBSCRIPTION.SUSPENDED"||type==="PAYMENT.SALE.REFUNDED"||type==="PAYMENT.SALE.REVERSED")status="suspended";
  if(type==="BILLING.SUBSCRIPTION.PAYMENT.FAILED")status="payment_failed";
  const update:any={status,provider_payload:{lastEventType:type,lastEventId:event.id,resourceStatus:event.resource?.status??null,planId:event.resource?.plan_id??null,updateTime:event.resource?.update_time??null} ,updated_at:new Date().toISOString()};
  if(type==="PAYMENT.SALE.COMPLETED")update.last_payment_at=event.create_time??new Date().toISOString();
  if(event.resource?.start_time)update.current_period_start=event.resource.start_time;
  if(event.resource?.billing_info?.next_billing_time)update.current_period_end=event.resource.billing_info.next_billing_time;
  const{error:updateError}=await db.from("billing_subscriptions").update(update).eq("id",sub.id);
  if(updateError)return NextResponse.json({error:"Could not update subscription state."},{status:503});
  if(status==="active"){
   await db.from("organizations").update({plan:sub.plan,access_status:"active"}).eq("id",sub.organization_id);
  }else if(["cancelled","expired"].includes(status)){
   const{data:other}=await db.from("billing_subscriptions").select("plan").eq("organization_id",sub.organization_id).eq("status","active").neq("id",sub.id).limit(1).maybeSingle();
   await db.from("organizations").update(other?{plan:other.plan,access_status:"active"}:{plan:"free",access_status:"free"}).eq("id",sub.organization_id);
  }else if(["suspended","payment_failed"].includes(status)){
   await db.from("organizations").update({access_status:"suspended"}).eq("id",sub.organization_id);
  }
  const{error:doneError}=await db.from("billing_webhook_events").update({processed_at:new Date().toISOString(),processing_error:null}).eq("provider","paypal").eq("provider_event_id",event.id);
  if(doneError)return NextResponse.json({error:"Subscription changed but webhook receipt could not be finalized."},{status:503});
  return NextResponse.json({ok:true});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Webhook processing failed."},{status:503});}
}
