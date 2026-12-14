import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const configPath=resolve(process.cwd(),"cloudflare.config.ts");
let source;
try{source=readFileSync(configPath,"utf8");}catch{throw new Error("cloudflare.config.ts is missing. Run vinext init --platform=cloudflare before configuring the dashboard Worker.");}
const importPattern=/import\s*\{([^}]+)\}\s*from\s*["']cf\/config["'];/;
if(!importPattern.test(source))throw new Error("Could not find the cf/config import in cloudflare.config.ts.");
source=source.replace(importPattern,(_match,names)=>{const imports=names.split(",").map(x=>x.trim()).filter(Boolean);for(const required of ["bindings","triggers"])if(!imports.includes(required))imports.push(required);return 'import { '+imports.join(", ")+' } from "cf/config";';});
const envPattern=/(env\s*:\s*\{)/;
const bindings=`
    NEXT_PUBLIC_SUPABASE_URL: bindings.text("https://hyglhbnkzzeizvovtrcd.supabase.co"),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: bindings.text("sb_publishable_KjmhDAZUdx8fBC80kCOo9g_0Iikatth"),
    SUPABASE_SERVICE_ROLE_KEY: bindings.secret(),`;
if(!source.includes("NEXT_PUBLIC_SUPABASE_URL")){
 if(envPattern.test(source))source=source.replace(envPattern,'$1'+bindings);
 else{
  const workerPattern=/(worker\s*:\s*defineWorker\(\s*\{)/;
  if(!workerPattern.test(source))throw new Error("Could not find worker: defineWorker({...}) in cloudflare.config.ts.");
  source=source.replace(workerPattern,'$1\n    env: {'+bindings+'\n    },');
 }
}
if(!source.includes("triggers.scheduled")){
 const workerPattern=/(worker\s*:\s*defineWorker\(\s*\{)/;
 if(!workerPattern.test(source))throw new Error("Could not find worker: defineWorker({...}) in cloudflare.config.ts.");
 source=source.replace(workerPattern,'$1\n    triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],');
}
writeFileSync(configPath,source);
console.log("Configured Supabase bindings and the 15-minute Cloudflare Cron Trigger for NODUS.");
