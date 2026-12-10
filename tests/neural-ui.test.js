import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage presents the current commercial operating system",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"site.css"),"utf8");
 for(const id of ["thesis","system","agent","principles"])assert.ok(html.includes('id="'+id+'"'),"Missing operating section "+id);
 for(const token of ["opening-art","signal-field","cycle-steps","agent-lab","architecture-flow","principle-list"])assert.ok(html.includes(token),"Missing product experience "+token);
 assert.match(html,/SAMPLE ENVIRONMENT/);
 assert.match(html,/DEMONSTRATION ONLY/);
 assert.match(html,/fictional sample records/i);
 assert.match(html,/human approval/i);
 assert.match(css,/\.cycle-step/);
 assert.match(css,/\.signal-svg/);
 assert.match(css,/prefers-reduced-motion/);
});

test("homepage keeps commercial claims within the documented payment model",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Discuss an engagement|Discuss your operation|Commercial enquiries/i);
 assert.doesNotMatch(html,/automatic subscription checkout|instant paid activation|guaranteed revenue/i);
 assert.doesNotMatch(html,/\$299|\$399|\$499/);
 assert.match(html,/DEFINED SCOPE/);
 assert.match(html,/MONTHLY OPERATIONS/);
});
