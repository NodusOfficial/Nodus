import test from "node:test";
import assert from "node:assert/strict";
import { buildSelfModel } from "../engine/self-model.js";

test("self-model reports implemented and unavailable capabilities without overclaiming", () => {
  const model = buildSelfModel({ now: "2026-12-21T12:00:00.000Z" });
  assert.equal(model.system, "Vishn AI");
  assert.equal(model.capability_summary.implemented, 5);
  assert.equal(model.health_status, "not_observed");
  assert.ok(model.blockers.includes("general_language_intelligence"));
  assert.match(model.awareness_boundary, /does not imply consciousness/);
});

test("health remains explicit and failures become blockers", () => {
  const model = buildSelfModel({
    now: "2026-12-21T12:00:00.000Z",
    observations: [{ component: "event-store", status: "failed", evidence: "probe:17" }]
  });
  assert.equal(model.health_status, "failed");
  assert.ok(model.blockers.includes("health:event-store"));
});

test("invalid capability state and duplicate ids are rejected", () => {
  assert.throws(() => buildSelfModel({ capabilities: [{ id: "x", mode: "magic" }] }), /Unsupported capability/);
  assert.throws(() => buildSelfModel({ capabilities: [{ id: "x" }, { id: "x" }] }), /unique/);
});
