begin;

do $migration$
declare
  current_revision bigint;
  expected_full_roster text[];
  expected_small_roster text[];
  actual_roster text[];
  keep_ids text[];
  remove_ids text[];
  removals jsonb;
begin
  -- Serialize with workspace writes, which acquire the same revision row first.
  select version into strict current_revision from public.pms_revision where id for update;

  with ranges(department, first_employee, original_count, keep_count) as (
    values (1, 1, 10, 8), (2, 11, 10, 6), (3, 21, 20, 9), (4, 41, 12, 5),
           (5, 53, 18, 8), (6, 71, 15, 6), (7, 86, 10, 5), (8, 96, 5, 3)
  ), roster as (
    select 'NX-' || lpad(number::text, 3, '0') as employee_id,
           'DEP-' || lpad(department::text, 3, '0') as department_id,
           number < first_employee + keep_count as retain
    from ranges cross join lateral generate_series(first_employee, first_employee + original_count - 1) as n(number)
  )
  select array_agg(employee_id || ':' || department_id order by employee_id),
         array_agg(employee_id || ':' || department_id order by employee_id) filter (where retain),
         array_agg(employee_id order by employee_id) filter (where retain),
         array_agg(employee_id order by employee_id) filter (where not retain)
  into expected_full_roster, expected_small_roster, keep_ids, remove_ids
  from roster;

  select array_agg(id || ':' || "departmentId" order by id) into actual_roster from public.employees;
  if actual_roster is null and current_revision = 0 then
    raise notice 'Empty workspace. Initial setup will use the 50-employee seed.';
    return;
  end if;

  if (select count(*) from public.departments) <> 8 then
    raise exception 'Expected the eight classroom departments.';
  end if;
  if actual_roster = expected_small_roster then
    raise notice 'Classroom roster already has 50 employees across eight departments.';
    return;
  end if;
  if actual_roster is distinct from expected_full_roster or exists (
    select 1 from public.employees where id = any(remove_ids)
      and email is distinct from replace(lower(name), ' ', '.') || '@engro.example'
  ) then
    raise exception 'Expected the original 100-person classroom roster or the updated 50-person roster.';
  end if;

  if exists (select 1 from public.profiles where "employeeId" = any(remove_ids))
    or exists (select 1 from public.departments where "headId" = any(remove_ids))
    or exists (select 1 from public.reporting_relationships where id = any(keep_ids) and "managerId" = any(remove_ids))
    or exists (select 1 from public.performance_improvement_plans where "employeeId" = any(keep_ids) and "managerId" = any(remove_ids))
    or exists (
      select 1 from public.office_scorecards s where s.employee_id = any(keep_ids) and (
        s.payload->>'managerId' = any(remove_ids) or exists (
          select 1 from jsonb_array_elements((s.payload->'scorecard') || (s.payload->'checkIns')) as item(value)
          where item.value->>'ownerId' = any(remove_ids)
        )
      )
    ) then
    raise exception 'A login or retained workspace record references an employee selected for removal.';
  end if;

  select jsonb_agg(jsonb_build_object('module', module, 'id', id)) into removals
  from (
    select module, id from public.pms_projection
    where (module = 'employees' and id = any(remove_ids))
       or (module in ('kras','kpis','okrs','reviews','assessments','pips','compensation','notifications')
           and payload->>'employeeId' = any(remove_ids))
    union all
    select 'officeCases', id from public.office_scorecards where employee_id = any(remove_ids)
  ) as records;

  -- The existing commit routine removes dependent performance records and bumps the revision.
  -- Attendance and reporting rows for removed employees follow their foreign-key cascades.
  if not public.pms_commit_v3(current_revision, '[]'::jsonb, removals) then
    raise exception 'Classroom roster update could not be saved.';
  end if;

  select array_agg(id || ':' || "departmentId" order by id) into actual_roster from public.employees;
  if actual_roster is distinct from expected_small_roster then
    raise exception 'Classroom roster verification did not find the expected 50 employees.';
  end if;
  raise notice 'Classroom roster verified: 50 employees across eight departments.';
end
$migration$;

set constraints all immediate;
commit;
