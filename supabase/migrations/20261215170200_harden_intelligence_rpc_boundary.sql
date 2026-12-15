-- Expose authenticated RPC entry points as invoker wrappers.
-- The private helpers retain membership checks and definer authority.
alter function public.process_intelligence_signal(uuid,text,uuid) set schema private;
alter function private.process_intelligence_signal(uuid,text,uuid) rename to process_intelligence_signal_for_member;
alter function public.regenerate_operational_assets(uuid) set schema private;
alter function private.regenerate_operational_assets(uuid) rename to regenerate_operational_assets_for_member;

create function public.process_intelligence_signal(
 p_organization_id uuid,p_message text,p_conversation_id uuid default null
) returns jsonb
language sql
security invoker
set search_path=public,private
as $$
 select private.process_intelligence_signal_for_member(p_organization_id,p_message,p_conversation_id);
$$;

create function public.regenerate_operational_assets(p_organization_id uuid)
returns jsonb
language sql
security invoker
set search_path=public,private
as $$
 select private.regenerate_operational_assets_for_member(p_organization_id);
$$;

revoke all on function public.process_intelligence_signal(uuid,text,uuid) from public,anon;
revoke all on function public.regenerate_operational_assets(uuid) from public,anon;
grant execute on function public.process_intelligence_signal(uuid,text,uuid) to authenticated;
grant execute on function public.regenerate_operational_assets(uuid) to authenticated;
