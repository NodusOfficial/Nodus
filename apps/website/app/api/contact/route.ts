import {NextResponse} from "next/server";
import {Resend} from "resend";
export const runtime="nodejs";
const recent=new Map<string,{count:number;reset:number}>();
const clean=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
const escapeText=(value:string)=>value.replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]!));
export async function POST(request:Request){
 const origin=request.headers.get("origin");if(origin&&new URL(origin).host!==new URL(request.url).host)return NextResponse.json({error:"Origin not allowed."},{status:403});
 const ip=request.headers.get("cf-connecting-ip")??request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()??"unknown";
 const now=Date.now();const bucket=recent.get(ip);if(bucket&&bucket.reset>now&&bucket.count>=4)return NextResponse.json({error:"Too many enquiries. Try again later."},{status:429});
 let body:any;try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 if(clean(body.website,200))return NextResponse.json({ok:true});
 const name=clean(body.name,100),email=clean(body.email,254).toLowerCase(),company=clean(body.company,140),message=clean(body.message,3000);
 if(name.length<2||!/^\S+@\S+\.\S+$/.test(email)||company.length<2||message.length<20)return NextResponse.json({error:"Complete each field with valid information."},{status:400});
 const apiKey=process.env.RESEND_API_KEY,from=process.env.NODUS_FROM_EMAIL,to=process.env.NODUS_CONTACT_INBOX;
 if(!apiKey||!from||!to)return NextResponse.json({error:"The enquiry channel is not configured yet. Please try again later."},{status:503});
 recent.set(ip,{count:(bucket?.reset??0)>now?(bucket?.count??0)+1:1,reset:(bucket?.reset??0)>now?bucket!.reset:now+15*60*1000});
 const resend=new Resend(apiKey);
 const{data,error}=await resend.emails.send({from,to,replyTo:email,subject:"NODUS product enquiry — "+company,text:`Name: ${name}\nCompany: ${company}\nReply to: ${email}\n\n${message}`});
 if(error||!data?.id)return NextResponse.json({error:"The email provider could not deliver this enquiry. Please try again later."},{status:502});
 return NextResponse.json({ok:true,id:data.id});
}
