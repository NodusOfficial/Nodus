create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create or replace function private.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.organization_members where organization_id=target_org and user_id=auth.uid()); $$;
revoke all on function private.is_org_member(uuid) from public;
grant execute on function private.is_org_member(uuid) to authenticated;
do $$ declare p record; stmt text; begin
 for p in select schemaname,tablename,policyname,qual,with_check from pg_policies
  where schemaname='public' and (coalesce(qual,'') like '%is_org_member%' or coalesce(with_check,'') like '%is_org_member%')
 loop
  stmt := format('alter policy %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  if p.qual is not null then stmt := stmt || ' using (' || replace(p.qual,'is_org_member(','private.is_org_member(') || ')'; end if;
  if p.with_check is not null then stmt := stmt || ' with check (' || replace(p.with_check,'is_org_member(','private.is_org_member(') || ')'; end if;
  execute stmt;
 end loop;
end $$;
drop function public.is_org_member(uuid);
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path=public
as $$ begin new.updated_at=now(); return new; end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
