-- Cover the user foreign keys added by the Aurelis control plane.
create index if not exists aurelis_control_policies_updated_by_idx
  on public.aurelis_control_policies(updated_by);
create index if not exists aurelis_action_proposals_created_by_idx
  on public.aurelis_action_proposals(created_by);
create index if not exists aurelis_control_events_actor_user_id_idx
  on public.aurelis_control_events(actor_user_id);
