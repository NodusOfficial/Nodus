import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("shared premium motion system is embedded into every public page",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"nodus-motion.css"','"nodus-motion.js"'])assert.ok(build.includes(asset),"missing "+asset);
 assert.match(build,/nodus-motion\.css/);
 assert.match(build,/nodus-motion\.js/);
 assert.match(build,/publicPages/);
});

test("motion system uses accessible, performant reveal and navigation primitives",async()=>{
 const css=await read("nodus-motion.css");
 const js=await read("nodus-motion.js");
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@view-transition/);
 assert.match(css,/--motion-ease:cubic-bezier/);
 assert.match(js,/IntersectionObserver/);
 assert.match(js,/requestAnimationFrame/);
 assert.match(js,/prefers-reduced-motion/);
 assert.match(js,/scrollIntoView/);
 assert.doesNotMatch(js,/setInterval|setTimeout/);
});

test("shared visual system is restrained and mobile-aware",async()=>{
 const css=await read("nodus-motion.css");
 assert.match(css,/color-scheme:light/);
 assert.match(css,/max-width:760px/);
 assert.match(css,/box-shadow:0 12px 32px/);
 assert.match(css,/--gold:#536df5/);
 assert.doesNotMatch(css,/infinite/);
});
