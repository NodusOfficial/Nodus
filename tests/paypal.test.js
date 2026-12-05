import test from "node:test";
import assert from "node:assert/strict";
import {
  paypalBaseUrl, paypalConfig, createPayPalOrder, capturePayPalOrder,
  createPayPalSubscription, refundPayPalCapture, cancelPayPalSubscription, verifyPayPalWebhook
} from "../engine/paypal.js";

const env = {
  PAYPAL_CLIENT_ID: "client",
  PAYPAL_CLIENT_SECRET: "secret",
  PAYPAL_WEBHOOK_ID: "webhook-id"
};

test("defaults to PayPal sandbox and requires credentials", () => {
  assert.equal(paypalBaseUrl({}), "https://api-m.sandbox.paypal.com");
  assert.equal(paypalBaseUrl({ PAYPAL_ENV: "production" }), "https://api-m.paypal.com");
  assert.equal(paypalConfig(env).mode, "sandbox");
  assert.throws(() => paypalConfig({ PAYPAL_CLIENT_ID: "x" }), /PAYPAL_CLIENT_SECRET/);
  assert.throws(() => paypalConfig({ ...env, PAYPAL_ENV:"prod" }), /PAYPAL_ENV must be sandbox or production/);
});

test("creates a fixed-price order and returns only its approval URL", async () => {
  const calls = [];
  const fakeFetch = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "token" });
    return Response.json({ id: "ORDER-12345678", status: "CREATED", links: [{ rel: "approve", href: "https://paypal.test/approve" }] });
  };
  const result = await createPayPalOrder(env, {
    orderId: "internal-id", amount: "99.00", currency: "USD",
    returnUrl: "https://nodus.example/billing/return", cancelUrl: "https://nodus.example/billing/cancel"
  }, fakeFetch);
  assert.equal(result.id, "ORDER-12345678");
  assert.equal(result.approval_url, "https://paypal.test/approve");
  const payload = JSON.parse(calls[1].options.body);
  assert.equal(payload.purchase_units[0].amount.value, "99.00");
  assert.equal(payload.purchase_units[0].custom_id, "internal-id");
  await assert.rejects(() => createPayPalOrder(env, { orderId: "x", amount: "0.01; DROP", returnUrl: "x", cancelUrl: "y" }, fakeFetch), /Invalid server-priced/);
});

test("captures only a syntactically valid PayPal order id", async () => {
  await assert.rejects(() => capturePayPalOrder(env, "bad id"), /Invalid PayPal order id/);
  const result = await capturePayPalOrder(env, "ORDER-12345678", async url =>
    url.endsWith("/v1/oauth2/token") ? Response.json({ access_token: "token" }) : Response.json({ status: "COMPLETED" })
  );
  assert.equal(result.status, "COMPLETED");
});

test("requires a configured PayPal subscription plan", async () => {
  await assert.rejects(() => createPayPalSubscription(env, {
    customId: "customer", returnUrl: "https://a.test", cancelUrl: "https://a.test"
  }, async () => Response.json({ access_token: "token" })), /PAYPAL_PLAN_ID/);
});

test("verifies webhook signatures with PayPal's verification endpoint", async () => {
  const headers = {
    "paypal-auth-algo": "SHA256withRSA",
    "paypal-cert-url": "https://api.paypal.com/cert",
    "paypal-transmission-id": "tx",
    "paypal-transmission-sig": "sig",
    "paypal-transmission-time": "2026-12-05T00:00:00Z"
  };
  const event = { id: "evt", event_type: "PAYMENT.CAPTURE.COMPLETED" };
  const result = await verifyPayPalWebhook(env, headers, event, async url =>
    url.endsWith("/v1/oauth2/token") ? Response.json({ access_token: "token" }) : Response.json({ verification_status: "SUCCESS" })
  );
  assert.equal(result.verification_status, "SUCCESS");
  await assert.rejects(() => verifyPayPalWebhook(env, {}, event, async () => Response.json({})), /headers are incomplete/);
});

test("refund and subscription cancellation use server-side PayPal endpoints", async () => {
  const urls = [];
  const fakeFetch = async url => {
    urls.push(url);
    if (url.endsWith("/v1/oauth2/token")) return Response.json({ access_token:"token" });
    return Response.json({ id:"REFUND-12345678", status:"COMPLETED" });
  };
  const refund = await refundPayPalCapture(env,"CAPTURE-12345678",null,fakeFetch);
  assert.equal(refund.status,"COMPLETED");
  await assert.rejects(() => refundPayPalCapture(env,"bad id",null,fakeFetch),/Invalid PayPal capture id/);
  await assert.rejects(() => cancelPayPalSubscription(env,"bad id","reason",fakeFetch),/Invalid PayPal subscription id/);
  assert.ok(urls.some(url => url.includes("/v2/payments/captures/CAPTURE-12345678/refund")));
  await cancelPayPalSubscription(env,"I-1234567890","test cancellation",fakeFetch);
  assert.ok(urls.some(url => url.includes("/v1/billing/subscriptions/I-1234567890/cancel")));
});
