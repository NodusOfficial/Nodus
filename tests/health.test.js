import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("health endpoint never represents preview execution as autonomous or production-ready", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.capabilities.customerAuth, false);
  assert.equal(body.capabilities.customerWorkspace, false);
  assert.equal(body.capabilities.livePaymentVerified, false);
  assert.equal(body.capabilities.productionDeploymentVerified, false);
  assert.equal(body.capabilities.autonomousExecution, false);
  assert.equal(body.capabilities.externalActions, false);
  assert.equal(body.capabilities.supervisedInternalExecution, false);
  assert.equal(body.status, "not-configured");
});
