import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const configPath=resolve(process.cwd(),"cloudflare.config.ts");
let source;
try{source=readFileSync(configPath,"utf8");}catch{throw new Error("cloudflare.config.ts is missing. Run vinext init --platform=cloudflare before configuring the dashboard Worker.");}
const importPattern=/import\s*\{([^}]+)\}\s*from\s*["']cf\/config["'];/;
if(!importPattern.test(source))throw new Error("Could not find the cf/config import in cloudflare.config.ts.");
source=source.replace(importPattern,(_match,names)=>{const imports=names.split(",").map(x=>x.trim()).filter(Boolean);for(const required of ["bindings","triggers"])if(!imports.includes(required))imports.push(required);return 'import { '+imports.join(", ")+' } from "cf/config";';});
const runtimeBindings=[
 ['NEXT_PUBLIC_SUPABASE_URL','bindings.text("https://hyglhbnkzzeizvovtrcd.supabase.co")'],
 ['NEXT_PUBLIC_SUPABASE_ANON_KEY','bindings.text("sb_publishable_KjmhDAZUdx8fBC80kCOo9g_0Iikatth")'],
 ['SUPABASE_SERVICE_ROLE_KEY','bindings.secret()'],
 ['NODUS_ACCESS_CODE','bindings.secret()'],
 ['NODUS_ACCESS_CODE_VERSION','bindings.text(process.env.NODUS_ACCESS_CODE_VERSION ?? "manual-v1")'],
 ['NEXT_PUBLIC_DASHBOARD_URL','bindings.text(process.env.NEXT_PUBLIC_DASHBOARD_URL ?? "")'],
 ['POSTHOG_PUBLIC_KEY','bindings.text(process.env.POSTHOG_PUBLIC_KEY ?? "")'],
 ['POSTHOG_HOST','bindings.text(process.env.POSTHOG_HOST ?? "https://us.i.posthog.com")'],
 ['SENTRY_PUBLIC_DSN','bindings.text(process.env.SENTRY_PUBLIC_DSN ?? "")'],
 ['SENTRY_DSN','bindings.secret()'],
 ['RESEND_API_KEY','bindings.secret()'],
 ['NODUS_CONTACT_INBOX','bindings.text(process.env.NODUS_CONTACT_INBOX ?? "")'],
 ['NODUS_FROM_EMAIL','bindings.text(process.env.NODUS_FROM_EMAIL ?? "")'],
 ['NODUS_ADMIN_EMAIL','bindings.secret()'],
 ['PAYPAL_ME_URL','bindings.text(process.env.PAYPAL_ME_URL ?? "")'],
 ['OPENAI_API_KEY','bindings.secret()'],
 ['NODUS_ENABLE_MODEL_PLANNING','bindings.text(process.env.NODUS_ENABLE_MODEL_PLANNING ?? "false")']
];
const envPattern=/(env\s*:\s*\{)/;
if(envPattern.test(source)){
 for(const[name,value]of runtimeBindings){const keyPattern=new RegExp("\\b"+name+"\\s*:");if(!keyPattern.test(source))source=source.replace(envPattern,'$1\n    '+name+': '+value+',');}
}else{
 const workerPattern=/(worker\s*:\s*defineWorker\(\s*\{)/;
 if(!workerPattern.test(source))throw new Error("Could not find worker: defineWorker({...}) in cloudflare.config.ts.");
 source=source.replace(workerPattern,'$1\n    env: {\n      '+runtimeBindings.map(([name,value])=>name+': '+value+',').join("\n      ")+'\n    },');
}
if(!source.includes("triggers.scheduled")){
 const workerPattern=/(worker\s*:\s*defineWorker\(\s*\{)/;
 if(!workerPattern.test(source))throw new Error("Could not find worker: defineWorker({...}) in cloudflare.config.ts.");
 source=source.replace(workerPattern,'$1\n    triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],');
}
writeFileSync(configPath,source);
console.log("Configured Supabase, Resend, Sentry, PostHog and 15-minute Cloudflare intelligence bindings.");
