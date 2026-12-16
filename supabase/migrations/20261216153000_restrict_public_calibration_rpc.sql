-- The monthly scheduler uses the private, non-API entry point.
-- The public compatibility RPC is not needed by customer sessions and must not be
-- callable by authenticated or anonymous API roles.
revoke all on function public.calibrate_recommendation_confidence(uuid,date,date)
  from public, anon, authenticated;
grant execute on function public.calibrate_recommendation_confidence(uuid,date,date)
  to service_role;
