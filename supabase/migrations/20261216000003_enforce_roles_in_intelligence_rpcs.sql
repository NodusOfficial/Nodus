-- Close the SECURITY DEFINER path around the role model: viewers may read but may not
-- submit signals, rebuild assets or start manual intelligence cycles.

create or replace function private.process_intelligence_signal_for_member(
 p_organization_id uuid,
 p_message text,
 p_conversation_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path to public,private
as $function$
declare
 v_user uuid:=auth.uid();
 v_conversation uuid;
 v_message uuid;
 v_event uuid;
 v_cycle_result jsonb;
 v_cycle uuid;
 v_asset_result jsonb;
 v_workers jsonb;
begin
 if v_user is null or not private.is_org_editor(p_organization_id) then
  raise exception 'Organization access denied';
 end if;
 if length(trim(coalesce(p_message,'')))<3 or length(p_message)>5000 then
  raise exception 'Signal must contain between 3 and 5000 characters';
 end if;
 if p_conversation_id is null then
  insert into public.intelligence_conversations(organization_id,created_by,title)
  values(p_organization_id,v_user,left(trim(p_message),90)) returning id into v_conversation;
 else
  select id into v_conversation from public.intelligence_conversations
  where id=p_conversation_id and organization_id=p_organization_id and status='open';
  if v_conversation is null then raise exception 'Conversation not found or closed'; end if;
 end if;
 insert into public.intelligence_messages(organization_id,conversation_id,user_id,role,content,metadata)
 values(p_organization_id,v_conversation,v_user,'user',trim(p_message),
  jsonb_build_object('input_type','user_signal','source','intelligence_console')) returning id into v_message;
 insert into public.events(organization_id,actor_user_id,entity_type,entity_id,event_type,payload)
 values(p_organization_id,v_user,'intelligence_conversation',v_conversation,'user_signal_captured',
  jsonb_build_object('message_id',v_message,'message',trim(p_message),'source','intelligence_console')) returning id into v_event;
 v_cycle_result:=private.run_nodus_cycle(p_organization_id,'event');
 v_cycle:=(v_cycle_result->>'cycle_id')::uuid;
 update public.orchestration_cycles set trigger_event_id=v_event
 where id=v_cycle and organization_id=p_organization_id;
 v_asset_result:=private.refresh_operational_assets(p_organization_id,v_cycle,v_event,trim(p_message));
 select coalesce(jsonb_agg(jsonb_build_object('worker',agent_name,'task_id',id,'status',status) order by created_at),'[]'::jsonb)
 into v_workers from public.agent_tasks where organization_id=p_organization_id and cycle_id=v_cycle;
 insert into public.intelligence_messages(organization_id,conversation_id,role,content,metadata)
 values(p_organization_id,v_conversation,'assistant',
  'Signal recorded. NODUS updated the organization state, ran its deterministic specialist workers, and generated five persistent operational assets. Any unverified signal remains explicitly unassessed.',
  jsonb_build_object('cycle_id',v_cycle,'workers',v_workers,'assets',v_asset_result->'assets_generated'));
 update public.intelligence_conversations set updated_at=now() where id=v_conversation;
 return jsonb_build_object('conversation_id',v_conversation,'cycle_id',v_cycle,'workers_triggered',v_workers,
  'assets_generated',v_asset_result->'assets_generated','commitments_created','[]'::jsonb,
  'signal_event_id',v_event,'status','completed');
end;
$function$;

create or replace function private.regenerate_operational_assets_for_member(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to public,private
as $function$
declare
 v_user uuid:=auth.uid();
 v_cycle_result jsonb;
 v_cycle uuid;
 v_assets jsonb;
begin
 if v_user is null or not private.is_org_editor(p_organization_id) then
  raise exception 'Organization access denied';
 end if;
 v_cycle_result:=private.run_nodus_cycle(p_organization_id,'manual');
 v_cycle:=(v_cycle_result->>'cycle_id')::uuid;
 v_assets:=private.refresh_operational_assets(p_organization_id,v_cycle,null,null);
 return jsonb_build_object('cycle_id',v_cycle,'status','completed',
  'assets_generated',v_assets->'assets_generated','source_counts',v_cycle_result->'source_counts');
end;
$function$;

create or replace function private.run_nodus_cycle_for_member(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to public,private
as $function$
begin
 if auth.uid() is null or not private.is_org_editor(p_organization_id) then
  raise exception 'Organization access denied';
 end if;
 return private.run_nodus_cycle(p_organization_id,'manual');
end;
$function$;
