import { readFile } from "node:fs/promises";

const worker = await readFile("_worker.js", "utf8");
const firstLine = worker.slice(0, worker.indexOf("\n"));

if (!firstLine.startsWith("const STATIC_ASSETS = ") || !firstLine.endsWith(";")) {
  throw new Error("Worker static asset manifest is missing or malformed");
}

const assets = JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length, -1));
const html = assets["index.html"];

if (typeof html !== "string") throw new Error("Worker homepage is missing");

function verifyWorkbench(workbench) {
  if (typeof workbench !== "string" || !workbench.includes("data-micro-form")) {
    throw new Error("Public workbench is missing from the Worker manifest");
  }
  if (!workbench.includes('name="task"') || !workbench.includes('name="input"')) {
    throw new Error("Public workbench is missing its task controls");
  }
  for (const path of ["micro-work.js", "micro-work.css", "experience.css"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Public workbench asset is missing from Worker manifest: ${path}`);
    }
  }
  if (/secure sign-in|client access|NO ACCOUNT · NO CLIENT GATE/i.test(workbench)) {
    throw new Error("Public workbench contains a private access or login message");
  }
}

if (html.includes('data-micro-form')) {
  verifyWorkbench(html);
  for (const path of ["product.html", "trust.html"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Public workbench supporting page is missing from Worker manifest: ${path}`);
    }
  }
  console.log("Verified the legacy public workbench homepage and its assets in the Worker manifest.");
} else if (html.includes('id="root"')) {
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((match) => match[1]);
  const styles = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]);
  if (scripts.length === 0 || styles.length === 0) throw new Error("React homepage is missing its built JS or CSS bundle");
  for (const path of [...scripts, ...styles]) {
    const key = path.replace(/^\//, "");
    if (typeof assets[key] !== "string" || assets[key].length === 0) throw new Error(`React bundle is missing from Worker manifest: ${key}`);
  }
  console.log(`Verified legacy React homepage and ${scripts.length} JS / ${styles.length} CSS bundle(s) in Worker manifest.`);
} else {
  if (!html.includes("NODUS") || !html.includes('href="/work"')) {
    throw new Error("Marketing homepage must identify NODUS and link to /work");
  }
  const workbench = assets["micro-work.html"];
  verifyWorkbench(workbench);
  const routeMatch = worker.match(/const routeAssets = (\{[^;]+\});/);
  if (!routeMatch || !/"\/work"\s*:\s*"micro-work\.html"/.test(routeMatch[1])) {
    throw new Error("The /work route must resolve to micro-work.html");
  }
  if (html === workbench) throw new Error("Marketing homepage and public workbench must be distinct surfaces");
  console.log("Verified the marketing homepage at / and the working public workbench at /work.");
}
