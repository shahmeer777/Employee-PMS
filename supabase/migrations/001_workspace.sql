-- Apply once to a Supabase PostgreSQL database. The server authorizes the signed-in
-- identity and calls these invoker-rights RPCs with its private service-role key.
-- Direct client access is denied by grants and default-deny row level security.
begin;

create table public.pms_revision (
  id boolean primary key default true check (id),
  version bigint not null default 0
);
insert into public.pms_revision default values;

create function public.pms_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  if to_jsonb(old) - 'position' is distinct from to_jsonb(new) - 'position' then
    new.updated_at := statement_timestamp();
  end if;
  return new;
end $$;

create table public.salary_grades (
  id text primary key,
  "name" text not null,
  "minimum" numeric not null check (minimum >= 0),
  "maximum" numeric not null check (maximum >= minimum),
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.departments (
  id text primary key,
  "name" text not null,
  "headId" text,
  "objectives" text,
  "description" text,
  "budget" numeric check (budget >= 0),
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.designations (
  id text primary key,
  "name" text not null,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "description" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.employees (
  id text primary key,
  "name" text not null,
  "email" text not null,
  "phone" text,
  "avatar" text,
  "gender" text,
  "birthDate" date,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "designationId" text not null references public.designations(id) deferrable initially deferred,
  "employmentType" text,
  "joiningDate" date,
  "status" text not null,
  "salary" numeric check (salary >= 0),
  "gradeId" text references public.salary_grades(id) deferrable initially deferred,
  "location" text,
  "score" numeric,
  "rating" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.reporting_relationships (
  "id" text not null references public.employees(id) on delete cascade deferrable initially deferred primary key,
  "managerId" text references public.employees(id) deferrable initially deferred,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("managerId" is distinct from id)
);

create table public.profiles (
  id text primary key,
  "name" text not null,
  "email" text not null,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "authId" uuid references auth.users(id) on delete set null,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.user_roles (
  "id" text not null references public.profiles(id) on delete cascade deferrable initially deferred primary key,
  "role" text not null check (role in ('Super Administrator','HR Administrator','Department Manager','Line Manager','Employee')),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.kra_definitions (
  id text primary key,
  "name" text not null,
  "description" text,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "designationId" text references public.designations(id) deferrable initially deferred,
  "criteria" text,
  "outcome" text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.employee_kras (
  id text primary key,
  "definition_id" text not null references public.kra_definitions(id) deferrable initially deferred,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "weight" numeric check (weight between 0 and 100),
  "period" text,
  "status" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.kpi_definitions (
  id text primary key,
  "name" text not null,
  "description" text,
  "unit" text,
  "direction" text not null check (direction in ('Higher','Lower')),
  "frequency" text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.employee_kpis (
  id text primary key,
  "definition_id" text not null references public.kpi_definitions(id) deferrable initially deferred,
  "kraId" text not null references public.employee_kras(id) deferrable initially deferred,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "target" numeric not null check (target > 0),
  "actual" numeric check (actual >= 0),
  "cap" numeric check (cap >= 0),
  "achievement" numeric,
  "uncappedAchievement" numeric,
  "weight" numeric check (weight between 0 and 100),
  "startDate" date,
  "endDate" date,
  "status" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("endDate" >= "startDate")
);

create table public.kpi_progress (
  "parent_id" text not null references public.employee_kpis(id) on delete cascade deferrable initially deferred,
  "ordinal" integer not null check (ordinal >= 0),
  "date" timestamptz not null,
  "value" numeric not null,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  primary key (parent_id,ordinal)
);

create table public.objectives (
  id text primary key,
  "name" text not null,
  "description" text,
  "employeeId" text references public.employees(id) deferrable initially deferred,
  "departmentId" text references public.departments(id) deferrable initially deferred,
  "scope" text not null check (scope in ('Individual','Department','Organization')),
  "completion" numeric check (completion between 0 and 100),
  "startDate" date,
  "dueDate" date,
  "status" text,
  "priority" text,
  "managerComments" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("dueDate" >= "startDate")
);

create table public.key_results (
  "parent_id" text not null references public.objectives(id) on delete cascade deferrable initially deferred,
  "ordinal" integer not null check (ordinal >= 0),
  "name" text not null,
  "target" numeric not null check (target > 0),
  "current" numeric not null check (current >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  primary key (parent_id,ordinal)
);

create table public.okr_progress (
  "parent_id" text not null references public.objectives(id) on delete cascade deferrable initially deferred,
  "ordinal" integer not null check (ordinal >= 0),
  "date" timestamptz not null,
  "value" numeric not null,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  primary key (parent_id,ordinal)
);

create table public.performance_cycles (
  id text primary key,
  "name" text not null,
  "startDate" date not null,
  "endDate" date not null,
  "frequency" text not null,
  "status" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("endDate" >= "startDate")
);

create table public.performance_evaluations (
  id text primary key,
  "name" text not null,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "cycleId" text not null references public.performance_cycles(id) deferrable initially deferred,
  "date" date not null,
  "kpiScore" numeric check ("kpiScore" between 0 and 100),
  "okrScore" numeric check ("okrScore" between 0 and 100),
  "behaviorScore" numeric check ("behaviorScore" between 0 and 100),
  "kpiWeight" numeric not null,
  "okrWeight" numeric not null,
  "behaviorWeight" numeric not null,
  "score" numeric check (score between 0 and 100),
  "rating" text,
  "status" text not null check (status in ('Draft','Manager Review','Department Approval','HR Approval','Finalized')),
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("kpiWeight" + "okrWeight" + "behaviorWeight" = 100),
  check (status <> 'Finalized' or score is not null)
);

create table public.performance_feedback (
  "id" text not null references public.performance_evaluations(id) on delete cascade deferrable initially deferred primary key,
  "managerFeedback" text,
  "employeeComments" text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.behavioral_assessments (
  id text primary key,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "date" date not null,
  "scaleMax" integer not null check ("scaleMax" between 2 and 10),
  "comments" text,
  "evidence" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.competency_ratings (
  "parent_id" text not null references public.behavioral_assessments(id) on delete cascade deferrable initially deferred,
  "competency" text not null check (competency in ('communication','teamwork','leadership','problemSolving','accountability','adaptability','timeManagement','professionalism')),
  "value" integer not null check (value between 1 and 10),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  primary key (parent_id,competency)
);

create table public.performance_improvement_plans (
  id text primary key,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "managerId" text references public.employees(id) deferrable initially deferred,
  "concerns" text not null,
  "objectives" text not null,
  "outcomes" text,
  "actionPlan" text,
  "startDate" date not null,
  "reviewDate" date not null,
  "progress" numeric check (progress between 0 and 100),
  "status" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("reviewDate" >= "startDate")
);

create table public.compensation_records (
  id text primary key,
  "employeeId" text not null references public.employees(id) deferrable initially deferred,
  "departmentId" text not null references public.departments(id) deferrable initially deferred,
  "date" date not null,
  "previousSalary" numeric not null check ("previousSalary" >= 0),
  "proposedSalary" numeric not null check ("proposedSalary" >= 0),
  "increment" numeric,
  "bonus" numeric check (bonus >= 0),
  "status" text not null check (status in ('Recommended','Approved')),
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.notifications (
  id text primary key,
  "employeeId" text references public.employees(id) deferrable initially deferred,
  "departmentId" text references public.departments(id) deferrable initially deferred,
  "name" text not null,
  "description" text,
  "date" date,
  "read" boolean default false,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.audit_logs (
  id text primary key,
  "name" text not null,
  "actor" text not null,
  "action" text not null,
  "entity" text not null,
  "entityId" text,
  "date" timestamptz not null,
  "changes" text,
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp()
);

create table public.organization_settings (
  id text primary key,
  "name" text not null,
  "kpiWeight" numeric not null check ("kpiWeight" between 0 and 100),
  "okrWeight" numeric not null check ("okrWeight" between 0 and 100),
  "behaviorWeight" numeric not null check ("behaviorWeight" between 0 and 100),
  "scaleMax" integer not null check ("scaleMax" between 2 and 10),
  position integer not null check (position >= 0),
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  check ("kpiWeight" + "okrWeight" + "behaviorWeight" = 100)
);

alter table public.departments add constraint department_head_fk
  foreign key ("headId") references public.employees(id) deferrable initially deferred;
create unique index profiles_email on public.profiles(lower(email));
create unique index employees_email on public.employees(lower(email));
create index departments_head on public.departments("headId");
create index designations_departmentid on public.designations("departmentId");
create index employees_departmentid on public.employees("departmentId");
create index employees_designationid on public.employees("designationId");
create index employees_gradeid on public.employees("gradeId");
create index reporting_relationships_managerid on public.reporting_relationships("managerId");
create index profiles_employeeid on public.profiles("employeeId");
create index kra_definitions_departmentid on public.kra_definitions("departmentId");
create index kra_definitions_designationid on public.kra_definitions("designationId");
create index employee_kras_definition_id on public.employee_kras("definition_id");
create index employee_kras_employeeid on public.employee_kras("employeeId");
create index employee_kpis_definition_id on public.employee_kpis("definition_id");
create index employee_kpis_kraid on public.employee_kpis("kraId");
create index employee_kpis_employeeid on public.employee_kpis("employeeId");
create index employee_kpis_departmentid on public.employee_kpis("departmentId");
create index objectives_employeeid on public.objectives("employeeId");
create index objectives_departmentid on public.objectives("departmentId");
create index performance_evaluations_employeeid on public.performance_evaluations("employeeId");
create index performance_evaluations_departmentid on public.performance_evaluations("departmentId");
create index performance_evaluations_cycleid on public.performance_evaluations("cycleId");
create index behavioral_assessments_employeeid on public.behavioral_assessments("employeeId");
create index behavioral_assessments_departmentid on public.behavioral_assessments("departmentId");
create index performance_improvement_plans_employeeid on public.performance_improvement_plans("employeeId");
create index performance_improvement_plans_departmentid on public.performance_improvement_plans("departmentId");
create index performance_improvement_plans_managerid on public.performance_improvement_plans("managerId");
create index compensation_records_employeeid on public.compensation_records("employeeId");
create index compensation_records_departmentid on public.compensation_records("departmentId");
create index notifications_employeeid on public.notifications("employeeId");
create index notifications_departmentid on public.notifications("departmentId");
create index evaluation_dates on public.performance_evaluations(date, status);
create index review_compensation_year on public.compensation_records("employeeId", date desc);
create index audit_by_entity on public.audit_logs(entity, "entityId", date desc);

-- Keep calculated appraisal snapshots and historical component weights as submitted.
-- Arrays are reconstructed from relational child rows in their original order.
create function public.pms_fields(value jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select value - array['created_at','updated_at','position','parent_id','ordinal','definition_id']::text[];
$$;
create view public.pms_projection with (security_invoker=true) as
select 'grades'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.salary_grades r
union all
select 'departments'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.departments r
union all
select 'designations'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.designations r
union all
select 'employees'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || coalesce(public.pms_fields(to_jsonb(extra)) - 'id','{}'::jsonb) as payload
from public.employees r left join public.reporting_relationships extra on extra.id = r.id
union all
select 'users'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || coalesce(public.pms_fields(to_jsonb(extra)) - 'id','{}'::jsonb) as payload
from public.profiles r left join public.user_roles extra on extra.id = r.id
union all
select 'kras'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || (public.pms_fields(to_jsonb(definition)) - 'id') as payload
from public.employee_kras r join public.kra_definitions definition on definition.id = r.definition_id
union all
select 'kpis'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || (public.pms_fields(to_jsonb(definition)) - 'id') || jsonb_build_object('history',coalesce((select jsonb_agg(public.pms_fields(to_jsonb(child)) order by child.ordinal) from public.kpi_progress child where child.parent_id=r.id),'[]'::jsonb)) as payload
from public.employee_kpis r join public.kpi_definitions definition on definition.id = r.definition_id
union all
select 'okrs'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || jsonb_build_object('keyResults',coalesce((select jsonb_agg(public.pms_fields(to_jsonb(child)) order by child.ordinal) from public.key_results child where child.parent_id=r.id),'[]'::jsonb)) || jsonb_build_object('history',coalesce((select jsonb_agg(public.pms_fields(to_jsonb(child)) order by child.ordinal) from public.okr_progress child where child.parent_id=r.id),'[]'::jsonb)) as payload
from public.objectives r
union all
select 'cycles'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.performance_cycles r
union all
select 'reviews'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || coalesce(public.pms_fields(to_jsonb(extra)) - 'id','{}'::jsonb) as payload
from public.performance_evaluations r left join public.performance_feedback extra on extra.id = r.id
union all
select 'assessments'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) || coalesce((select jsonb_object_agg(c.competency,c.value) from public.competency_ratings c where c.parent_id=r.id),'{}'::jsonb) as payload
from public.behavioral_assessments r
union all
select 'pips'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.performance_improvement_plans r
union all
select 'compensation'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.compensation_records r
union all
select 'notifications'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.notifications r
union all
select 'audit'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.audit_logs r
union all
select 'settings'::text as module, r.id, r.position,
  public.pms_fields(to_jsonb(r)) as payload
from public.organization_settings r;

create function public.pms_snapshot() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('version',v.version,'data',coalesce((
    select jsonb_object_agg(s.module,s.rows) from (
      select module,jsonb_agg(payload order by position,id) as rows
      from public.pms_projection group by module
    ) s),'{}'::jsonb))
  from public.pms_revision v where id;
$$;

-- The version check and all parent rows, children, audits, and order changes share
-- one database transaction. Deferred keys support cyclic manager/head references.
create function public.pms_commit(expected bigint, changes jsonb, removals jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare
  change record;
  payload jsonb;
  definition_id text;
begin
  update public.pms_revision set version=version+1 where id and version=expected;
  if not found then return false; end if;

  for change in select * from jsonb_to_recordset(removals) x(module text,id text) loop
    case change.module
      when 'grades' then delete from public.salary_grades where id=change.id;
      when 'departments' then delete from public.departments where id=change.id;
      when 'designations' then delete from public.designations where id=change.id;
      when 'employees' then delete from public.employees where id=change.id;
      when 'users' then delete from public.profiles where id=change.id;
      when 'kras' then delete from public.employee_kras where id=change.id;
      when 'kpis' then delete from public.employee_kpis where id=change.id;
      when 'okrs' then delete from public.objectives where id=change.id;
      when 'cycles' then delete from public.performance_cycles where id=change.id;
      when 'reviews' then delete from public.performance_evaluations where id=change.id;
      when 'assessments' then delete from public.behavioral_assessments where id=change.id;
      when 'pips' then delete from public.performance_improvement_plans where id=change.id;
      when 'compensation' then delete from public.compensation_records where id=change.id;
      when 'notifications' then delete from public.notifications where id=change.id;
      when 'audit' then raise exception 'Audit records cannot be removed';
      when 'settings' then delete from public.organization_settings where id=change.id;
      else raise exception 'Unknown module %', change.module;
    end case;
  end loop;

  for change in select * from jsonb_to_recordset(changes) x(module text,id text,payload jsonb,position integer) loop
    if change.id is null or change.id is distinct from change.payload->>'id' then
      raise exception 'Record identifier mismatch';
    end if;
    payload := change.payload || jsonb_build_object('position',change.position);
    case change.module
      when 'grades' then
        insert into public.salary_grades ("id", "name", "minimum", "maximum", "position")
          select r."id", r."name", r."minimum", r."maximum", r."position"
          from jsonb_populate_record(null::public.salary_grades, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "minimum"=excluded."minimum", "maximum"=excluded."maximum", "position"=excluded."position";
      when 'departments' then
        insert into public.departments ("id", "name", "headId", "objectives", "description", "budget", "position")
          select r."id", r."name", r."headId", r."objectives", r."description", r."budget", r."position"
          from jsonb_populate_record(null::public.departments, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "headId"=excluded."headId", "objectives"=excluded."objectives", "description"=excluded."description", "budget"=excluded."budget", "position"=excluded."position";
      when 'designations' then
        insert into public.designations ("id", "name", "departmentId", "description", "position")
          select r."id", r."name", r."departmentId", r."description", r."position"
          from jsonb_populate_record(null::public.designations, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "departmentId"=excluded."departmentId", "description"=excluded."description", "position"=excluded."position";
      when 'employees' then
        insert into public.employees ("id", "name", "email", "phone", "avatar", "gender", "birthDate", "departmentId", "designationId", "employmentType", "joiningDate", "status", "salary", "gradeId", "location", "score", "rating", "position")
          select r."id", r."name", r."email", r."phone", r."avatar", r."gender", r."birthDate", r."departmentId", r."designationId", r."employmentType", r."joiningDate", r."status", r."salary", r."gradeId", r."location", r."score", r."rating", r."position"
          from jsonb_populate_record(null::public.employees, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "email"=excluded."email", "phone"=excluded."phone", "avatar"=excluded."avatar", "gender"=excluded."gender", "birthDate"=excluded."birthDate", "departmentId"=excluded."departmentId", "designationId"=excluded."designationId", "employmentType"=excluded."employmentType", "joiningDate"=excluded."joiningDate", "status"=excluded."status", "salary"=excluded."salary", "gradeId"=excluded."gradeId", "location"=excluded."location", "score"=excluded."score", "rating"=excluded."rating", "position"=excluded."position";
        insert into public.reporting_relationships ("id", "managerId")
          select r."id", r."managerId"
          from jsonb_populate_record(null::public.reporting_relationships, payload) r
          on conflict (id) do update set
            "managerId"=excluded."managerId";
      when 'users' then
        insert into public.profiles ("id", "name", "email", "employeeId", "authId", "position")
          select r."id", r."name", r."email", r."employeeId", r."authId", r."position"
          from jsonb_populate_record(null::public.profiles, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "email"=excluded."email", "employeeId"=excluded."employeeId", "authId"=excluded."authId", "position"=excluded."position";
        insert into public.user_roles ("id", "role")
          select r."id", r."role"
          from jsonb_populate_record(null::public.user_roles, payload) r
          on conflict (id) do update set
            "role"=excluded."role";
      when 'kras' then
        definition_id := md5(jsonb_build_array(payload->'name', payload->'description', payload->'departmentId', payload->'designationId', payload->'criteria', payload->'outcome')::text);
        insert into public.kra_definitions ("id", "name", "description", "departmentId", "designationId", "criteria", "outcome")
          select r."id", r."name", r."description", r."departmentId", r."designationId", r."criteria", r."outcome"
          from jsonb_populate_record(null::public.kra_definitions, payload || jsonb_build_object('id',definition_id)) r
          on conflict (id) do nothing;
        payload := payload || jsonb_build_object('definition_id',definition_id);
        insert into public.employee_kras ("id", "definition_id", "employeeId", "weight", "period", "status", "position")
          select r."id", r."definition_id", r."employeeId", r."weight", r."period", r."status", r."position"
          from jsonb_populate_record(null::public.employee_kras, payload) r
          on conflict (id) do update set
            "definition_id"=excluded."definition_id", "employeeId"=excluded."employeeId", "weight"=excluded."weight", "period"=excluded."period", "status"=excluded."status", "position"=excluded."position";
      when 'kpis' then
        definition_id := md5(jsonb_build_array(payload->'name', payload->'description', payload->'unit', payload->'direction', payload->'frequency')::text);
        insert into public.kpi_definitions ("id", "name", "description", "unit", "direction", "frequency")
          select r."id", r."name", r."description", r."unit", r."direction", r."frequency"
          from jsonb_populate_record(null::public.kpi_definitions, payload || jsonb_build_object('id',definition_id)) r
          on conflict (id) do nothing;
        payload := payload || jsonb_build_object('definition_id',definition_id);
        insert into public.employee_kpis ("id", "definition_id", "kraId", "employeeId", "departmentId", "target", "actual", "cap", "achievement", "uncappedAchievement", "weight", "startDate", "endDate", "status", "position")
          select r."id", r."definition_id", r."kraId", r."employeeId", r."departmentId", r."target", r."actual", r."cap", r."achievement", r."uncappedAchievement", r."weight", r."startDate", r."endDate", r."status", r."position"
          from jsonb_populate_record(null::public.employee_kpis, payload) r
          on conflict (id) do update set
            "definition_id"=excluded."definition_id", "kraId"=excluded."kraId", "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "target"=excluded."target", "actual"=excluded."actual", "cap"=excluded."cap", "achievement"=excluded."achievement", "uncappedAchievement"=excluded."uncappedAchievement", "weight"=excluded."weight", "startDate"=excluded."startDate", "endDate"=excluded."endDate", "status"=excluded."status", "position"=excluded."position";
        delete from public.kpi_progress where parent_id=change.id
          and ordinal>=jsonb_array_length(coalesce(payload->'history','[]'::jsonb));
        insert into public.kpi_progress (parent_id,ordinal,"date","value")
          select change.id,(items.num-1)::integer,v."date",v."value"
          from jsonb_array_elements(coalesce(payload->'history','[]'::jsonb)) with ordinality items(item,num)
          cross join lateral jsonb_populate_record(null::public.kpi_progress,items.item) v
          on conflict (parent_id,ordinal) do update set "date"=excluded."date", "value"=excluded."value";
      when 'okrs' then
        insert into public.objectives ("id", "name", "description", "employeeId", "departmentId", "scope", "completion", "startDate", "dueDate", "status", "priority", "managerComments", "position")
          select r."id", r."name", r."description", r."employeeId", r."departmentId", r."scope", r."completion", r."startDate", r."dueDate", r."status", r."priority", r."managerComments", r."position"
          from jsonb_populate_record(null::public.objectives, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "description"=excluded."description", "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "scope"=excluded."scope", "completion"=excluded."completion", "startDate"=excluded."startDate", "dueDate"=excluded."dueDate", "status"=excluded."status", "priority"=excluded."priority", "managerComments"=excluded."managerComments", "position"=excluded."position";
        delete from public.key_results where parent_id=change.id
          and ordinal>=jsonb_array_length(coalesce(payload->'keyResults','[]'::jsonb));
        insert into public.key_results (parent_id,ordinal,"name","target","current")
          select change.id,(items.num-1)::integer,v."name",v."target",v."current"
          from jsonb_array_elements(coalesce(payload->'keyResults','[]'::jsonb)) with ordinality items(item,num)
          cross join lateral jsonb_populate_record(null::public.key_results,items.item) v
          on conflict (parent_id,ordinal) do update set "name"=excluded."name", "target"=excluded."target", "current"=excluded."current";
        delete from public.okr_progress where parent_id=change.id
          and ordinal>=jsonb_array_length(coalesce(payload->'history','[]'::jsonb));
        insert into public.okr_progress (parent_id,ordinal,"date","value")
          select change.id,(items.num-1)::integer,v."date",v."value"
          from jsonb_array_elements(coalesce(payload->'history','[]'::jsonb)) with ordinality items(item,num)
          cross join lateral jsonb_populate_record(null::public.okr_progress,items.item) v
          on conflict (parent_id,ordinal) do update set "date"=excluded."date", "value"=excluded."value";
      when 'cycles' then
        insert into public.performance_cycles ("id", "name", "startDate", "endDate", "frequency", "status", "position")
          select r."id", r."name", r."startDate", r."endDate", r."frequency", r."status", r."position"
          from jsonb_populate_record(null::public.performance_cycles, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "startDate"=excluded."startDate", "endDate"=excluded."endDate", "frequency"=excluded."frequency", "status"=excluded."status", "position"=excluded."position";
      when 'reviews' then
        insert into public.performance_evaluations ("id", "name", "employeeId", "departmentId", "cycleId", "date", "kpiScore", "okrScore", "behaviorScore", "kpiWeight", "okrWeight", "behaviorWeight", "score", "rating", "status", "position")
          select r."id", r."name", r."employeeId", r."departmentId", r."cycleId", r."date", r."kpiScore", r."okrScore", r."behaviorScore", r."kpiWeight", r."okrWeight", r."behaviorWeight", r."score", r."rating", r."status", r."position"
          from jsonb_populate_record(null::public.performance_evaluations, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "cycleId"=excluded."cycleId", "date"=excluded."date", "kpiScore"=excluded."kpiScore", "okrScore"=excluded."okrScore", "behaviorScore"=excluded."behaviorScore", "kpiWeight"=excluded."kpiWeight", "okrWeight"=excluded."okrWeight", "behaviorWeight"=excluded."behaviorWeight", "score"=excluded."score", "rating"=excluded."rating", "status"=excluded."status", "position"=excluded."position";
        insert into public.performance_feedback ("id", "managerFeedback", "employeeComments")
          select r."id", r."managerFeedback", r."employeeComments"
          from jsonb_populate_record(null::public.performance_feedback, payload) r
          on conflict (id) do update set
            "managerFeedback"=excluded."managerFeedback", "employeeComments"=excluded."employeeComments";
      when 'assessments' then
        insert into public.behavioral_assessments ("id", "employeeId", "departmentId", "date", "scaleMax", "comments", "evidence", "position")
          select r."id", r."employeeId", r."departmentId", r."date", r."scaleMax", r."comments", r."evidence", r."position"
          from jsonb_populate_record(null::public.behavioral_assessments, payload) r
          on conflict (id) do update set
            "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "date"=excluded."date", "scaleMax"=excluded."scaleMax", "comments"=excluded."comments", "evidence"=excluded."evidence", "position"=excluded."position";
        delete from public.competency_ratings where parent_id=change.id and (payload->>competency) is null;
        insert into public.competency_ratings(parent_id,competency,value)
          select change.id,c,(payload->>c)::integer from unnest(array['communication','teamwork','leadership','problemSolving','accountability','adaptability','timeManagement','professionalism']) c
          where payload->>c is not null
          on conflict(parent_id,competency) do update set value=excluded.value;
      when 'pips' then
        insert into public.performance_improvement_plans ("id", "employeeId", "departmentId", "managerId", "concerns", "objectives", "outcomes", "actionPlan", "startDate", "reviewDate", "progress", "status", "position")
          select r."id", r."employeeId", r."departmentId", r."managerId", r."concerns", r."objectives", r."outcomes", r."actionPlan", r."startDate", r."reviewDate", r."progress", r."status", r."position"
          from jsonb_populate_record(null::public.performance_improvement_plans, payload) r
          on conflict (id) do update set
            "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "managerId"=excluded."managerId", "concerns"=excluded."concerns", "objectives"=excluded."objectives", "outcomes"=excluded."outcomes", "actionPlan"=excluded."actionPlan", "startDate"=excluded."startDate", "reviewDate"=excluded."reviewDate", "progress"=excluded."progress", "status"=excluded."status", "position"=excluded."position";
      when 'compensation' then
        insert into public.compensation_records ("id", "employeeId", "departmentId", "date", "previousSalary", "proposedSalary", "increment", "bonus", "status", "position")
          select r."id", r."employeeId", r."departmentId", r."date", r."previousSalary", r."proposedSalary", r."increment", r."bonus", r."status", r."position"
          from jsonb_populate_record(null::public.compensation_records, payload) r
          on conflict (id) do update set
            "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "date"=excluded."date", "previousSalary"=excluded."previousSalary", "proposedSalary"=excluded."proposedSalary", "increment"=excluded."increment", "bonus"=excluded."bonus", "status"=excluded."status", "position"=excluded."position";
      when 'notifications' then
        insert into public.notifications ("id", "employeeId", "departmentId", "name", "description", "date", "read", "position")
          select r."id", r."employeeId", r."departmentId", r."name", r."description", r."date", r."read", r."position"
          from jsonb_populate_record(null::public.notifications, payload) r
          on conflict (id) do update set
            "employeeId"=excluded."employeeId", "departmentId"=excluded."departmentId", "name"=excluded."name", "description"=excluded."description", "date"=excluded."date", "read"=excluded."read", "position"=excluded."position";
      when 'audit' then
        if exists (select 1 from public.audit_logs a where a.id=change.id) then
          if exists (select 1 from public.audit_logs a,
            jsonb_populate_record(null::public.audit_logs,payload) incoming
            where a.id=change.id and public.pms_fields(to_jsonb(a)) is distinct from public.pms_fields(to_jsonb(incoming))) then
            raise exception 'Audit record content cannot be modified';
          end if;
          update public.audit_logs set position=change.position where id=change.id;
        else
        insert into public.audit_logs ("id", "name", "actor", "action", "entity", "entityId", "date", "changes", "position")
          select r."id", r."name", r."actor", r."action", r."entity", r."entityId", r."date", r."changes", r."position"
          from jsonb_populate_record(null::public.audit_logs, payload) r
          on conflict (id) do nothing;
        end if;
      when 'settings' then
        insert into public.organization_settings ("id", "name", "kpiWeight", "okrWeight", "behaviorWeight", "scaleMax", "position")
          select r."id", r."name", r."kpiWeight", r."okrWeight", r."behaviorWeight", r."scaleMax", r."position"
          from jsonb_populate_record(null::public.organization_settings, payload) r
          on conflict (id) do update set
            "name"=excluded."name", "kpiWeight"=excluded."kpiWeight", "okrWeight"=excluded."okrWeight", "behaviorWeight"=excluded."behaviorWeight", "scaleMax"=excluded."scaleMax", "position"=excluded."position";
      else raise exception 'Unknown module %',change.module;
    end case;
  end loop;
  delete from public.kpi_definitions d where not exists (select 1 from public.employee_kpis k where k.definition_id=d.id);
  delete from public.kra_definitions d where not exists (select 1 from public.employee_kras k where k.definition_id=d.id);
  return true;
end $$;

-- Supabase service_role bypasses RLS. All end-user roles use the API's row/field
-- authorization, which also protects individual salary figures and audit details.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['pms_revision','salary_grades','departments','designations','employees','reporting_relationships','profiles','user_roles','kra_definitions','employee_kras','kpi_definitions','employee_kpis','kpi_progress','objectives','key_results','okr_progress','performance_cycles','performance_evaluations','performance_feedback','behavioral_assessments','competency_ratings','performance_improvement_plans','compensation_records','notifications','audit_logs','organization_settings'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on public.%I from public, anon, authenticated',table_name);
    execute format('grant select, insert, update, delete on public.%I to service_role',table_name);
    if table_name <> 'pms_revision' then
      execute format('create trigger touch_updated before update on public.%I for each row execute function public.pms_touch()',table_name);
    end if;
  end loop;
end $$;
revoke all on public.pms_projection from public, anon, authenticated;
grant select on public.pms_projection to service_role;
revoke all on function public.pms_commit(bigint,jsonb,jsonb), public.pms_snapshot(), public.pms_fields(jsonb), public.pms_touch() from public, anon, authenticated;
grant execute on function public.pms_commit(bigint,jsonb,jsonb), public.pms_snapshot(), public.pms_fields(jsonb), public.pms_touch() to service_role;
commit;
