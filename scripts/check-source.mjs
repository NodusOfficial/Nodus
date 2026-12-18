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
if (failed) process.exit(1);
process.stdout.write("Syntax checked "+paths.length+" JavaScript modules.\n");
