import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

for (const path of ["uno-public.js", "micro-work.js", "app.js", "sovreth.js", "experience.js", "nodus-site.js", "nodus-redesign.js", "nodus-home.js", "customer-workspace-ui.js", "nodus-desk.js"]) {
  new Script(await readFile(path, "utf8"), { filename: path });
  console.log("Checked " + path);
}
for (const path of ["platform.html", "agent.html", "founder.html", "sales.html", "customer.html", "customer-sales.html", "customers.html", "billing.html", "billing-return.html"]) {
  const html = await readFile(path, "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    if (/\bsrc\s*=/.test(scripts[i][1]) || /application\/ld\+json/i.test(scripts[i][1])) continue;
    new Script(scripts[i][2], { filename: path + "#inline-script-" + (i + 1) });
  }
  console.log("Checked " + path + " (" + scripts.length + " script tag(s))");
}
