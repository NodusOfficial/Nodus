import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const path=resolve(process.cwd(),"cloudflare.config.ts");
let source;try{source=readFileSync(path,"utf8");}catch{throw new Error("cloudflare.config.ts is missing. Run vinext init --platform=cloudflare first.");}
const importPattern=/import\s*\{([^}]+)\}\s*from\s*["']cf\/config["'];/;
if(!importPattern.test(source))throw new Error("Could not find cf/config import.");
source=source.replace(importPattern,(_match,names)=>{const imports=names.split(",").map(x=>x.trim()).filter(Boolean);if(!imports.includes("bindings"))imports.push("bindings");return 'import { '+imports.join(", ")+' } from "cf/config";';});
const entries=[
 ['NEXT_PUBLIC_DASHBOARD_URL','bindings.text(process.env.NEXT_PUBLIC_DASHBOARD_URL ?? "")'],
 ['POSTHOG_PUBLIC_KEY','bindings.text(process.env.POSTHOG_PUBLIC_KEY ?? "")'],
 ['POSTHOG_HOST','bindings.text(process.env.POSTHOG_HOST ?? "https://us.i.posthog.com")'],
 ['SENTRY_PUBLIC_DSN','bindings.text(process.env.SENTRY_PUBLIC_DSN ?? "")'],
 ['SENTRY_DSN','bindings.secret()'],
 ['RESEND_API_KEY','bindings.secret()'],
 ['NODUS_CONTACT_INBOX','bindings.text(process.env.NODUS_CONTACT_INBOX ?? "")'],
 ['NODUS_FROM_EMAIL','bindings.text(process.env.NODUS_FROM_EMAIL ?? "")']
];
const envPattern=/(env\s*:\s*\{)/;
if(envPattern.test(source)){for(const[name,value]of entries){if(!new RegExp("\\b"+name+"\\s*:").test(source))source=source.replace(envPattern,'$1\n    '+name+': '+value+',');}}
else{const workerPattern=/(worker\s*:\s*defineWorker\(\s*\{)/;if(!workerPattern.test(source))throw new Error("Could not find worker: defineWorker({...}).");source=source.replace(workerPattern,'$1\n    env: {\n      '+entries.map(([name,value])=>name+': '+value+',').join("\n      ")+'\n    },');}
writeFileSync(path,source);console.log("Configured runtime contact, Sentry, PostHog and dashboard URL bindings.");
