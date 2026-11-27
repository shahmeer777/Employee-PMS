begin;
create table public.office_attendance (
  employee_id text not null references public.employees(id) on delete cascade,
  work_date date not null check(extract(isodow from work_date) between 1 and 5),
  status text not null check(status in ('Present','Absent','Half day','Sick leave','Casual leave')),
  check_in text,
  version integer not null default 1 check(version>0),
  updated_by text,
  updated_at timestamptz not null default now(),
  primary key(employee_id,work_date),
  check(case when status in ('Present','Half day') then check_in is not null and check_in ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' else check_in is null end)
);
alter table public.office_attendance enable row level security;
revoke all on public.office_attendance from public, anon, authenticated;
grant select, insert, update, delete on public.office_attendance to service_role;

create function public.attendance_year(people text[],start_day date) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('employeeId',employee_id,'date',work_date,
   'status',status,'checkIn',check_in,'version',version) order by work_date,employee_id),'[]'::jsonb)
 from public.office_attendance where employee_id=any(people) and work_date>=start_day and work_date<start_day+interval '1 year';
$$;

create function public.save_attendance(person text,day date,mark text,arrival text,expected integer,actor text)
returns text language plpgsql set search_path='' as $$
declare current_version integer; year_start date:=make_date(extract(year from day)::int,1,1);
begin
 perform 1 from public.pms_revision where id for update;
 -- Serialize an employee's entries so simultaneous edits cannot spend the last day twice.
 perform 1 from public.employees where id=person for update;
 if not found then return 'missing'; end if;
 select version into current_version from public.office_attendance where employee_id=person and work_date=day;
 if coalesce(current_version,0)<>expected then return 'conflict'; end if;
 if mark in ('Sick leave','Casual leave') and
    (select count(*) from public.office_attendance where employee_id=person and status=mark
      and work_date>=year_start and work_date<year_start+interval '1 year' and work_date<>day)>=10
 then return 'allowance'; end if;
 insert into public.office_attendance(employee_id,work_date,status,check_in,updated_by)
 values(person,day,mark,arrival,actor) on conflict(employee_id,work_date) do update
 set status=excluded.status,check_in=excluded.check_in,updated_by=excluded.updated_by,
     updated_at=now(),version=office_attendance.version+1;
 update public.pms_revision set version=version+1 where id;
 return 'saved';
end $$;
revoke all on function public.attendance_year(text[],date),public.save_attendance(text,date,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.attendance_year(text[],date),public.save_attendance(text,date,text,text,integer,text) to service_role;
commit;
