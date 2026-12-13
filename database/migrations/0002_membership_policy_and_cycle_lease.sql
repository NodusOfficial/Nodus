create unique index if not exists one_running_cycle_per_organization on public.orchestration_cycles(organization_id) where status='running';
