import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
import {SettingsForm} from "./settings-form";
export const dynamic="force-dynamic";
export default async function SettingsPage(){
 const db=await createClient();const{data:{user}}=await db.auth.getUser();if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:member}=await db.from("organization_members").select("organization_id,role,organizations(id,name,industry,plan,access_status)").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return <main className="shell"><WorkspaceNav active="settings"/>Create a workspace first.</main>;
 const{data:settings}=await db.from("organization_settings").select("services,current_challenges,analysis_interval_hours,scheduled_analysis_enabled,neglected_client_days,stalled_project_days").eq("organization_id",member.organization_id).maybeSingle();
 const org=(member as any).organizations;const canEdit=["owner","admin"].includes(member.role);
 return <main className="shell"><WorkspaceNav active="settings"/><div className="eyebrow" style={{marginTop:24}}>WORKSPACE CONFIGURATION</div><h1 style={{fontSize:38,margin:"8px 0"}}>Business settings.</h1><p className="muted" style={{maxWidth:720,lineHeight:1.7}}>Keep the operating context current. These settings shape what NODUS observes, how often it evaluates the business and which signals it treats as important.</p><section className="panel" style={{padding:22,marginTop:20}}><div className="eyebrow">WORKSPACE ACCESS</div><p className="muted" style={{fontSize:12}}>Plan: {org.plan} · Access: {org.access_status} · Role: {member.role}</p><SettingsForm organization={{name:org.name,industry:org.industry??"service_business"}} settings={{services:settings?.services??[],currentChallenges:settings?.current_challenges??[],analysisIntervalHours:settings?.analysis_interval_hours??1,scheduledAnalysisEnabled:settings?.scheduled_analysis_enabled??false,neglectedClientDays:settings?.neglected_client_days??14,stalledProjectDays:settings?.stalled_project_days??10}} canEdit={canEdit} accessActive={(org.plan==="manual"&&org.access_status==="active")||(org.plan==="free"&&org.access_status==="free")} freePlan={org.plan==="free"}/></section></main>;
}
