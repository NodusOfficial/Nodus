-- Import a visitor-reviewed reality preview into a newly created tenant.
-- The visitor explicitly opts in before this payload is placed in sessionStorage.
-- Only structured assets and quoted excerpts are transferred; the original description is not retained.
create or replace function public.import_visitor_reality_preview(
  p_organization_id uuid,
  p_handoff_id uuid,
  p_business_type text,
  p_reality_facts jsonb,
  p_commitment_map jsonb,
  p_revenue_map jsonb,
  p_risk_register jsonb,
  p_execution_queue jsonb,
  p_missing_information jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, private
as $$
declare
  v_user uuid := auth.uid();
  v_item jsonb;
  v_quote text;
  v_title text;
  v_customer text;
  v_client_id uuid;
  v_commitment_id uuid;
  v_deadline text;
  v_deadline_at timestamptz;
  v_commitments_created integer := 0;
  v_clients_created integer := 0;
  v_assets_written integer := 0;
  v_asset record;
  v_source_refs jsonb;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not private.is_org_editor(p_organization_id) then raise exception 'Workspace editor access required'; end if;
  if p_handoff_id is null then raise exception 'A handoff identifier is required'; end if;
  if jsonb_typeof(p_reality_facts) is distinct from 'array'
    or jsonb_typeof(p_commitment_map) is distinct from 'array'
    or jsonb_typeof(p_revenue_map) is distinct from 'array'
    or jsonb_typeof(p_risk_register) is distinct from 'array'
    or jsonb_typeof(p_execution_queue) is distinct from 'array'
    or jsonb_typeof(p_missing_information) is distinct from 'array' then
    raise exception 'Reality preview payload must contain arrays';
  end if;
  if jsonb_array_length(p_reality_facts)>12 or jsonb_array_length(p_commitment_map)>12
    or jsonb_array_length(p_revenue_map)>12 or jsonb_array_length(p_risk_register)>12
    or jsonb_array_length(p_execution_queue)>12 or jsonb_array_length(p_missing_information)>20 then
    raise exception 'Reality preview payload exceeds supported limits';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_organization_id::text||':'||p_handoff_id::text,0));
  if exists(select 1 from public.operational_assets where organization_id=p_organization_id and content->>'handoff_id'=p_handoff_id::text) then
    return jsonb_build_object('imported',true,'idempotent_replay',true,'assets_written',0,'commitments_created',0,'clients_created',0);
  end if;

  for v_item in select value from jsonb_array_elements(p_reality_facts) loop
    if lower(coalesce(v_item->>'entity_type','')) in ('customer','client')
      and length(trim(coalesce(v_item->>'name',''))) between 2 and 180
      and length(trim(coalesce(v_item->>'source_quote',''))) between 8 and 2000 then
      if not exists(select 1 from public.clients where organization_id=p_organization_id and lower(name)=lower(trim(v_item->>'name'))) then
        insert into public.clients(organization_id,name,company,status,notes)
        values(p_organization_id,trim(v_item->>'name'),trim(v_item->>'name'),'active',
          'Visitor-supplied, unverified source: '||left(trim(v_item->>'source_quote'),1800));
        v_clients_created:=v_clients_created+1;
      end if;
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(p_commitment_map) loop
    v_title:=left(trim(coalesce(v_item->>'title','')),180);
    v_quote:=left(trim(coalesce(v_item->>'source_quote','')),2000);
    if length(v_title)<2 or length(v_quote)<8 then continue; end if;
    v_customer:=nullif(trim(coalesce(v_item->>'customer','')),'');
    v_client_id:=null;
    if v_customer is not null then
      select id into v_client_id from public.clients
      where organization_id=p_organization_id and lower(name)=lower(v_customer)
      order by created_at desc limit 1;
    end if;
    v_deadline:=nullif(trim(coalesce(v_item->>'deadline','')),'');
    v_deadline_at:=null;
    if v_deadline ~ '^\d{4}-\d{2}-\d{2}$'
      and to_char(to_date(v_deadline,'YYYY-MM-DD'),'YYYY-MM-DD')=v_deadline then
      v_deadline_at:=(v_deadline||' 23:59:59+00')::timestamptz;
    end if;
    insert into public.commitments(
      organization_id,client_id,title,description,why_it_exists,requested_by,owner,
      deadline,status,required_action,impact_description,created_by
    ) values(
      p_organization_id,v_client_id,v_title,v_quote,v_quote,'Visitor-provided business description',
      left(coalesce(v_item->>'owner',''),180),v_deadline_at,'active','',
      'Provisional commitment. Source supplied by visitor; independent verification is pending.',v_user
    ) returning id into v_commitment_id;
    v_commitments_created:=v_commitments_created+1;
    insert into public.commitment_evidence(
      organization_id,commitment_id,evidence_type,description,source_label,created_by
    ) values(
      p_organization_id,v_commitment_id,'supporting',v_quote,
      'Visitor-supplied description (unverified)',v_user
    );
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
    'source_type','visitor_description','source_quote',left(value->>'source_quote',2000),
    'verification_status','visitor_supplied_unverified'
  )),'[]'::jsonb) into v_source_refs
  from (
    select value from jsonb_array_elements(p_reality_facts)
    union all select value from jsonb_array_elements(p_commitment_map)
    union all select value from jsonb_array_elements(p_revenue_map)
    union all select value from jsonb_array_elements(p_risk_register)
    union all select value from jsonb_array_elements(p_execution_queue)
  ) refs where length(coalesce(value->>'source_quote',''))>=8;

  for v_asset in
    select * from (values
      ('COMMITMENT_MAP'::text,'Commitment Map'::text,jsonb_build_object('items',p_commitment_map,'status','provisional','handoff_id',p_handoff_id,'verification_status','visitor_supplied_unverified')),
      ('EXECUTION_QUEUE','Execution Queue',jsonb_build_object('items',p_execution_queue,'status','provisional','handoff_id',p_handoff_id,'verification_status','visitor_supplied_unverified')),
      ('RISK_REGISTER','Risk Register',jsonb_build_object('items',p_risk_register,'status','provisional','handoff_id',p_handoff_id,'verification_status','visitor_supplied_unverified')),
      ('OUTCOME_LEDGER','Outcome Ledger',jsonb_build_object('items','[]'::jsonb,'status','awaiting_observed_outcomes','handoff_id',p_handoff_id)),
      ('OPERATIONAL_MEMORY','Operational Memory',jsonb_build_object(
        'business_type',p_business_type,'reality_facts',p_reality_facts,'revenue_map',p_revenue_map,
        'missing_information',p_missing_information,'status','provisional','handoff_id',p_handoff_id,
        'verification_status','visitor_supplied_unverified'
      ))
    ) as assets(asset_type,title,content)
  loop
    insert into public.operational_assets(
      organization_id,asset_type,title,content,confidence,generated_by,generation_version,source_refs,created_by,updated_by
    ) values(
      p_organization_id,v_asset.asset_type,v_asset.title,v_asset.content,null,
      'visitor_reality_intake','1.0.0',v_source_refs,v_user,v_user
    )
    on conflict(organization_id,asset_type) do update set
      title=excluded.title,content=excluded.content,confidence=null,generated_by=excluded.generated_by,
      generation_version=excluded.generation_version,source_refs=excluded.source_refs,updated_by=v_user,updated_at=now();
    v_assets_written:=v_assets_written+1;
  end loop;

  insert into public.events(organization_id,actor_user_id,entity_type,entity_id,event_type,payload,idempotency_key)
  values(p_organization_id,v_user,'organization',p_organization_id,'visitor_reality_imported',
    jsonb_build_object('handoff_id',p_handoff_id,'business_type',p_business_type,
      'clients_created',v_clients_created,'commitments_created',v_commitments_created,
      'assets_written',v_assets_written,'evidence_status','visitor_supplied_unverified'),
    'visitor-reality:'||p_handoff_id::text);

  return jsonb_build_object('imported',true,'idempotent_replay',false,
    'assets_written',v_assets_written,'commitments_created',v_commitments_created,'clients_created',v_clients_created);
end;
$$;

revoke all on function public.import_visitor_reality_preview(uuid,uuid,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.import_visitor_reality_preview(uuid,uuid,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) to authenticated;
