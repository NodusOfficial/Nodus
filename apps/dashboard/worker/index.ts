import handler from "vinext/server/fetch-handler";
import {createClient} from "@supabase/supabase-js";
import {runOrganizationCycle} from "@nodus/orchestration-engine";

type WorkerEnv={
 NEXT_PUBLIC_SUPABASE_URL:string;
 SUPABASE_SERVICE_ROLE_KEY:string;
};
type ScheduledEvent={scheduledTime:number;cron:string};
type WorkerContext={waitUntil(promise:Promise<unknown>):void};

async function runDueOrganizations(env:WorkerEnv,scheduledTime:number){
 if(!env.NEXT_PUBLIC_SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)throw new Error("Scheduled intelligence requires Supabase service configuration.");
 const db=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const now=new Date(scheduledTime).toISOString();
 const staleBefore=new Date(scheduledTime-10*60*1000).toISOString();
 const{error:recoveryError}=await db.from("orchestration_cycles").update({status:"failed",current_stage:"recovered_after_timeout",completed_at:now,error:{message:"Cycle exceeded the 10-minute execution lease and was recovered by the scheduler."}}).eq("status","running").lt("started_at",staleBefore);
 if(recoveryError)throw new Error("Recover expired intelligence cycles: "+recoveryError.message);
 const{data:expired,error:expiryError}=await db.from("organizations").update({access_status:"suspended",updated_at:now}).eq("plan","manual").eq("access_status","active").lte("access_expires_at",now).select("id");
 if(expiryError)throw new Error("Expire monthly access terms: "+expiryError.message);
 const expiredIds=(expired??[]).map(x=>x.id);
 if(expiredIds.length){
  await db.from("organization_settings").update({scheduled_analysis_enabled:false,updated_at:now}).in("organization_id",expiredIds);
  await db.from("activity_logs").insert(expiredIds.map(id=>({organization_id:id,actor_type:"system",action:"manual_access_expired",entity_type:"organization",entity_id:id,details:{access_status:"suspended",reason:"monthly_term_expired"}})));
 }
 const{data:organizations,error:organizationsError}=await db.from("organizations").select("id,plan,access_tier,slug").in("access_status",["active","free"]).neq("slug","nodus-public-demo").limit(100);
 if(organizationsError)throw new Error("Load eligible workspaces: "+organizationsError.message);
 const byId=new Map((organizations??[]).map(x=>[x.id,x]));
 const ids=(organizations??[]).map(x=>x.id);if(!ids.length)return{processed:0,skipped:0,expired:expiredIds.length,results:[]};
 const{data:settings,error:settingsError}=await db.from("organization_settings").select("organization_id,analysis_interval_hours").eq("scheduled_analysis_enabled",true).in("organization_id",ids).limit(100);
 if(settingsError)throw new Error("Load scheduled workspace settings: "+settingsError.message);
 const results:Array<Record<string,unknown>>=[];let skipped=0;
 for(const item of settings??[]){
  const organization=byId.get(item.organization_id);if(!organization)continue;
  const{data:latest,error:latestError}=await db.from("orchestration_cycles").select("created_at").eq("organization_id",item.organization_id).in("status",["completed","partial"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(latestError){results.push({organizationId:item.organization_id,error:latestError.message});continue;}
  const due=!latest||scheduledTime-Date.parse(latest.created_at)>=Number(item.analysis_interval_hours??(organization.plan==="free"?24:1))*3600000;
  if(!due){skipped++;continue;}
  try{results.push(await runOrganizationCycle(db,item.organization_id,"scheduled",undefined,organization.plan==="manual"?"advanced":"free"));}
  catch(error){const message=error instanceof Error?error.message:"Unknown scheduled intelligence failure";results.push({organizationId:item.organization_id,error:message});await db.from("activity_logs").insert({organization_id:item.organization_id,actor_type:"system",action:"scheduled_intelligence_failed",entity_type:"organization",entity_id:item.organization_id,details:{message}});}
 }
 return{processed:results.length,skipped,expired:expiredIds.length,results};
}

export default {
 fetch(request:Request,env:any,ctx:any){return handler.fetch(request,env,ctx);},
 scheduled(event:ScheduledEvent,env:WorkerEnv,ctx:WorkerContext){
  ctx.waitUntil(runDueOrganizations(env,event.scheduledTime).then(result=>console.log("NODUS scheduled intelligence completed",result)).catch(error=>console.error("NODUS scheduled intelligence failed",error)));
 }
};
