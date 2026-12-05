import test from "node:test";
import assert from "node:assert/strict";
import { rateLimitDecision } from "../engine/rate-limit.js";

test("rate limit permits requests within the fixed window", () => {
  assert.deepEqual(rateLimitDecision({window_started_at:1000,request_count:5},2000,60000,5),{allowed:true,retryAfter:0});
});
test("rate limit blocks excess requests and reports retry time", () => {
  assert.deepEqual(rateLimitDecision({window_started_at:1000,request_count:6},2000,60000,5),{allowed:false,retryAfter:59});
});
test("rate limit resets after the window expires", () => {
  assert.deepEqual(rateLimitDecision({window_started_at:1000,request_count:99},61000,60000,5),{allowed:true,retryAfter:0});
});
test("invalid stored counters fail closed", () => {
  assert.equal(rateLimitDecision({window_started_at:"bad",request_count:1},2000,60000,5).allowed,false);
});
