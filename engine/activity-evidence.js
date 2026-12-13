// Customer-contact evidence is deliberately allowlisted.
// Unknown, administrative and model-generated events must never reset contact recency.
export const CUSTOMER_ACTIVITY_TYPES = Object.freeze([
  "customer_call",
  "customer_email",
  "customer_meeting",
  "customer_message",
  "customer_demo",
  "customer_reply"
]);

const customerActivityTypes = new Set(CUSTOMER_ACTIVITY_TYPES);

export function isCustomerActivityType(value) {
  return typeof value === "string" && customerActivityTypes.has(value.trim().toLowerCase());
}
