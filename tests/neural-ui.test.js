import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage presents the rebuilt product-led operating system",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"site.css"),"utf8");
 for(const id of ["thesis","system","agent","principles"])assert.ok(html.includes('id="'+id+'"'),"Missing operating section "+id);
 for(const token of ["hero-product","signal-field","discipline-grid","agent-demo","architecture-stack","principles-grid"])assert.ok(html.includes(token),"Missing product experience "+token);
 assert.match(html,/SAMPLE ENVIRONMENT/);
 assert.match(html,/DEMONSTRATION ONLY/);
 assert.match(html,/fictional sample records/i);
 assert.match(html,/human approval/i);
 assert.match(css,/\.hero-product/);
 assert.match(css,/\.discipline-card/);
 assert.match(css,/\.agent-demo/);
 assert.match(css,/\.architecture-stack/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@media\(max-width/);
});

test("homepage keeps commercial claims within the direct-engagement payment model",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Discuss an engagement|Discuss your operation|Commercial enquiries/i);
 assert.doesNotMatch(html,/automatic subscription checkout|instant paid activation|guaranteed revenue/i);
 assert.doesNotMatch(html,/\$299|\$399|\$499/);
 assert.match(html,/DEFINED SCOPE/);
 assert.match(html,/MONTHLY OPERATIONS/);
});
