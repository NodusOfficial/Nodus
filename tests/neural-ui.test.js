import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
test("NODUS homepage presents a structured operating-system experience",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"site.css"),"utf8");
 for(const id of ["system","agent","console-content","prompt-answer","method","trust","company","plans"])assert.ok(html.includes('id="'+id+'"'),"Missing operating section "+id);
 for(const view of ["overview","pipeline","actions","memory"])assert.ok(html.includes('data-view="'+view+'"'),"Missing agent console view "+view);
 for(const prompt of ["risk","stale","next"])assert.ok(html.includes('data-prompt="'+prompt+'"'),"Missing agent decision prompt "+prompt);
 assert.match(html,/ILLUSTRATIVE WORKSPACE/);
 assert.match(html,/DEMONSTRATION DATA/);
 assert.match(html,/no live CRM data is connected/i);
 assert.match(html,/human approval/i);
 assert.match(css,/\.agent-console/);
 assert.match(css,/\.system-map-grid/);
 assert.match(css,/prefers-reduced-motion/);
});
test("homepage commercial copy does not promise automatic subscription checkout",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/no checkout on this website/i);
 assert.match(html,/payment instructions directly/i);
 assert.match(html,/monthly scope/i);
});
