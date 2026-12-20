drop policy if exists "editors delete operational source records" on public.operational_source_records;
create policy "editors delete operational source records" on public.operational_source_records for delete to authenticated using (private.is_org_editor(organization_id));
grant delete on public.operational_source_records to authenticated;
create or replace function public.replace_operational_source_records(p_organization_id uuid,p_record_type text,p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare inserted_count integer; distinct_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.is_org_editor(p_organization_id) then raise exception 'Workspace editor access required'; end if;
 if p_record_type not in('invoice','payment','contract','commitment') then raise exception 'Unsupported operational record type'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>20000 then raise exception 'Rows must be a JSON array containing at most 20,000 records'; end if;
 select count(*),count(distinct nullif(btrim(value->>'id'),'')) into inserted_count,distinct_count from jsonb_array_elements(p_rows);
 if inserted_count<>distinct_count or exists(select 1 from jsonb_array_elements(p_rows) r where nullif(btrim(r->>'id'),'') is null) then raise exception 'Every row needs a unique, non-empty id'; end if;
 delete from public.operational_source_records where organization_id=p_organization_id and record_type=p_record_type;
 insert into public.operational_source_records(organization_id,record_type,external_id,source_payload,source_updated_at,imported_by)
 select p_organization_id,p_record_type,btrim(r->>'id'),r,private.try_operational_timestamp(r->>'updated_at'),auth.uid() from jsonb_array_elements(p_rows) r;
 return jsonb_build_object('record_type',p_record_type,'records_replaced',inserted_count,'organization_id',p_organization_id);
end; $$;
revoke all on function public.replace_operational_source_records(uuid,text,jsonb) from public,anon;
grant execute on function public.replace_operational_source_records(uuid,text,jsonb) to authenticated;