import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
test("NODUS product preview is labelled synthetic and interactive",async()=>{const html=await readFile(resolve(root,"index.html"),"utf8");assert.match(html,/SYNTHETIC EXAMPLE DATA/);assert.match(html,/data-demo-tab/);assert.match(html,/data-demo-panel/);assert.match(html,/NO CUSTOMER DATA/i);});
test("shared site interactions support tabs and mobile navigation",async()=>{const js=await readFile(resolve(root,"site.js"),"utf8");assert.match(js,/data-menu/);assert.match(js,/data-demo-tab/);assert.match(js,/IntersectionObserver/);});
