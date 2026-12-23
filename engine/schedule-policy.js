/** Return true only for the top of an hour (UTC), matching the research cron. */
export function isHourlyBoundary(timestamp) {
  const date = new Date(timestamp);
  return Number.isFinite(date.getTime()) && date.getUTCMinutes() === 0;
}
