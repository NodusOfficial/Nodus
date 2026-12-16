import { appendFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const candidateDir = resolve(process.env.NODUS_CANDIDATE_DIR || "candidate");
const safeLabel = (value, fallback) => {
  const clean = String(value || "").trim().slice(0, 120);
  return /^[A-Za-z0-9._:/-]+$/.test(clean) ? clean : fallback;
};
const proposalKey = safeLabel(process.env.NODUS_PROPOSAL_KEY, "unspecified");
const candidateRef = safeLabel(process.env.NODUS_CANDIDATE_REF, "unspecified");
const commands = [
  ["syntax_and_contract_checks", ["run", "check"]],
  ["unit_tests", ["test"]],
  ["worker_build", ["run", "build"]]
];
const results = [];
for (const [name, args] of commands) {
  const started = new Date().toISOString();
  const result = spawnSync("npm", args, {
    cwd: candidateDir,
    encoding: "utf8",
    timeout: 8 * 60 * 1000,
    maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, CI: "true" }
  });
  const output = [result.stdout || "", result.stderr || ""].join("\n").slice(-12000);
  results.push({
    name,
    command: "npm " + args.join(" "),
    started_at: started,
    exit_code: Number.isInteger(result.status) ? result.status : null,
    signal: result.signal || null,
    error: result.error ? String(result.error.message).slice(0, 500) : "",
    passed: result.status === 0 && !result.error,
    output_tail: output
  });
}
const passed = results.every(item => item.passed);
const report = {
  schema_version: "1.0.0",
  proposal_key: proposalKey,
  candidate_ref: candidateRef,
  evaluated_at: new Date().toISOString(),
  execution_environment: "ephemeral_github_hosted_runner",
  candidate_is_untrusted_code: true,
  credentials_available_to_candidate: false,
  checks: results,
  result: passed ? "passed" : "failed",
  promotion_policy: "A passing run is evidence for human review only; it does not approve, merge, or deploy the candidate."
};
writeFileSync("improvement-evaluation.json", JSON.stringify(report, null, 2) + "\n");
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    "## NODUS improvement candidate evaluation",
    "",
    "- Proposal: `" + proposalKey + "`",
    "- Candidate ref: `" + candidateRef + "`",
    "- Result: **" + report.result.toUpperCase() + "**",
    "- Checks: " + results.filter(item => item.passed).length + "/" + results.length + " passed",
    "",
    "A passing run is evidence for human review only. It does not approve, merge, or deploy the candidate."
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
for (const item of results) {
  process.stdout.write((item.passed ? "PASS " : "FAIL ") + item.name + "\n");
}
if (!passed) process.exitCode = 1;
