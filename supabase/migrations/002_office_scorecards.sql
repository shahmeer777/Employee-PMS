begin;

create table public.office_scorecards (
  id text primary key,
  payload jsonb not null,
  position integer not null check (position >= 0),
  employee_id text generated always as (payload->>'employeeId') stored not null
    references public.employees(id) deferrable initially deferred,
  cycle_id text generated always as (payload->>'cycleId') stored not null
    references public.performance_cycles(id) deferrable initially deferred,
  unique(employee_id, cycle_id),
  check (payload ? 'id' and payload->>'id' = id)
);
alter table public.office_scorecards enable row level security;
revoke all on public.office_scorecards from public, anon, authenticated;
grant select, insert, update, delete on public.office_scorecards to service_role;

create function public.pms_snapshot_v2() returns jsonb language sql stable set search_path='' as $$
  select jsonb_set(public.pms_snapshot(), '{data,officeCases}', coalesce(
    (select jsonb_agg(payload order by position,id) from public.office_scorecards), '[]'::jsonb))
$$;

create function public.pms_commit_v2(expected bigint, changes jsonb, removals jsonb)
returns boolean language plpgsql set search_path='' as $$
begin
  if not public.pms_commit(expected,
    coalesce((select jsonb_agg(v order by ord) from jsonb_array_elements(changes) with ordinality x(v,ord) where v->>'module' <> 'officeCases'),'[]'::jsonb),
    coalesce((select jsonb_agg(v order by ord) from jsonb_array_elements(removals) with ordinality x(v,ord) where v->>'module' <> 'officeCases'),'[]'::jsonb)
  ) then return false; end if;

  delete from public.office_scorecards s using jsonb_to_recordset(removals) x(module text,id text)
    where x.module='officeCases' and s.id=x.id;
  insert into public.office_scorecards(id,payload,position)
    select x.id,x.payload,x.position from jsonb_to_recordset(changes) x(module text,id text,payload jsonb,position integer)
    where x.module='officeCases'
    on conflict(id) do update set payload=excluded.payload,position=excluded.position;
  return true;
end $$;
revoke all on function public.pms_commit_v2(bigint,jsonb,jsonb),public.pms_snapshot_v2() from public,anon,authenticated;
grant execute on function public.pms_commit_v2(bigint,jsonb,jsonb),public.pms_snapshot_v2() to service_role;
commit;
