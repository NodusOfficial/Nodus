import { cp, mkdir, rm } from "node:fs/promises";
import { dirname } from "node:path";

const assets = [
  "index.html","nodus-home.css","nodus-home.js","operating-cycle.html","operating-cycle.js","sales-engine.js","platform.html","agent.html","architecture.html","assessment.html","trust.html",
  "privacy.html","terms.html","system.html","pipeline-check.html","pipeline-check.js","site.css","site.js",
  "insights/pipeline-hygiene.html","contact.html","pilot.html","founder.html","sales.html","customers.html",
  "billing.html","billing-return.html","billing-cancel.html","desktop-download.html",
  "assets/nodus-mark.svg","nodus-mark.svg","nodus-lockup.svg","customer.html","customer-sales.html",
  "customer-sales-import.js","customer-sales-template.csv","customer-workspace.css"
];

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
for (const asset of assets) {
  await mkdir(dirname(`dist/${asset}`), { recursive: true });
  await cp(asset, `dist/${asset}`);
}
console.log(`Prepared ${assets.length} NODUS frontend assets`);
