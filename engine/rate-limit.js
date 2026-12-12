// D1-backed fixed-window rate-limit policy helpers.
export function rateLimitDecision(row, now, windowMs, limit) {
  if (!row) return { allowed: true, retryAfter: 0 };
  const count = Number(row.request_count);
  const start = Number(row.window_started_at);
  if (!Number.isFinite(count) || !Number.isFinite(start)) return { allowed: false, retryAfter: Math.max(1, Math.ceil(windowMs / 1000)) };
  if (now >= start + windowMs) return { allowed: true, retryAfter: 0 };
  if (count <= limit) return { allowed: true, retryAfter: 0 };
  return { allowed: false, retryAfter: Math.max(1, Math.ceil((start + windowMs - now) / 1000)) };
}
export const RATE_LIMIT_EXPORTS = { rateLimitDecision };
