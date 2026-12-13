import { verifyFinding } from "../intelligence.js";

export const verificationAgent = {
  id: "evidence-verification",
  version: "1.0.0",
  domain: "independent-evidence-validation",
  async execute(findings, records) {
    const results = findings.map(finding => ({
      finding,
      verification: verifyFinding(finding, records)
    }));
    return {
      verified: results.filter(x => x.verification.verified),
      rejected: results.filter(x => !x.verification.verified)
    };
  }
};
