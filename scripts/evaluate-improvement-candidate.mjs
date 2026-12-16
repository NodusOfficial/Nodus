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
const image = "node:22-bookworm-slim";
const uid = typeof process.getuid === "function" ? process.getuid() : 1001;
const gid = typeof process.getgid === "function" ? process.getgid() : 1001;

const pull = spawnSync("docker", ["pull", image], {
  encoding: "utf8",
  timeout: 3 * 60 * 1000,
  maxBuffer: 4 * 1024 * 1024
});
if (pull.status !== 0) {
  throw new Error("Could not prepare the isolated Node.js runner: " + String(pull.stderr || pull.error?.message || "docker pull failed").slice(-1000));
}

const commands = [
  ["syntax_and_contract_checks", ["npm", "run", "check"]],
  ["unit_tests", ["npm", "test"]],
  ["worker_build", ["npm", "run", "build"]]
];
const results = [];
for (const [name, command] of commands) {
  const started = new Date().toISOString();
  const args = [
    "run", "--rm",
    "--network", "none",
    "--read-only",
    "--tmpfs", "/tmp:rw,noexec,nosuid,size=256m",
    "--memory", "3g",
    "--cpus", "2",
    "--pids-limit", "128",
    "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    "--user", uid + ":" + gid,
    "--env", "HOME=/tmp",
    "--env", "npm_config_cache=/tmp/npm-cache",
    "--mount", "type=bind,src=" + candidateDir + ",dst=/work",
    "--workdir", "/work",
    image,
    ...command
  ];
  const result = spawnSync("docker", args, {
    encoding: "utf8",
    timeout: 8 * 60 * 1000,
    maxBuffer: 8 * 1024 * 1024
  });
  const output = [result.stdout || "", result.stderr || ""].join("\n").slice(-12000);
  results.push({
    name,
    command: command.join(" "),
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
  execution_environment: "ephemeral_container_no_network_read_only_root",
  candidate_is_untrusted_code: true,
  candidate_network_access: false,
  candidate_credentials_available: false,
  resource_limits: { memory: "3g", cpus: 2, pids: 128, root_filesystem: "read_only" },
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
    "- Sandbox: no network, no credentials, read-only root filesystem, bounded CPU/memory/processes",
    "",
    "A passing run is evidence for human review only. It does not approve, merge, or deploy the candidate."
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
for (const item of results) {
  process.stdout.write((item.passed ? "PASS " : "FAIL ") + item.name + "\n");
}
if (!passed) process.exitCode = 1;
