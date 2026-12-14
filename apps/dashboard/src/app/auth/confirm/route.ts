import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import type {EmailOtpType} from "@supabase/supabase-js";
const allowedTypes=new Set<EmailOtpType>(["signup","invite","magiclink","recovery","email_change","email"]);
export async function GET(request:Request){
 const url=new URL(request.url);const db=await createClient();
 const tokenHash=url.searchParams.get("token_hash");const type=url.searchParams.get("type") as EmailOtpType|null;const code=url.searchParams.get("code");
 if(tokenHash&&type&&allowedTypes.has(type)){
  const{error}=await db.auth.verifyOtp({token_hash:tokenHash,type});
  if(!error)return NextResponse.redirect(new URL("/",request.url));
 }
 if(code){const{error}=await db.auth.exchangeCodeForSession(code);if(!error)return NextResponse.redirect(new URL("/",request.url));}
 return NextResponse.redirect(new URL("/login?error=confirmation_failed",request.url));
}
