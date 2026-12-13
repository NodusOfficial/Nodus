import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {runOrganizationCycle} from "@nodus/orchestration-engine";

export const maxDuration=60;

export async function POST(request:Request){
  const session=await createClient();
  const {data:{user}}=await session.auth.getUser();
  if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
  const {data:membership,error}=await session.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
  if(error||!membership)return NextResponse.json({error:"No organization membership found."},{status:403});
  const {data:organization}=await session.from("organizations").select("access_status").eq("id",membership.organization_id).maybeSingle();
  if(organization?.access_status!=="active")return NextResponse.json({error:"Workspace intelligence access is not active."},{status:402});
  let objective="";
  try{const form=await request.formData();objective=String(form.get("objective")??"").trim();}catch{}
  if(objective.length>1200)return NextResponse.json({error:"Objective must be 1,200 characters or fewer."},{status:400});
  if(!objective)return NextResponse.json({error:"Describe the business outcome Central Intelligence should work towards."},{status:400});
  try{
    const result=await runOrganizationCycle(createAdminClient(),membership.organization_id,"manual",objective,"free");
    const destination=new URL("/",request.url);
    destination.searchParams.set("objective",result.status==="running"?"queued":"processed");
    destination.searchParams.set("cycle",result.cycleId);
    return NextResponse.redirect(destination,{status:303});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Central Intelligence could not complete this objective."},{status:500});}
}
