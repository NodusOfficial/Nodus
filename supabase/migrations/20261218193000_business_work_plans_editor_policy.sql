-- Restrict work-plan creation to organisation editors, matching task-creation authority.
drop policy if exists "members create own business work plans" on public.business_work_plans;
create policy "members create own business work plans" on public.business_work_plans
 for insert to authenticated with check (
  private.is_org_editor(organization_id) and created_by=auth.uid()
 );
