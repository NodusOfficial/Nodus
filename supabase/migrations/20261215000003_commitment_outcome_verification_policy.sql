create policy "members verify commitment outcomes" on public.commitment_outcomes
  for update to authenticated
  using (private.is_org_member(organization_id))
  with check (private.is_org_member(organization_id));
grant update on public.commitment_outcomes to authenticated;
