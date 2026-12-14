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
 const staleBefore=new Date(scheduledTime-10*60*1000).toISOString();
 const{error:recoveryError}=await db.from("orchestration_cycles").update({status:"failed",current_stage:"recovered_after_timeout",completed_at:new Date(scheduledTime).toISOString(),error:{message:"Cycle exceeded the 10-minute execution lease and was recovered by the scheduler."}}).eq("status","running").lt("started_at",staleBefore);
 if(recoveryError)throw new Error("Recover expired intelligence cycles: "+recoveryError.message);
 const{data:organizations,error:organizationsError}=await db.from("organizations").select("id").eq("access_status","active").limit(25);
 if(organizationsError)throw new Error("Load active workspaces: "+organizationsError.message);
 const ids=(organizations??[]).map(x=>x.id);if(!ids.length)return{processed:0,skipped:0,results:[]};
 const{data:settings,error:settingsError}=await db.from("organization_settings").select("organization_id,analysis_interval_hours").eq("scheduled_analysis_enabled",true).in("organization_id",ids).limit(25);
 if(settingsError)throw new Error("Load scheduled workspace settings: "+settingsError.message);
 const results:Array<Record<string,unknown>>=[];let skipped=0;
 for(const item of settings??[]){
  const{data:latest,error:latestError}=await db.from("orchestration_cycles").select("created_at").eq("organization_id",item.organization_id).in("status",["completed","partial"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(latestError){results.push({organizationId:item.organization_id,error:latestError.message});continue;}
  const due=!latest||scheduledTime-Date.parse(latest.created_at)>=Number(item.analysis_interval_hours??24)*3600000;
  if(!due){skipped++;continue;}
  try{results.push(await runOrganizationCycle(db,item.organization_id,"scheduled"));}
  catch(error){const message=error instanceof Error?error.message:"Unknown scheduled intelligence failure";results.push({organizationId:item.organization_id,error:message});await db.from("activity_logs").insert({organization_id:item.organization_id,actor_type:"system",action:"scheduled_intelligence_failed",entity_type:"organization",entity_id:item.organization_id,details:{message}});}
 }
 return{processed:results.length,skipped,results};
}

export default {
 fetch(request:Request,env:WorkerEnv,ctx:ExecutionContext){return handler.fetch(request,env,ctx);},
 scheduled(event:ScheduledEvent,env:WorkerEnv,ctx:WorkerContext){
  ctx.waitUntil(runDueOrganizations(env,event.scheduledTime).then(result=>console.log("NODUS scheduled intelligence completed",result)).catch(error=>console.error("NODUS scheduled intelligence failed",error)));
 }
};
