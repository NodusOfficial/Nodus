import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes:true })) {
    const path = resolve(dir,entry.name);
    if (entry.isDirectory()) out.push(...await files(path));
    else if (/\.(?:js|mjs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

const paths = [
  resolve("_worker.js"),
  ...(await files("engine")),
  ...(await files("functions")),
  ...(await files("scripts")),
  ...(await files("workers"))
];
let failed = false;
for (const path of paths) {
  const result = spawnSync(process.execPath,["--check",path],{encoding:"utf8"});
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(result.stderr || result.stdout || ("Syntax check failed: "+path+"\n"));
  }
}
const runtimePaths = [
  "_worker.js","engine/model-uno.js","engine/briefing-analysis.js",
  "engine/specialist-agents.js","workers/sales-agent.js",
  "functions/api/agent.js","functions/api/agent/plan.js",
  "functions/api/agent/sales.js","functions/api/agent/analyse-data.js"
];
const forbiddenInference = /env\.AI|AI\.run|@cf\/meta\/|api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.groq\.com|inference\.huggingface\.co/i;
for (const path of runtimePaths) {
  let source = await readFile(path,"utf8");
  if (path === "_worker.js") source = source.split("\n").slice(1).join("\n");
  if (forbiddenInference.test(source)) {
    failed = true;
    process.stderr.write("External model dependency found in runtime source: "+path+"\n");
  }
}
for (const path of ["wrangler.toml","wrangler.sales-agent.toml"]) {
  const config = await readFile(path,"utf8");
  if (/^\s*\[\[?ai\]\]|^\s*binding\s*=\s*["']AI["']/mi.test(config)) {
    failed = true;
    process.stderr.write("Workers AI binding must not be required by the native runtime: "+path+"\n");
  }
}
if (failed) process.exit(1);
process.stdout.write("Syntax checked "+paths.length+" JavaScript modules.\n");
