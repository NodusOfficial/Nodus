import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Mission Control renders persisted daily and weekly operational briefings",async()=>{
 const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
 const styles=await readFile(new URL("../workspace.css",import.meta.url),"utf8");
 assert.match(workspace,/operational_briefings/);
 for(const label of ["What changed","What improved","What worsened","Needs attention","Opportunities emerged","Outcomes occurred","Missed deadlines","Risks increased","Verified value","What should change"])assert.ok(workspace.includes(label),"missing "+label);
 assert.match(workspace,/briefingsHtml/);
 assert.match(styles,/\.briefing-grid/);
});
