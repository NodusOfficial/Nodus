-- Calibration writes protected aggregates. Keep the public entry point callable only
-- through its explicit organization-admin check; do not grant direct table inserts.
alter function public.calibrate_recommendation_confidence(uuid,date,date) security definer;
alter function public.calibrate_recommendation_confidence(uuid,date,date)
  set search_path = public, private;
revoke all on function public.calibrate_recommendation_confidence(uuid,date,date) from public,anon;
grant execute on function public.calibrate_recommendation_confidence(uuid,date,date) to authenticated;
