import { readFile } from "node:fs/promises";

const worker = await readFile("_worker.js", "utf8");
const firstLine = worker.slice(0, worker.indexOf("\n"));

if (!firstLine.startsWith("const STATIC_ASSETS = ") || !firstLine.endsWith(";")) {
  throw new Error("Worker static asset manifest is missing or malformed");
}

const assets = JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length, -1));
const homepage = assets["index.html"];
const workbench = assets["micro-work.html"];

if (typeof homepage !== "string" || !/Sovreth/i.test(homepage)) {
  throw new Error("Sovreth marketing homepage is missing from the Worker manifest");
}
if (!homepage.includes('href="/work"') || homepage.includes("data-micro-form")) {
  throw new Error("Marketing homepage must link to a separate public workbench");
}
if (typeof workbench !== "string" || !workbench.includes("data-micro-form")) {
  throw new Error("Public workbench is missing from the Worker manifest");
}
if (!workbench.includes('name="task"') || !workbench.includes('name="input"')) {
  throw new Error("Public workbench is missing its task controls");
}

for (const path of [
  "sovreth.css", "sovreth.js",
  "micro-work.js", "micro-work.css", "experience.css",
  "workspace.html", "workspace.js", "workspace.css",
  "access.html", "access.js", "access.css", "supabase-config.js"
]) {
  if (typeof assets[path] !== "string" || assets[path].length === 0) {
    throw new Error(`Required product asset is missing from Worker manifest: ${path}`);
  }
}
if (/Send secure sign-in link|password recovery|id="access-form"/i.test(homepage)) {
  throw new Error("Marketing homepage must not expose a private sign-in screen");
}
if (/Send secure sign-in link|password recovery|id="access-form"/i.test(workbench)) {
  throw new Error("Public workbench must not expose a private sign-in screen");
}

console.log("Verified Sovreth homepage, separate public workbench and authenticated workspace assets in the Worker manifest.");
