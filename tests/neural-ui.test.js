import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage explains the current product without overstating autonomy",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["REVENUE OPERATIONS INTELLIGENCE","Revenue moves","Signals &amp; evidence","Priorities &amp; risks","Work &amp; deliverables","Pipeline diagnostics","Opportunity strategy","Sales enablement","Revenue review","CURRENT RELEASE","NOT YET ENABLED","Continuous external-web research and source ingestion","/pipeline-check.html","Use NODUS — free workspace","available without payment","recurring briefings and generated business assets"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["guaranteed revenue","fully autonomous sales manager","continuous internet learning is live","verified customer outcomes"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not claim "+phrase);
 for(const phrase of ["synthetic customer","sample pipeline","fake customer","illustrative data"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not contain "+phrase);
 assert.match(html,/href="\/nodus-redesign\.css"/);
 assert.match(html,/src="\/nodus-redesign\.js"/);
 assert.match(html,/assets\/nodus-logo\.png/);
});

test("product exploration tabs are accessible and motion respects reduced-motion",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"nodus-redesign.js"),"utf8");
 const css=await readFile(resolve(root,"nodus-redesign.css"),"utf8");
 assert.match(html,/role="tablist"/);
 assert.match(html,/aria-selected="true"/);
 assert.match(html,/role="tabpanel"/);
 assert.match(js,/ArrowDown/);
 assert.match(js,/IntersectionObserver/);
 assert.match(js,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/\.platform-tab\.is-active/);
});


test("Supabase email authentication has an explicit PKCE callback and visible failure state",async()=>{
 const access=await readFile(resolve(root,"access.js"),"utf8");
 const callback=await readFile(resolve(root,"auth-callback.js"),"utf8");
 const html=await readFile(resolve(root,"auth-callback.html"),"utf8");
 const redirects=await readFile(resolve(root,"_redirects"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.match(access,/emailRedirectTo:new URL\("\/auth\/callback",location\.origin\)/);
 assert.match(callback,/exchangeCodeForSession\(code/);
 assert.match(callback,/verifyOtp\(/);
 assert.match(callback,/We could not establish your session/);
 assert.match(callback,/location\.replace\("\/daily-briefings"\)/);
 assert.match(html,/id="callback-status"/);
 assert.match(redirects,/\/auth\/callback \/auth-callback\.html 200/);
 assert.match(build,/"auth-callback\.js"/);
 assert.match(build,/"\/auth\/callback":"auth-callback\.html"/);
});

test("NODUS core workspace is free and recurring deliverables are the paid service",async()=>{
 const pricing=await readFile(resolve(root,"pricing.html"),"utf8");
 const signup=await readFile(resolve(root,"signup.html"),"utf8");
 const access=await readFile(resolve(root,"access.html"),"utf8");
 for(const html of [pricing,signup,access])assert.match(html,/without payment|free workspace|core product use/i);
 assert.match(pricing,/recurring business briefings/i);
 assert.match(pricing,/generated operational assets/i);
 assert.match(pricing,/failed runs are disclosed/i);
 assert.match(signup,/Create a free workspace/);
});
