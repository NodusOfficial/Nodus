import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
const registry=JSON.parse(await readFile("claims.json","utf8"));
if(!Array.isArray(registry.claims)||!registry.claims.length)throw new Error("claims.json must contain claims.");
for(const item of registry.claims){
 if(!item.id||!item.claim||!item.source||!item.test_file||!item.test_name)throw new Error("Every public claim needs an id, wording, source and test.");
 await access(resolve(item.source));
 const tests=await readFile(resolve(item.test_file),"utf8");
 if(!tests.includes(item.test_name))throw new Error("Missing regression test for public claim: "+item.id);
}
console.log("Validated "+registry.claims.length+" evidence-backed public claims.");
