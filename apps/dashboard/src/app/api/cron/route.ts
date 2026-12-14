import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {runOrganizationCycle} from "@nodus/orchestration-engine";

export const maxDuration=60;
export async function GET(request:Request){
 const authorization=request.headers.get("authorization");
 if(!process.env.CRON_SECRET||authorization!==`Bearer ${process.env.CRON_SECRET}`)return NextResponse.json({error:"Unauthorized"},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return NextResponse.json({error:"Database service is not configured."},{status:503});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const now=new Date().toISOString();
 const{data:expired,error:expiryError}=await db.from("organizations").update({access_status:"suspended",updated_at:now}).eq("plan","manual").eq("access_status","active").lte("access_expires_at",now).select("id");
 if(expiryError)return NextResponse.json({error:"Paid access expiry check failed: "+expiryError.message},{status:500});
 const expiredIds=(expired??[]).map(x=>x.id);
 if(expiredIds.length){await db.from("organization_settings").update({scheduled_analysis_enabled:false,updated_at:now}).in("organization_id",expiredIds);await db.from("activity_logs").insert(expiredIds.map(id=>({organization_id:id,actor_type:"system",action:"manual_access_expired",entity_type:"organization",entity_id:id,details:{access_status:"suspended",reason:"monthly_term_expired"}})));}
 await db.from("orchestration_cycles").update({status:"failed",current_stage:"recovered_after_timeout",completed_at:new Date().toISOString(),error:{message:"Cycle exceeded the 10-minute execution lease."}}).eq("status","running").lt("started_at",new Date(Date.now()-10*60*1000).toISOString());
 const{data:activeOrganizations,error:activeError}=await db.from("organizations").select("id,plan,slug").in("access_status",["active","free"]).neq("slug","nodus-public-demo").limit(25);
 if(activeError)return NextResponse.json({error:activeError.message},{status:500});
 const activeIds=(activeOrganizations??[]).map(x=>x.id);
 if(!activeIds.length)return NextResponse.json({ok:true,processed:0,results:[]});
 const{data:orgs,error}=await db.from("organization_settings").select("organization_id,analysis_interval_hours").eq("scheduled_analysis_enabled",true).in("organization_id",activeIds).limit(25);
 if(error)return NextResponse.json({error:error.message},{status:500});
 const results=[];
 for(const org of orgs??[]){
  const{data:latest}=await db.from("orchestration_cycles").select("created_at").eq("organization_id",org.organization_id).in("status",["completed","partial"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
  const due=!latest||Date.now()-Date.parse(latest.created_at)>=org.analysis_interval_hours*3600000;
  if(!due)continue;
  try{results.push(await runOrganizationCycle(db,org.organization_id,"scheduled",undefined,activeOrganizations?.find(x=>x.id===org.organization_id)?.plan==="manual"?"advanced":"free"));}
  catch(error){results.push({organizationId:org.organization_id,error:error instanceof Error?error.message:"Cycle failed"});}
 }
 return NextResponse.json({ok:true,processed:results.length,results});
}
