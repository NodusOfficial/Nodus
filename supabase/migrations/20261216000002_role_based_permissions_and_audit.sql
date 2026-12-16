-- Enforce the owner/admin/member/viewer role model at the database boundary.
-- Owners and admins administer the workspace; members edit business records; viewers read only.

create or replace function private.is_org_admin(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path to public
as $function$
 select exists(
  select 1 from public.organization_members
  where organization_id=target_org and user_id=auth.uid() and role in ('owner','admin')
 );
$function$;

create or replace function private.is_org_editor(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path to public
as $function$
 select exists(
  select 1 from public.organization_members
  where organization_id=target_org and user_id=auth.uid() and role in ('owner','admin','member')
 );
$function$;

revoke all on function private.is_org_admin(uuid) from public,anon;
revoke all on function private.is_org_editor(uuid) from public,anon;
grant execute on function private.is_org_admin(uuid) to authenticated;
grant execute on function private.is_org_editor(uuid) to authenticated;

-- Core business records: members can create and update; only admins can delete.
do $policies$
declare t text;
begin
 foreach t in array array['clients','projects','tasks','opportunities'] loop
  execute format('drop policy if exists %I on public.%I','tenant manage '||t,t);
  execute format('create policy %I on public.%I for select to authenticated using (private.is_org_member(organization_id))','members read '||t,t);
  execute format('create policy %I on public.%I for insert to authenticated with check (private.is_org_editor(organization_id))','members create '||t,t);
  execute format('create policy %I on public.%I for update to authenticated using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id))','members update '||t,t);
  execute format('create policy %I on public.%I for delete to authenticated using (private.is_org_admin(organization_id))','admins delete '||t,t);
 end loop;
end
$policies$;

-- Workspace configuration and integrations are administrative capabilities.
drop policy if exists "owners manage settings" on public.organization_settings;
create policy "admins manage settings" on public.organization_settings
 for all to authenticated using (private.is_org_admin(organization_id))
 with check (private.is_org_admin(organization_id));
drop policy if exists "admins manage integration connections" on public.integration_connections;
create policy "admins manage integration connections" on public.integration_connections
 for all to authenticated using (private.is_org_admin(organization_id))
 with check (private.is_org_admin(organization_id));
drop policy if exists "members read integration connections" on public.integration_connections;
create policy "members read integration connections" on public.integration_connections
 for select to authenticated using (private.is_org_member(organization_id));

-- Business directives, communications and intelligence conversations are editable by members.
drop policy if exists "members create directives" on public.business_directives;
create policy "members create directives" on public.business_directives for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members update directives" on public.business_directives;
create policy "members update directives" on public.business_directives for update to authenticated
 using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id));

drop policy if exists "members create communications" on public.communications;
create policy "members create communications" on public.communications for insert to authenticated
 with check (private.is_org_editor(organization_id) and (created_by is null or created_by=auth.uid()));
drop policy if exists "members update communications" on public.communications;
create policy "members update communications" on public.communications for update to authenticated
 using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id));
drop policy if exists "admins delete communications" on public.communications;
create policy "admins delete communications" on public.communications for delete to authenticated
 using (private.is_org_admin(organization_id));

drop policy if exists "members create intelligence conversations" on public.intelligence_conversations;
create policy "members create intelligence conversations" on public.intelligence_conversations for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members update intelligence conversations" on public.intelligence_conversations;
create policy "members update intelligence conversations" on public.intelligence_conversations for update to authenticated
 using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id));

-- Commitments, evidence and outcomes follow the same role boundaries.
drop policy if exists "members create commitments" on public.commitments;
create policy "members create commitments" on public.commitments for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members update commitments" on public.commitments;
create policy "members update commitments" on public.commitments for update to authenticated
 using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id));
drop policy if exists "members delete commitments" on public.commitments;
create policy "admins delete commitments" on public.commitments for delete to authenticated
 using (private.is_org_admin(organization_id));

drop policy if exists "members add commitment evidence" on public.commitment_evidence;
create policy "members add commitment evidence" on public.commitment_evidence for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members resolve commitment evidence" on public.commitment_evidence;
create policy "admins resolve commitment evidence" on public.commitment_evidence for update to authenticated
 using (private.is_org_admin(organization_id))
 with check (private.is_org_admin(organization_id) and resolved_by=auth.uid());

drop policy if exists "members add commitment outcomes" on public.commitment_outcomes;
create policy "members add commitment outcomes" on public.commitment_outcomes for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members verify commitment outcomes" on public.commitment_outcomes;
create policy "admins verify commitment outcomes" on public.commitment_outcomes for update to authenticated
 using (private.is_org_admin(organization_id)) with check (private.is_org_admin(organization_id));

-- Human verification is a member action; viewer access remains read-only.
drop policy if exists "members update operational asset verification fields" on public.operational_assets;
create policy "members update operational asset verification fields" on public.operational_assets for update to authenticated
 using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id));
drop policy if exists "members add operational asset verifications" on public.operational_asset_verifications;
create policy "members add operational asset verifications" on public.operational_asset_verifications for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid()
  and exists(select 1 from public.operational_assets a where a.id=asset_id and a.organization_id=operational_asset_verifications.organization_id));

-- Feedback and event submissions are editable member operations, not viewer operations.
drop policy if exists "members submit recommendation feedback" on public.recommendation_feedback;
create policy "members submit recommendation feedback" on public.recommendation_feedback for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members record recommendation outcomes" on public.recommendation_outcomes;
create policy "members record recommendation outcomes" on public.recommendation_outcomes for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "members submit work feedback" on public.work_feedback;
create policy "members submit work feedback" on public.work_feedback for insert to authenticated
 with check (private.is_org_editor(organization_id) and created_by=auth.uid());
drop policy if exists "users append events" on public.events;
create policy "members append events" on public.events for insert to authenticated
 with check (private.is_org_editor(organization_id) and actor_user_id=auth.uid());
drop policy if exists "users append activity log" on public.activity_logs;
create policy "members append activity log" on public.activity_logs for insert to authenticated
 with check (private.is_org_editor(organization_id) and actor_user_id=auth.uid() and actor_type='user');

-- Record commitment, risk and outcome lifecycle changes in the append-only event stream.
drop trigger if exists nodus_capture_commitments on public.commitments;
create trigger nodus_capture_commitments after insert or update or delete on public.commitments
 for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_commitment_outcomes on public.commitment_outcomes;
create trigger nodus_capture_commitment_outcomes after insert or update or delete on public.commitment_outcomes
 for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_recommendations on public.recommendations;
create trigger nodus_capture_recommendations after insert or update or delete on public.recommendations
 for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_recommendation_outcomes on public.recommendation_outcomes;
create trigger nodus_capture_recommendation_outcomes after insert or update or delete on public.recommendation_outcomes
 for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_asset_verifications on public.operational_asset_verifications;
create trigger nodus_capture_asset_verifications after insert or update or delete on public.operational_asset_verifications
 for each row execute function private.capture_nodus_change();
