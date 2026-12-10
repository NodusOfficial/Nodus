import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage uses the backup identity and product-led operating structure",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"experience.css"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 const mark=await readFile(resolve(root,"nodus-mark.svg"),"utf8");
 const lockup=await readFile(resolve(root,"nodus-lockup.svg"),"utf8");
 for(const id of ["difference","system","capabilities","operation","agent","studio","markets","control","access"])assert.ok(html.includes('id="'+id+'"'),"Missing operating section "+id);
 for(const token of ["hero-art","command-window","ticker","system-explorer","capability-grid","verification-stack","studio-frame","market-grid","control-grid"])assert.ok(html.includes(token),"Missing product experience "+token);
 assert.match(html,/Business,\s*<em>in<\/em>/);
 assert.match(html,/AN AUTONOMOUS OPERATING LAYER/);
 assert.match(html,/ILLUSTRATIVE DATA/);
 assert.match(html,/not a live agent run/i);
 assert.match(html,/NODUS\/customer|\/customer\.html/);
 assert.match(css,/\.hero-art/);
 assert.match(css,/\.system-explorer/);
 assert.match(css,/\.studio-frame/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(js,/reads the resulting state/i);
 assert.match(js,/Sample complete/);
 assert.match(mark,/viewBox="0 0 160 160"/);
 assert.ok(mark.includes("data:image/webp;base64,"));
 // The embedded image is the supplied emblem, not a vector redraw.
 assert.match(mark,/Original supplied artwork cropped to a transparent square canvas without distortion/);
 assert.match(lockup,/NODUS/);
});

test("NODUS preview interactions are explicit and do not claim external execution",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 assert.match(html,/CONCEPT PREVIEW/);
 assert.match(html,/NO EXTERNAL ACTIONS ARE PERFORMED/);
 assert.match(html,/Client access/);
 assert.match(js,/no external action was performed/i);
 assert.match(js,/aria-selected/);
});

test("homepage keeps the direct-engagement commercial model",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Discuss an engagement/);
 assert.doesNotMatch(html,/\$299|\$399|\$499|PayPal|automatic subscription checkout/i);
});
