import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
import {BusinessIntelligence} from "./business-intelligence";
export const dynamic="force-dynamic";
export default async function BusinessPage(){
 const supabase=await createClient();const{data:{user}}=await supabase.auth.getUser();if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:member}=await supabase.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();if(!member)return <main className="shell"><WorkspaceNav active="business"/>Create a workspace first.</main>;
 const org=member.organization_id;
 const[clients,projects,tasks,opportunities,events,communications,probabilities,recommendations]=await Promise.all([
  supabase.from("clients").select("id,name,company,status,last_interaction_at,notes,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(1000),
  supabase.from("projects").select("id,name,client_id,status,due_at,last_progress_at,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(5000),
  supabase.from("tasks").select("id,title,client_id,project_id,status,priority,due_at,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(5000),
  supabase.from("opportunities").select("id,title,client_id,project_id,stage,estimated_value,currency,next_follow_up_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(5000),
  supabase.from("events").select("id,entity_type,entity_id,event_type,created_at").eq("organization_id",org).order("created_at",{ascending:false}).limit(1000),
  supabase.from("communications").select("id,client_id,project_id,opportunity_id,channel,direction,subject,occurred_at").eq("organization_id",org).order("occurred_at",{ascending:false}).limit(5000),
  supabase.from("entity_probability_estimates").select("entity_type,entity_id,metric,prior_probability,updated_probability,evidence").eq("organization_id",org).order("created_at",{ascending:false}).limit(5000),
  supabase.from("recommendations").select("id,title,rationale,suggested_action,priority,priority_score,confidence,source_finding_type,verification_result,recommendation_evidence(source_table,source_id,source_field,observed_value,explanation)").eq("organization_id",org).eq("status","published").order("priority_score",{ascending:false}).limit(200)
 ]);
 const errors=[clients.error,projects.error,tasks.error,opportunities.error,events.error,communications.error,probabilities.error,recommendations.error].filter(Boolean);
 return <main className="shell"><WorkspaceNav active="business"/>{errors.length>0&&<p className="error-text">Some business context could not be loaded. Refresh the workspace or contact support.</p>}<BusinessIntelligence clients={(clients.data??[]) as any} projects={(projects.data??[]) as any} tasks={(tasks.data??[]) as any} opportunities={(opportunities.data??[]) as any} events={(events.data??[]) as any} communications={(communications.data??[]) as any} probabilities={(probabilities.data??[]) as any} recommendations={(recommendations.data??[]) as any} canAdd={true}/></main>;
}
