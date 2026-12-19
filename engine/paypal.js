// Vishn AI PayPal server adapter. Never expose credentials or trust browser payment state.
export function paypalBaseUrl(env = {}) {
  return env.PAYPAL_ENV === "production"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

export function paypalConfig(env = {}) {
  if (env.PAYPAL_ENV && !["sandbox", "production"].includes(env.PAYPAL_ENV)) throw new Error("PAYPAL_ENV must be sandbox or production");
  const missing = ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID"]
    .filter(key => !String(env[key] || "").trim());
  if (missing.length) throw new Error("Missing PayPal configuration: " + missing.join(", "));
  return { baseUrl: paypalBaseUrl(env), mode: env.PAYPAL_ENV === "production" ? "live" : "sandbox" };
}

async function accessToken(env, fetchImpl = fetch) {
  const config = paypalConfig(env);
  const credentials = btoa(String(env.PAYPAL_CLIENT_ID) + ":" + String(env.PAYPAL_CLIENT_SECRET));
  const response = await fetchImpl(config.baseUrl + "/v1/oauth2/token", {
    method: "POST",
    headers: { authorization: "Basic " + credentials, "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials"
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error("PayPal OAuth failed (" + response.status + ")");
  return { token: data.access_token, config };
}

export async function paypalRequest(env, path, options = {}, fetchImpl = fetch) {
  const { token, config } = await accessToken(env, fetchImpl);
  const response = await fetchImpl(config.baseUrl + path, {
    ...options,
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.details?.[0]?.description || data?.message || "PayPal request failed";
    throw new Error("PayPal API " + response.status + ": " + String(detail).slice(0, 240));
  }
  return data;
}

export async function createPayPalOrder(env, { orderId, amount, currency = "USD", returnUrl, cancelUrl }, fetchImpl = fetch) {
  if (!orderId || !/^\d+\.\d{2}$/.test(String(amount)) || !/^[A-Z]{3}$/.test(currency)) throw new Error("Invalid server-priced PayPal order");
  const result = await paypalRequest(env, "/v2/checkout/orders", {
    method: "POST",
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{ reference_id: orderId, custom_id: orderId, amount: { currency_code: currency, value: amount } }],
      application_context: {
        brand_name: "Vishn AI",
        user_action: "PAY_NOW",
        return_url: returnUrl,
        cancel_url: cancelUrl
      }
    })
  }, fetchImpl);
  const approvalUrl = result.links?.find(link => link.rel === "approve")?.href;
  if (!result.id || !approvalUrl) throw new Error("PayPal did not return an approval URL");
  return { id: result.id, status: result.status, approval_url: approvalUrl };
}

export async function capturePayPalOrder(env, paypalOrderId, fetchImpl = fetch) {
  if (!/^[A-Za-z0-9-]{8,80}$/.test(String(paypalOrderId || ""))) throw new Error("Invalid PayPal order id");
  return paypalRequest(env, "/v2/checkout/orders/" + encodeURIComponent(paypalOrderId) + "/capture", {
    method: "POST",
    body: "{}"
  }, fetchImpl);
}

export async function createPayPalSubscription(env, { customId, returnUrl, cancelUrl, planId: requestedPlanId, expectedAmount }, fetchImpl = fetch) {
  paypalConfig(env);
  const planId = String(requestedPlanId || env.PAYPAL_PLAN_ID || "");
  if (!/^P-[A-Z0-9]+$/.test(planId)) throw new Error("A valid PayPal billing plan id is required");
  if (!/^\d{1,7}\.\d{2}$/.test(String(expectedAmount || ""))) throw new Error("A server-defined expected monthly amount is required");
  const plan = await paypalRequest(env, "/v1/billing/plans/" + encodeURIComponent(planId), {}, fetchImpl);
  const validCycle = (plan.billing_cycles || []).some(cycle =>
    cycle.tenure_type === "REGULAR" &&
    cycle.frequency?.interval_unit === "MONTH" &&
    Number(cycle.frequency?.interval_count || 1) === 1 &&
    cycle.pricing_scheme?.fixed_price?.currency_code === "USD" &&
    cycle.pricing_scheme?.fixed_price?.value === expectedAmount
  );
  if (plan.id !== planId || plan.status !== "ACTIVE" || !validCycle) {
    throw new Error("PayPal plan is not active or does not match the configured monthly USD price");
  }
  const result = await paypalRequest(env, "/v1/billing/subscriptions", {
    method: "POST",
    body: JSON.stringify({
      plan_id: planId,
      custom_id: customId,
      application_context: { brand_name: "Vishn AI", user_action: "SUBSCRIBE_NOW", return_url: returnUrl, cancel_url: cancelUrl }
    })
  }, fetchImpl);
  const approvalUrl = result.links?.find(link => link.rel === "approve")?.href;
  if (!result.id || !approvalUrl) throw new Error("PayPal did not return a subscription approval URL");
  return { id: result.id, status: result.status, approval_url: approvalUrl, plan_id: planId };
}

export async function refundPayPalCapture(env, captureId, amount = null, fetchImpl = fetch) {
  if (!/^[A-Za-z0-9-]{8,80}$/.test(String(captureId || ""))) throw new Error("Invalid PayPal capture id");
  const payload = amount ? { amount } : {};
  return paypalRequest(env, "/v2/payments/captures/" + encodeURIComponent(captureId) + "/refund", {
    method: "POST",
    body: JSON.stringify(payload)
  }, fetchImpl);
}

export async function cancelPayPalSubscription(env, subscriptionId, reason, fetchImpl = fetch) {
  if (!/^I-[A-Z0-9]{6,40}$/.test(String(subscriptionId || ""))) throw new Error("Invalid PayPal subscription id");
  return paypalRequest(env, "/v1/billing/subscriptions/" + encodeURIComponent(subscriptionId) + "/cancel", {
    method: "POST",
    body: JSON.stringify({ reason: String(reason || "Subscription cancelled by Vishn AI account operator").slice(0, 128) })
  }, fetchImpl);
}

export async function verifyPayPalWebhook(env, headers, event, fetchImpl = fetch) {
  const required = ["paypal-auth-algo", "paypal-cert-url", "paypal-transmission-id", "paypal-transmission-sig", "paypal-transmission-time"];
  if (required.some(key => !headers[key])) throw new Error("PayPal webhook signature headers are incomplete");
  const { token, config } = await accessToken(env, fetchImpl);
  const response = await fetchImpl(config.baseUrl + "/v1/notifications/verify-webhook-signature", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({
      auth_algo: headers["paypal-auth-algo"],
      cert_url: headers["paypal-cert-url"],
      transmission_id: headers["paypal-transmission-id"],
      transmission_sig: headers["paypal-transmission-sig"],
      transmission_time: headers["paypal-transmission-time"],
      webhook_id: env.PAYPAL_WEBHOOK_ID,
      webhook_event: event
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.verification_status !== "SUCCESS") throw new Error("PayPal webhook signature verification failed");
  return result;
}

export const PAYPAL_ENV_KEYS = [
  "PAYPAL_ENV", "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID",
  "PAYPAL_PLAN_STARTER_ID", "PAYPAL_PLAN_GROWTH_ID", "PAYPAL_PLAN_SCALE_ID", "NODUS_PRICE_USD", "NODUS_APP_URL"
];
