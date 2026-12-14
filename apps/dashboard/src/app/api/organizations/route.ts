import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
function entries(value:FormDataEntryValue|null,max:number,maxLength:number){return String(value??"").split(/[\r\n,]/).map(x=>x.trim()).filter(Boolean).slice(0,max).map(x=>x.slice(0,maxLength));}
export async function POST(request:Request){
 const supabase=await createClient();const{data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.redirect(new URL("/login",request.url));
 const form=await request.formData();const name=String(form.get("name")??"").trim();const industry=String(form.get("industry")??"service_business");
 if(name.length<2||name.length>100)return NextResponse.json({error:"Organization name must be 2–100 characters."},{status:400});
 const allowed=new Set(["recruitment","marketing_agency","web_agency","consulting","service_business"]);if(!allowed.has(industry))return NextResponse.json({error:"Choose a supported service-business type."},{status:400});
 const teamSize=String(form.get("team_size")??"solo");if(!["solo","2-10","11-50","50+"].includes(teamSize))return NextResponse.json({error:"Choose a valid team size."},{status:400});
 const services=entries(form.get("services"),30,120);const challenges=entries(form.get("current_challenges"),30,240);const clients=entries(form.get("initial_clients"),10,160);const projects=entries(form.get("initial_projects"),20,160);
 const base=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"workspace";const slug=base+"-"+crypto.randomUUID().slice(0,6);
 const{error}=await supabase.rpc("create_organization_with_context",{p_name:name,p_slug:slug,p_industry:industry,p_services:services,p_current_challenges:challenges,p_initial_clients:clients,p_initial_projects:projects,p_team_size:teamSize});
 if(error)return NextResponse.json({error:error.message},{status:400});
 return NextResponse.redirect(new URL("/",request.url));
}
