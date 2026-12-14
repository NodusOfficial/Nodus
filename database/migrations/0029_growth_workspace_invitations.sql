create table if not exists public.workspace_invitations(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 email text not null check(length(email)<=254),
 role text not null default 'member' check(role in('member','viewer')),
 invited_by uuid not null references auth.users(id) on delete restrict,
 status text not null default 'pending' check(status in('pending','accepted','revoked','expired')),
 expires_at timestamptz not null default now()+interval '7 days',
 accepted_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists workspace_invitations_org_created_idx on public.workspace_invitations(organization_id,created_at desc);
create unique index if not exists workspace_invitations_pending_email_idx on public.workspace_invitations(organization_id,email) where status='pending';
alter table public.workspace_invitations enable row level security;
drop policy if exists workspace_invitations_member_read on public.workspace_invitations;
create policy workspace_invitations_member_read on public.workspace_invitations for select to authenticated using(exists(select 1 from public.organization_members m where m.organization_id=workspace_invitations.organization_id and m.user_id=auth.uid()));
revoke all on public.workspace_invitations from anon,authenticated;
grant select on public.workspace_invitations to authenticated;
grant all on public.workspace_invitations to service_role;
create or replace function private.accept_workspace_invitation(p_invitation_id uuid,p_user_id uuid,p_email text)
returns uuid language plpgsql security definer set search_path=public,private
as $$
declare invitation public.workspace_invitations%rowtype;
begin
 select * into invitation from public.workspace_invitations where id=p_invitation_id for update;
 if not found then raise exception 'Invitation not found'; end if;
 if invitation.status<>'pending' or invitation.expires_at<now() then raise exception 'Invitation is no longer valid'; end if;
 if lower(invitation.email)<>lower(trim(p_email)) then raise exception 'Invitation email does not match the verified account'; end if;
 insert into public.organization_members(organization_id,user_id,role) values(invitation.organization_id,p_user_id,invitation.role)
 on conflict(organization_id,user_id) do update set role=excluded.role;
 update public.workspace_invitations set status='accepted',accepted_at=now(),updated_at=now() where id=p_invitation_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(invitation.organization_id,p_user_id,'user','workspace_invitation_accepted','organization_member',p_user_id,jsonb_build_object('invitation_id',p_invitation_id,'role',invitation.role));
 return invitation.organization_id;
end;
$$;
revoke all on function private.accept_workspace_invitation(uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.accept_workspace_invitation(uuid,uuid,text) to service_role;
create or replace function public.accept_workspace_invitation(p_invitation_id uuid,p_user_id uuid,p_email text)
returns uuid language sql security invoker set search_path=public,private
as $$ select private.accept_workspace_invitation(p_invitation_id,p_user_id,p_email); $$;
revoke all on function public.accept_workspace_invitation(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.accept_workspace_invitation(uuid,uuid,text) to service_role;
