import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const configPath=resolve(process.cwd(),"cloudflare.config.ts");
let source;
try{source=readFileSync(configPath,"utf8");}catch{throw new Error("cloudflare.config.ts is missing. Run vinext init --platform=cloudflare before configuring scheduled intelligence.");}
if(source.includes("triggers.scheduled")){console.log("Cloudflare scheduled intelligence trigger is already configured.");process.exit(0);}
const importPattern=/import\\s*\\{([^}]+)\\}\\s*from\\s*["']cf\\/config["'];/;
if(!importPattern.test(source))throw new Error("Could not find the cf/config import in cloudflare.config.ts.");
source=source.replace(importPattern,(_match,names)=>{const imports=names.split(",").map(x=>x.trim()).filter(Boolean);if(!imports.includes("triggers"))imports.push("triggers");return "import { "+imports.join(", ")+" } from \"cf/config\";";});
const workerPattern=/(worker\\s*:\\s*defineWorker\\(\\s*\\{)/;
if(!workerPattern.test(source))throw new Error("Could not find worker: defineWorker({...}) in cloudflare.config.ts.");
source=source.replace(workerPattern,'$1\\n    triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],');
writeFileSync(configPath,source);
console.log("Configured a 15-minute Cloudflare Cron Trigger for Vishn AI.");
