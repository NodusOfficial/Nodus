-- Cache auth.uid() once per statement in RLS predicates.
-- These changes preserve the same tenant and role conditions.
drop policy if exists "members append activity log" on public.activity_logs;
create policy "members append activity log" on public.activity_logs
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and actor_user_id=(select auth.uid())
  and actor_type='user'
);

drop policy if exists "members create directives" on public.business_directives;
create policy "members create directives" on public.business_directives
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "admins resolve commitment evidence" on public.commitment_evidence;
create policy "admins resolve commitment evidence" on public.commitment_evidence
for update to authenticated
using (private.is_org_admin(organization_id))
with check (
  private.is_org_admin(organization_id)
  and resolved_by=(select auth.uid())
);

drop policy if exists "members add commitment evidence" on public.commitment_evidence;
create policy "members add commitment evidence" on public.commitment_evidence
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "members add commitment outcomes" on public.commitment_outcomes;
create policy "members add commitment outcomes" on public.commitment_outcomes
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "members create commitments" on public.commitments;
create policy "members create commitments" on public.commitments
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "members create communications" on public.communications;
create policy "members create communications" on public.communications
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and (created_by is null or created_by=(select auth.uid()))
);

drop policy if exists "members append events" on public.events;
create policy "members append events" on public.events
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and actor_user_id=(select auth.uid())
);

drop policy if exists "members create intelligence conversations" on public.intelligence_conversations;
create policy "members create intelligence conversations" on public.intelligence_conversations
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "manual_payment_requests_owner_read" on public.manual_payment_requests;
create policy "manual_payment_requests_owner_read" on public.manual_payment_requests
for select to authenticated using (
  exists (
    select 1 from public.organization_members m
    where m.organization_id=manual_payment_requests.organization_id
      and m.user_id=(select auth.uid())
      and m.role=any(array['owner','admin']::text[])
  )
);

drop policy if exists "members add operational asset verifications" on public.operational_asset_verifications;
create policy "members add operational asset verifications" on public.operational_asset_verifications
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
  and exists (
    select 1 from public.operational_assets a
    where a.id=operational_asset_verifications.asset_id
      and a.organization_id=operational_asset_verifications.organization_id
  )
);

drop policy if exists "members read membership" on public.organization_members;
create policy "members read membership" on public.organization_members
for select to public using (
  private.is_org_member(organization_id)
  or user_id=(select auth.uid())
);

drop policy if exists "users submit payment requests" on public.payment_verifications;
create policy "users submit payment requests" on public.payment_verifications
for insert to public with check (
  private.is_org_member(organization_id)
  and submitted_by=(select auth.uid())
  and status='pending'
);

drop policy if exists "members submit recommendation feedback" on public.recommendation_feedback;
create policy "members submit recommendation feedback" on public.recommendation_feedback
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "members record recommendation outcomes" on public.recommendation_outcomes;
create policy "members record recommendation outcomes" on public.recommendation_outcomes
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "users read own profile" on public.users;
create policy "users read own profile" on public.users
for select to public using (id=(select auth.uid()));

drop policy if exists "users update own profile" on public.users;
create policy "users update own profile" on public.users
for update to public
using (id=(select auth.uid()))
with check (id=(select auth.uid()));

drop policy if exists "members submit work feedback" on public.work_feedback;
create policy "members submit work feedback" on public.work_feedback
for insert to authenticated with check (
  private.is_org_editor(organization_id)
  and created_by=(select auth.uid())
);

drop policy if exists "workspace_invitations_member_read" on public.workspace_invitations;
create policy "workspace_invitations_member_read" on public.workspace_invitations
for select to authenticated using (
  exists (
    select 1 from public.organization_members m
    where m.organization_id=workspace_invitations.organization_id
      and m.user_id=(select auth.uid())
  )
);

-- The ALL policies overlapped with member-read policies for SELECT.
-- Split administrative write privileges from the shared read policy.
drop policy if exists "admins manage integration connections" on public.integration_connections;
create policy "admins create integration connections" on public.integration_connections
for insert to authenticated with check (private.is_org_admin(organization_id));
create policy "admins update integration connections" on public.integration_connections
for update to authenticated using (private.is_org_admin(organization_id))
with check (private.is_org_admin(organization_id));
create policy "admins delete integration connections" on public.integration_connections
for delete to authenticated using (private.is_org_admin(organization_id));

drop policy if exists "admins manage settings" on public.organization_settings;
create policy "admins create settings" on public.organization_settings
for insert to authenticated with check (private.is_org_admin(organization_id));
create policy "admins update settings" on public.organization_settings
for update to authenticated using (private.is_org_admin(organization_id))
with check (private.is_org_admin(organization_id));
create policy "admins delete settings" on public.organization_settings
for delete to authenticated using (private.is_org_admin(organization_id));

-- Both UPDATE policies had identical editor predicates. Keep one; column grants
-- continue to distinguish content edits from verification metadata.
drop policy if exists "members update operational asset verification fields" on public.operational_assets;

-- Keep one copy of the identical organization/published_at index.
drop index if exists public.operations_feed_org_published_idx;
