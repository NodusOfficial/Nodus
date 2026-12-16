-- Permit authenticated editors to create and maintain versioned operational assets.
-- RLS remains the tenant boundary; column grants keep verification fields on their RPC path.
grant insert (
  organization_id,asset_type,title,content,confidence,generated_by,generation_version,
  source_refs,created_by,updated_by
) on public.operational_assets to authenticated;
grant update (
  title,content,confidence,generated_by,generation_version,source_refs,updated_by,updated_at
) on public.operational_assets to authenticated;
drop policy if exists "editors create operational assets" on public.operational_assets;
create policy "editors create operational assets" on public.operational_assets
  for insert to authenticated
  with check (private.is_org_editor(organization_id));
drop policy if exists "editors update operational asset content" on public.operational_assets;
create policy "editors update operational asset content" on public.operational_assets
  for update to authenticated
  using (private.is_org_editor(organization_id))
  with check (private.is_org_editor(organization_id));
