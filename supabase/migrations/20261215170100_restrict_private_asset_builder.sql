-- Keep the internal asset builder callable only by trusted definer functions.
revoke all on function private.refresh_operational_assets(uuid,uuid,uuid,text) from public, anon, authenticated;
