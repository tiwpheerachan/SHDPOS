-- 0184 มอบงานสาขาเป็นรายคน — งานหนึ่งชิ้น (แบบฟอร์ม หรือ รอบนับสต๊อก) มีคนทำได้หลายคน + แจ้งเตือนคนที่ได้รับงาน
--   งานทั่วไปใช้ pos_work_items เดิม (หนึ่งงานต่อหนึ่งคน) · เพิ่มอย่างเดียว ไม่แก้ข้อมูลเดิม · รันซ้ำได้
create table if not exists pos_job_people (
  id uuid primary key default gen_random_uuid(),
  form_run_id uuid references pos_form_runs(id) on delete cascade,
  count_run_id uuid references pos_count_runs(id) on delete cascade,
  branch_id uuid not null references branches(id),
  run_date date not null,
  employee_id uuid not null references employees(id),
  assigned_by uuid not null references employees(id),
  assigned_at timestamptz not null default now(),
  check (num_nonnulls(form_run_id, count_run_id) = 1),
  unique (form_run_id, employee_id),
  unique (count_run_id, employee_id)
);
create index if not exists pos_job_people_person on pos_job_people(employee_id, run_date);
create index if not exists pos_job_people_branch on pos_job_people(branch_id, run_date);
alter table pos_job_people enable row level security;
revoke all on pos_job_people from public, anon, authenticated;
grant all on pos_job_people to service_role;

-- แจ้งเตือนที่ไม่ได้ผูกกับ pos_work_items (เปิดด้วยลิงก์)
alter table pos_work_notifications alter column task_id drop not null;
alter table pos_work_notifications add column if not exists href text check (href is null or (href like '/%' and href not like '//%' and length(href) <= 300));

-- ตั้งคนทำของงานหลายชิ้นในครั้งเดียว · p_rows = [{"kind":"form"|"count","run":uuid,"people":[uuid],"title":text}]
--   p_replace = true: รายชื่อใหม่แทนของเดิม · false: เพิ่มเข้าไป · แจ้งเตือนเฉพาะคนที่เพิ่งถูกเพิ่ม และไม่ใช่คนมอบเอง
create or replace function public.pos_job_people_set(p_actor uuid, p_rows jsonb, p_replace boolean default false)
returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare r jsonb; f uuid; c uuid; b uuid; d date; who uuid[]; fresh uuid[]; gone int; total int := 0; ev jsonb; told jsonb := '[]';
begin
  perform pos_assert_actor_active(p_actor);
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then raise exception 'job_people_rows'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    f := case when r->>'kind' = 'form' then (r->>'run')::uuid end;
    c := case when r->>'kind' = 'count' then (r->>'run')::uuid end;
    b := null;
    if f is not null then select branch_id, run_date into b, d from pos_form_runs where id = f for update;
    elsif c is not null then select branch_id, run_date into b, d from pos_count_runs where id = c for update; end if;
    if b is null then raise exception 'job_not_found'; end if;
    select coalesce(array_agg(distinct x::uuid), '{}') into who from jsonb_array_elements_text(coalesce(r->'people', '[]')) x;
    if cardinality(who) > 30 then raise exception 'job_people_limit'; end if;
    gone := 0;
    if p_replace then
      delete from pos_job_people where (form_run_id = f or count_run_id = c) and employee_id <> all(who);
      get diagnostics gone = row_count;
    end if;
    with x as (
      insert into pos_job_people(form_run_id, count_run_id, branch_id, run_date, employee_id, assigned_by)
      select f, c, b, d, e.id, p_actor from employees e where e.id = any(who) and e.status = 'active' and e.app_access is not false
      on conflict do nothing returning employee_id)
    select coalesce(array_agg(employee_id), '{}') into fresh from x;
    if cardinality(fresh) = 0 and gone = 0 then continue; end if;
    ev := jsonb_build_array(jsonb_build_object('at', now(), 'by', p_actor, 'event', 'assign', 'people', to_jsonb(who)));
    if f is not null then update pos_form_runs set history = history || ev where id = f;
    else update pos_count_runs set history = history || ev, updated_at = now() where id = c; end if;
    told := told || coalesce((select jsonb_agg(jsonb_build_object('p', p, 'd', d, 't', left(coalesce(r->>'title', ''), 120))) from unnest(fresh) p where p <> p_actor), '[]');
    total := total + cardinality(fresh);
  end loop;
  -- มอบหลายงานพร้อมกัน = แจ้งเตือนคนละครั้งเดียว (งานแรกสุด + จำนวนที่เหลือ)
  insert into pos_work_notifications(recipient_id, event_key, title, href)
  select (x->>'p')::uuid, 'job:' || gen_random_uuid(), 'งานใหม่: ' || (array_agg(x->>'t' order by x->>'d'))[1] || ' ' || to_char(min((x->>'d')::date), 'DD/MM') || case when count(*) > 1 then ' และอีก ' || (count(*) - 1) || ' งาน' else '' end,
         '/work?view=calendar&day=' || min(x->>'d')
  from jsonb_array_elements(told) x group by x->>'p';
  return total;
end $$;

-- คนที่ทำงานในสาขาเหล่านี้ได้ (กฎเดียวกับ pos_work_branch_access แต่คิดทีเดียวทั้งชุด) · everywhere = เห็นทุกสาขา
create or replace function public.pos_job_people_list(p_branches uuid[] default null)
returns table (id uuid, name text, role text, photo_url text, home_branch_id uuid, everywhere boolean, branch_ids uuid[])
language sql stable security definer set search_path = public, pg_temp as $$
  with a as (
    select e.id eid, e.home_branch_id bid from employees e where e.home_branch_id is not null
    union select eb.employee_id, eb.branch_id from employee_branches eb
    union select x.employee_id, b.id from employee_brands x join employees e on e.id = x.employee_id and e.data_scope::text = 'brand' join branches b on b.brand_id = x.brand_id
    union select x.employee_id, bb.branch_id from employee_brands x join employees e on e.id = x.employee_id and e.data_scope::text = 'brand' join branch_brands bb on bb.brand_id = x.brand_id
  ), g as (select a.eid, array_agg(a.bid) ids from a where p_branches is null or a.bid = any(p_branches) group by a.eid)
  select e.id, coalesce(nullif(e.nickname, ''), nullif(concat_ws(' ', e.first_name, e.last_name), ''), '—'), e.role::text, e.photo_url, e.home_branch_id, e.data_scope::text = 'company', coalesce(g.ids, '{}')
  from employees e left join g on g.eid = e.id
  where e.status::text = 'active' and e.app_access is not false and (e.data_scope::text = 'company' or g.eid is not null)
  order by 2
$$;
revoke all on function public.pos_job_people_set(uuid, jsonb, boolean), public.pos_job_people_list(uuid[]) from public, anon, authenticated;
grant execute on function public.pos_job_people_set(uuid, jsonb, boolean), public.pos_job_people_list(uuid[]) to service_role;
notify pgrst, 'reload schema';
