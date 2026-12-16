-- Keep verification writes inside ordinary RLS/column privileges.
-- The public RPC is an invoker function; it has no elevated database authority.

drop policy if exists "members update operational asset verification fields" on public.operational_assets;
create policy "members update operational asset verification fields"
 on public.operational_assets for update to authenticated
 using (private.is_org_member(organization_id))
 with check (private.is_org_member(organization_id));
grant update (last_verified_at,last_verified_by) on public.operational_assets to authenticated;

drop policy if exists "members add operational asset verifications" on public.operational_asset_verifications;
create policy "members add operational asset verifications"
 on public.operational_asset_verifications for insert to authenticated
 with check (
  private.is_org_member(organization_id)
  and created_by=(select auth.uid())
  and exists (
   select 1 from public.operational_assets a
   where a.id=asset_id and a.organization_id=operational_asset_verifications.organization_id
  )
 );
grant insert on public.operational_asset_verifications to authenticated;

create or replace function public.record_operational_asset_verification(
 p_organization_id uuid,
 p_asset_id uuid,
 p_verdict text,
 p_note text,
 p_evidence_refs jsonb default '{}'::jsonb
) returns uuid
language plpgsql
security invoker
set search_path to public,private
as $function$
declare
 v_user uuid:=auth.uid();
 v_verification uuid;
begin
 if v_user is null or not private.is_org_member(p_organization_id) then
  raise exception 'Organization access denied';
 end if;
 if p_verdict not in ('verified','disputed','needs_review') then
  raise exception 'Unsupported verification verdict';
 end if;
 if length(trim(coalesce(p_note,'')))<2 or length(p_note)>2000 then
  raise exception 'A verification note between 2 and 2000 characters is required';
 end if;
 if not exists(select 1 from public.operational_assets where id=p_asset_id and organization_id=p_organization_id) then
  raise exception 'Operational asset not found';
 end if;
 insert into public.operational_asset_verifications(
  organization_id,asset_id,verdict,note,evidence_refs,created_by
 ) values (
  p_organization_id,p_asset_id,p_verdict,left(trim(p_note),2000),coalesce(p_evidence_refs,'{}'::jsonb),v_user
 ) returning id into v_verification;
 update public.operational_assets
 set last_verified_at=now(),last_verified_by=v_user
 where id=p_asset_id and organization_id=p_organization_id;
 return v_verification;
end;
$function$;

revoke all on function public.record_operational_asset_verification(uuid,uuid,text,text,jsonb) from public,anon;
grant execute on function public.record_operational_asset_verification(uuid,uuid,text,text,jsonb) to authenticated;
