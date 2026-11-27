begin;
alter table public.performance_evaluations add column breakdown jsonb;
-- The existing snapshot uses to_jsonb(performance_evaluations) and includes this column.
create function public.pms_commit_v3(expected bigint,changes jsonb,removals jsonb)
returns boolean language plpgsql set search_path='' as $$
begin
 if not public.pms_commit_v2(expected,changes,removals) then return false; end if;
 update public.performance_evaluations r set breakdown=x.payload->'breakdown'
 from jsonb_to_recordset(changes) x(module text,id text,payload jsonb)
 where x.module='reviews' and x.id=r.id and r.status='Finalized' and r.breakdown is null
 and jsonb_typeof(x.payload->'breakdown')='object';
 return true;
end $$;
revoke all on function public.pms_commit_v3(bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.pms_commit_v3(bigint,jsonb,jsonb) to service_role;
commit;
