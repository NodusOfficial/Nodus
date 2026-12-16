import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage starts with visitor-first, evidence-gated reality construction",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Tell NODUS what/);
 assert.match(html,/TELL NODUS WHAT YOU ARE BUILDING/);
 assert.match(html,/id="nodus-business-description"/);
 assert.match(html,/id="nodus-reality-build"/);
 assert.doesNotMatch(html,/SYNTHETIC BUSINESS ENVIRONMENT/);
 assert.match(html,/data-signal=/);
 assert.match(html,/No account required/);
 assert.match(html,/Human authority remains explicit/);
 assert.match(html,/Customer-facing message generation and outbound communication are disabled/);
});

test("homepage interactions support product tabs, signals and responsive navigation",async()=>{
 const home=await readFile(resolve(root,"nodus-home.js"),"utf8");
 const motion=await readFile(resolve(root,"nodus-motion.js"),"utf8");
 const site=await readFile(resolve(root,"site.js"),"utf8");
 assert.match(home,/nodus-reality-build/);
 assert.match(home,/data-signal/);
 assert.match(home,/mobile-toggle/);
 assert.match(motion,/prefers-reduced-motion/);
 assert.match(site,/data-menu/);
});
