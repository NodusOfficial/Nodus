create table if not exists public.manual_access_attempts (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 window_started_at timestamptz not null default now(),
 attempt_count integer not null default 0 check(attempt_count>=0),
 primary key(organization_id,user_id)
);
alter table public.manual_access_attempts enable row level security;
revoke all on public.manual_access_attempts from public,anon,authenticated;
grant all on public.manual_access_attempts to service_role;

create or replace function private.consume_manual_access_attempt(
 p_org_id uuid,p_user_id uuid,p_max integer default 5,p_window_seconds integer default 900
) returns boolean
language plpgsql security definer set search_path=public,private
as $$
declare v_count integer;
begin
 if p_max<1 or p_window_seconds<1 then raise exception 'Invalid rate-limit parameters'; end if;
 insert into public.manual_access_attempts(organization_id,user_id,window_started_at,attempt_count)
 values(p_org_id,p_user_id,now(),1)
 on conflict(organization_id,user_id) do update
 set window_started_at=case when public.manual_access_attempts.window_started_at+make_interval(secs=>p_window_seconds)<=now() then now() else public.manual_access_attempts.window_started_at end,
     attempt_count=case when public.manual_access_attempts.window_started_at+make_interval(secs=>p_window_seconds)<=now() then 1 else public.manual_access_attempts.attempt_count+1 end
 returning attempt_count into v_count;
 return v_count<=p_max;
end;
$$;
revoke all on function private.consume_manual_access_attempt(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function private.consume_manual_access_attempt(uuid,uuid,integer,integer) to service_role;
create or replace function public.consume_manual_access_attempt(
 p_org_id uuid,p_user_id uuid,p_max integer default 5,p_window_seconds integer default 900
) returns boolean language sql security invoker set search_path=public,private
as $$ select private.consume_manual_access_attempt(p_org_id,p_user_id,p_max,p_window_seconds); $$;
revoke all on function public.consume_manual_access_attempt(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.consume_manual_access_attempt(uuid,uuid,integer,integer) to service_role;
