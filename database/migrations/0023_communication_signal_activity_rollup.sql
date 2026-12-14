alter table public.communications drop constraint if exists communications_connection_same_org_fkey;
alter table public.communications add constraint communications_connection_same_org_fkey
 foreign key(organization_id,integration_connection_id) references public.integration_connections(organization_id,id) on delete restrict;
alter table public.external_signals drop constraint if exists external_signals_connection_same_org_fkey;
alter table public.external_signals add constraint external_signals_connection_same_org_fkey
 foreign key(organization_id,integration_connection_id) references public.integration_connections(organization_id,id) on delete restrict;

create or replace function private.bump_business_activity_from_communication()
returns trigger language plpgsql security definer set search_path=public,private
as $$
declare resolved_client_id uuid;
begin
 resolved_client_id:=coalesce(
  new.client_id,
  (select p.client_id from public.projects p where p.organization_id=new.organization_id and p.id=new.project_id),
  (select o.client_id from public.opportunities o where o.organization_id=new.organization_id and o.id=new.opportunity_id)
 );
 if resolved_client_id is not null then
  update public.clients
  set last_interaction_at=greatest(coalesce(last_interaction_at,'-infinity'::timestamptz),new.occurred_at),
      updated_at=greatest(coalesce(updated_at,'-infinity'::timestamptz),new.occurred_at)
  where organization_id=new.organization_id and id=resolved_client_id;
 end if;
 if new.opportunity_id is not null then
  update public.opportunities
  set last_activity_at=greatest(coalesce(last_activity_at,'-infinity'::timestamptz),new.occurred_at),
      updated_at=greatest(coalesce(updated_at,'-infinity'::timestamptz),new.occurred_at)
  where organization_id=new.organization_id and id=new.opportunity_id;
 end if;
 return new;
end;
$$;
drop trigger if exists communications_bump_business_activity on public.communications;
create trigger communications_bump_business_activity
 after insert or update of occurred_at,client_id,project_id,opportunity_id
 on public.communications for each row execute function private.bump_business_activity_from_communication();
revoke all on function private.bump_business_activity_from_communication() from public,anon,authenticated;
