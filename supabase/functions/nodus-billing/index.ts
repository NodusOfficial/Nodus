import { verifyCredentials } from "npm:@supabase/server/core";
import { createClient } from "npm:@supabase/supabase-js@2";

function createAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) throw new Error("Supabase service-role configuration is unavailable.");
  return createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, paypal-auth-algo, paypal-cert-url, paypal-transmission-id, paypal-transmission-sig, paypal-transmission-time",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const required = (key: string) => {
  const value = Deno.env.get(key);
  if (!value) throw new Error("Missing server secret: " + key);
  return value;
};
const paypalBase = () =>
  Deno.env.get("PAYPAL_MODE") === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

async function paypalToken() {
  const id = required("PAYPAL_CLIENT_ID");
  const secret = required("PAYPAL_CLIENT_SECRET");
  const auth = btoa(id + ":" + secret);
  const response = await fetch(paypalBase() + "/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const body = await response.json();
  if (!response.ok || !body.access_token) throw new Error("PayPal authentication failed");
  return body.access_token as string;
}

async function paypalRequest(path: string, token: string, method = "GET", payload?: unknown) {
  const response = await fetch(paypalBase() + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("PayPal request failed (" + response.status + ")");
  return body;
}

async function authenticate(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) throw new Error("Authentication required");
  const token = auth.slice(7);
  const { data, error } = await verifyCredentials({ token, apikey: null }, { auth: "user" });
  if (error || !data?.userClaims?.sub) throw new Error("Invalid or expired session");
  return data.userClaims as { sub: string; email?: string };
}

async function checkout(req: Request) {
  const claims = await authenticate(req);
  const body = await req.json().catch(() => ({}));
  const orgId = String(body.organization_id || "");
  const plan = String(body.plan || "");
  if (!/^[0-9a-f-]{36}$/i.test(orgId)) return reply({ error: "A valid organization is required." }, 400);
  const plans: Record<string, { amount: string; env: string }> = {
    starter: { amount: "99.00", env: "PAYPAL_PLAN_STARTER_ID" },
    growth: { amount: "299.00", env: "PAYPAL_PLAN_GROWTH_ID" },
  };
  const selected = plans[plan];
  if (!selected) return reply({ error: "Choose Starter or Growth." }, 400);
  const admin = createAdminClient();
  const { data: membership, error: memberError } = await admin
    .from("organization_members")
    .select("role")
    .eq("organization_id", orgId)
    .eq("user_id", claims.sub)
    .maybeSingle();
  if (memberError || !membership || !["owner", "admin"].includes(membership.role)) {
    return reply({ error: "Only a workspace owner or admin can manage billing." }, 403);
  }
  const planId = required(selected.env);
  const token = await paypalToken();
  const planDetails = await paypalRequest("/v1/billing/plans/" + encodeURIComponent(planId), token);
  const regularCycle = Array.isArray(planDetails.billing_cycles)
    ? planDetails.billing_cycles.find((cycle: { tenure_type?: string }) => cycle.tenure_type === "REGULAR")
    : null;
  const fixedPrice = regularCycle?.pricing_scheme?.fixed_price;
  if (planDetails.status !== "ACTIVE" || fixedPrice?.value !== selected.amount ||
      fixedPrice?.currency_code !== "USD" || regularCycle?.frequency?.interval_unit !== "MONTH" ||
      Number(regularCycle?.frequency?.interval_count) !== 1) {
    throw new Error("Configured PayPal plan does not match the advertised monthly price.");
  }
  const origin = required("NODUS_APP_URL").replace(/\/$/, "");
  const created = await paypalRequest("/v1/billing/subscriptions", token, "POST", {
    plan_id: planId,
    custom_id: orgId,
    subscriber: claims.email ? { email_address: claims.email } : undefined,
    application_context: {
      brand_name: "Vishn AI",
      locale: "en-US",
      user_action: "SUBSCRIBE_NOW",
      shipping_preference: "NO_SHIPPING",
      return_url: origin + "/billing/complete",
      cancel_url: origin + "/settings?billing=cancelled",
    },
  });
  const approval = Array.isArray(created.links)
    ? created.links.find((link: { rel?: string; href?: string }) => link.rel === "approve")?.href
    : null;
  if (!created.id || !approval) throw new Error("PayPal did not return an approval URL.");
  const { error: insertError } = await admin.from("billing_subscriptions").insert({
    organization_id: orgId,
    provider: "paypal",
    provider_subscription_id: created.id,
    provider_plan_id: planId,
    plan,
    status: "approval_pending",
    amount: selected.amount,
    currency: "USD",
    provider_payload: { status: created.status || "APPROVAL_PENDING" },
  });
  if (insertError) {
    try { await paypalRequest("/v1/billing/subscriptions/" + encodeURIComponent(created.id) + "/cancel", token, "POST", { reason: "Vishn AI could not persist the subscription request" }); } catch { /* provider cancellation is best-effort */ }
    throw new Error("Could not persist the subscription request.");
  }
  const { error: orgUpdateError } = await admin.from("organizations").update({ access_status: "pending_payment" }).eq("id", orgId);
  if (orgUpdateError) throw new Error("Subscription was created, but workspace payment status could not be updated.");
  return reply({ ok: true, approval_url: approval, subscription_id: created.id, plan, amount: selected.amount });
}

async function confirm(req: Request) {
  const claims = await authenticate(req);
  const body = await req.json().catch(() => ({}));
  const subscriptionId = String(body.subscription_id || "");
  if (!/^I-[A-Z0-9]{6,40}$/.test(subscriptionId)) return reply({ error: "A valid PayPal subscription ID is required." }, 400);
  const admin = createAdminClient();
  const { data: subscription } = await admin.from("billing_subscriptions")
    .select("id,organization_id,plan,provider_plan_id")
    .eq("provider", "paypal").eq("provider_subscription_id", subscriptionId).maybeSingle();
  if (!subscription) return reply({ error: "Subscription request not found." }, 404);
  const { data: membership } = await admin.from("organization_members")
    .select("role").eq("organization_id", subscription.organization_id)
    .eq("user_id", claims.sub).maybeSingle();
  if (!membership || !["owner", "admin"].includes(membership.role)) return reply({ error: "Workspace access denied." }, 403);
  const token = await paypalToken();
  const remote = await paypalRequest("/v1/billing/subscriptions/" + encodeURIComponent(subscriptionId), token);
  if (remote.custom_id !== subscription.organization_id || remote.plan_id !== subscription.provider_plan_id) {
    return reply({ error: "PayPal subscription details do not match the workspace purchase." }, 409);
  }
  if (remote.status !== "ACTIVE") return reply({ ok: false, status: remote.status || "PENDING", message: "PayPal has not activated the subscription yet. The signed webhook will update access." }, 202);
  const { error: subError } = await admin.from("billing_subscriptions").update({
    status: "active", updated_at: new Date().toISOString(),
    provider_payload: { status: remote.status, confirmed_at: new Date().toISOString() }
  }).eq("id", subscription.id);
  if (subError) throw new Error("Confirmed subscription could not be persisted.");
  const { error: orgError } = await admin.from("organizations").update({ plan: subscription.plan, access_status: "active" }).eq("id", subscription.organization_id);
  if (orgError) throw new Error("Confirmed subscription could not activate workspace access.");
  return reply({ ok: true, status: "active", plan: subscription.plan });
}

async function verifyWebhook(req: Request, event: unknown, token: string) {
  const webhookId = required("PAYPAL_WEBHOOK_ID");
  const headers = {
    auth_algo: req.headers.get("paypal-auth-algo"),
    cert_url: req.headers.get("paypal-cert-url"),
    transmission_id: req.headers.get("paypal-transmission-id"),
    transmission_sig: req.headers.get("paypal-transmission-sig"),
    transmission_time: req.headers.get("paypal-transmission-time"),
  };
  if (Object.values(headers).some((value) => !value)) return false;
  const result = await paypalRequest("/v1/notifications/verify-webhook-signature", token, "POST", {
    ...headers,
    webhook_id: webhookId,
    webhook_event: event,
  });
  return result.verification_status === "SUCCESS";
}

async function webhook(req: Request) {
  const event = await req.json().catch(() => null);
  if (!event || typeof event !== "object" || !event.id || !event.event_type) {
    return reply({ error: "Invalid webhook event." }, 400);
  }
  const token = await paypalToken();
  if (!(await verifyWebhook(req, event, token))) return reply({ error: "Webhook signature verification failed." }, 401);
  const admin = createAdminClient();
  const eventId = String(event.id);
  const { data: prior } = await admin.from("billing_webhook_events")
    .select("id,processed_at").eq("provider", "paypal").eq("provider_event_id", eventId).maybeSingle();
  if (prior?.processed_at) return reply({ ok: true, duplicate: true });

  let eventRowId = prior?.id;
  if (!eventRowId) {
    const { data: inserted, error: insertError } = await admin.from("billing_webhook_events").insert({
      provider: "paypal", provider_event_id: eventId, event_type: String(event.event_type),
      payload: event, processed_at: null,
    }).select("id").single();
    if (insertError?.code === "23505") {
      const { data: raced } = await admin.from("billing_webhook_events")
        .select("id,processed_at").eq("provider", "paypal").eq("provider_event_id", eventId).maybeSingle();
      if (raced?.processed_at) return reply({ ok: true, duplicate: true });
      eventRowId = raced?.id;
    } else if (insertError || !inserted) {
      throw new Error("Webhook event could not be recorded.");
    } else {
      eventRowId = inserted.id;
    }
  }

  const eventType = String(event.event_type);
  const nextStatus =
    eventType === "BILLING.SUBSCRIPTION.ACTIVATED" || eventType === "PAYMENT.SALE.COMPLETED" ? "active" :
    eventType === "BILLING.SUBSCRIPTION.CANCELLED" ? "cancelled" :
    eventType === "BILLING.SUBSCRIPTION.SUSPENDED" ? "suspended" :
    eventType === "BILLING.SUBSCRIPTION.EXPIRED" ? "expired" : null;
  if (!nextStatus) {
    await admin.from("billing_webhook_events").update({ processed_at: new Date().toISOString() }).eq("id", eventRowId);
    return reply({ ok: true, ignored: true });
  }

  const resource = event.resource || {};
  const subscriptionId = String(eventType === "PAYMENT.SALE.COMPLETED"
    ? (resource.billing_agreement_id || resource.id || "")
    : (resource.id || resource.billing_agreement_id || ""));
  if (!subscriptionId) throw new Error("PayPal subscription reference is missing from the event.");

  const { data: subscription } = await admin.from("billing_subscriptions")
    .select("id,organization_id,plan,status,provider_plan_id")
    .eq("provider", "paypal").eq("provider_subscription_id", subscriptionId).maybeSingle();
  if (!subscription) throw new Error("PayPal subscription has not been persisted yet; retry the event.");

  if (resource.custom_id && resource.custom_id !== subscription.organization_id) {
    throw new Error("PayPal event organization reference does not match.");
  }
  if (resource.plan_id && resource.plan_id !== subscription.provider_plan_id) {
    throw new Error("PayPal event plan reference does not match.");
  }

  const { error: subscriptionUpdateError } = await admin.from("billing_subscriptions").update({
    status: nextStatus,
    last_payment_at: eventType === "PAYMENT.SALE.COMPLETED" ? new Date().toISOString() : undefined,
    provider_payload: { event_type: eventType, provider_status: resource.status || null },
    updated_at: new Date().toISOString(),
  }).eq("id", subscription.id);
  if (subscriptionUpdateError) throw new Error("Subscription event could not be applied.");

  if (nextStatus === "active") {
    const { error } = await admin.from("organizations").update({ plan: subscription.plan, access_status: "active" }).eq("id", subscription.organization_id);
    if (error) throw new Error("Workspace entitlement could not be activated.");
  } else {
    const { error } = await admin.from("organizations").update({ plan: "free", access_status: "suspended" }).eq("id", subscription.organization_id);
    if (error) throw new Error("Workspace entitlement could not be suspended.");
  }
  const { error: markProcessedError } = await admin.from("billing_webhook_events")
    .update({ processed_at: new Date().toISOString(), processing_error: null }).eq("id", eventRowId);
  if (markProcessedError) throw new Error("Webhook processing receipt could not be saved.");
  return reply({ ok: true, status: nextStatus });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const path = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
  try {
    if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
    if (path === "checkout") return await checkout(req);
    if (path === "confirm") return await confirm(req);
    if (path === "webhook") return await webhook(req);
    return reply({ error: "Unknown billing operation." }, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected billing error";
    console.error("Vishn AI billing error:", message);
    const status = /authentication required|invalid or expired session/i.test(message) ? 401 : 503;
    return reply({ error: message }, status);
  }
});
