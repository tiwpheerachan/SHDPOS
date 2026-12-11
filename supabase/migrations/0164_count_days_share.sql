-- 0164 · นับสต๊อกรายวัน + แชร์สรุปรายวันเพื่ออนุมัติ + แจ้งผู้นับเมื่อหัวหน้าตัดสิน
--   pos_count_days(branch, from, to)  แถวละ 1 วัน (เวลาไทย): รอบตามตาราง (วางแผน/เริ่ม/พลาด) · รอบนับ (กำลังนับ/รออนุมัติ/อนุมัติ) · แบบนับ
--                                     รายการนับแล้ว/ทั้งหมด · SN เจอ/ควรมี · ผลต่าง (รายการ/ขาด/เกิน/มูลค่า) · ผู้นับ · ผู้อนุมัติ · ไฟล์แนบ — อ่านอย่างเดียว
--   share_links.target_kind += 'count_day' (target_id = สาขา · access.day = YYYY-MM-DD)
--   pos_count_review_task: ปิดงานแล้ว แจ้งผู้นับ/ผู้ส่ง ว่าอนุมัติ / ส่งกลับนับซ้ำ / ไม่อนุมัติ (ฟังก์ชันเดิมทั้งตัว ลายเซ็นเดิม)
alter table share_links drop constraint if exists share_links_target_kind_check;
alter table share_links add constraint share_links_target_kind_check
  check (target_kind in ('sheet_view','ai_dashboard','page_view','price_sheet','count_run','count_day'));

create or replace function public.pos_count_days(p_branch uuid, p_from date, p_to date)
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  with ses as (
    select s.id, s.count_no, s.status, s.count_kind, s.run_id, s.approved_by, s.created_at, (s.created_at at time zone 'Asia/Bangkok')::date as day
      from pos_count_sessions s
     where s.branch_id = p_branch and s.status <> 'cancelled'
       and s.created_at >= (p_from::timestamp at time zone 'Asia/Bangkok') and s.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Bangkok')
  ), ln as (
    select s.day, l.* from ses s join pos_count_lines l on l.session_id = s.id
  ), lagg as (
    select day, count(*) as lines,
      count(*) filter (where skipped or coalesce(count2, count1) is not null) as counted,
      coalesce(sum(cardinality(expected_sns)) filter (where track_serial), 0) as sn_expected,
      coalesce(sum((select count(*) from unnest(coalesce(coalesce(count2_sns, count1_sns), '{}')) x where x = any(expected_sns))) filter (where track_serial), 0) as sn_found,
      count(*) filter (where not skipped and coalesce(variance, 0) <> 0) as var_lines,
      coalesce(sum(greatest(-coalesce(variance, 0), 0)) filter (where not skipped), 0) as var_minus,
      coalesce(sum(greatest(coalesce(variance, 0), 0)) filter (where not skipped), 0) as var_plus,
      coalesce(sum(coalesce(variance_value, 0)) filter (where not skipped), 0) as var_value,
      count(*) filter (where reason is not null) as reasons
    from ln group by day
  ), cnt as (
    select day, array_agg(distinct x) as counters from ln, unnest(array[count1_by, count2_by]) x where x is not null group by day
  ), sagg as (
    select day, count(*) as sessions, array_agg(distinct count_kind) as kinds,
      count(*) filter (where status in ('counting','recount')) as counting, count(*) filter (where status = 'review') as review, count(*) filter (where status = 'approved') as approved,
      array_agg(distinct approved_by) filter (where approved_by is not null) as approvers,
      jsonb_agg(jsonb_build_object('id', id, 'count_no', count_no, 'status', status, 'kind', count_kind, 'run_id', run_id) order by created_at) as list
    from ses group by day
  ), files as (
    select s.day, count(*) as files from ses s join pos_count_photos p on p.session_id = s.id and p.deleted_at is null group by s.day
  ), runs as (
    select r.run_date as day, count(*) as planned, count(*) filter (where r.session_id is not null) as started,
      count(*) filter (where r.session_id is null and r.due_at < now()) as missed
    from pos_count_runs r
    where r.branch_id = p_branch and r.run_date between p_from and p_to and r.status <> 'cancelled'
      and not exists (select 1 from jsonb_array_elements(r.history) h where h->>'event' = 'auto_skip')
    group by r.run_date
  ), alld as (select day from sagg union select day from runs)
  select coalesce(jsonb_agg(jsonb_build_object(
      'day', d.day, 'planned', coalesce(r.planned, 0), 'started', coalesce(r.started, 0), 'missed', coalesce(r.missed, 0),
      'sessions', coalesce(sa.sessions, 0), 'kinds', coalesce(to_jsonb(sa.kinds), '[]'::jsonb), 'counting', coalesce(sa.counting, 0), 'review', coalesce(sa.review, 0), 'approved', coalesce(sa.approved, 0),
      'list', coalesce(sa.list, '[]'::jsonb), 'approvers', coalesce(to_jsonb(sa.approvers), '[]'::jsonb), 'counters', coalesce(to_jsonb(c.counters), '[]'::jsonb),
      'lines', coalesce(la.lines, 0), 'counted', coalesce(la.counted, 0), 'sn_expected', coalesce(la.sn_expected, 0), 'sn_found', coalesce(la.sn_found, 0),
      'var_lines', coalesce(la.var_lines, 0), 'var_minus', coalesce(la.var_minus, 0), 'var_plus', coalesce(la.var_plus, 0), 'var_value', coalesce(la.var_value, 0),
      'reasons', coalesce(la.reasons, 0), 'files', coalesce(f.files, 0)) order by d.day desc), '[]'::jsonb)
  from alld d left join sagg sa on sa.day = d.day left join lagg la on la.day = d.day left join cnt c on c.day = d.day left join files f on f.day = d.day left join runs r on r.day = d.day;
$$;

create or replace function public.pos_count_review_task(p_actor uuid, p_session uuid, p_open boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; bname text; lead uuid; t pos_work_items; n int := 0; r uuid; title text; verdict text;
begin
  select * into s from pos_count_sessions where id=p_session;
  if not found then raise exception 'count_not_found'; end if;
  if not p_open then
    update pos_work_items set status='done', completed_at=now(), version=version+1, updated_at=now()
     where source_kind='count_review' and source_id=p_session and status not in ('done','cancelled')
    returning * into t;
    -- แจ้งผู้นับ/ผู้ส่ง ว่าหัวหน้าตัดสินแล้ว (ใช้งานตรวจเดิมเป็นที่อ้างอิง)
    if t.id is null then select * into t from pos_work_items where source_kind='count_review' and source_id=p_session; end if;
    if t.id is not null then
      verdict := case s.status when 'approved' then 'อนุมัติแล้ว' when 'recount' then 'ส่งกลับให้นับซ้ำ' when 'cancelled' then 'ไม่อนุมัติ' else 'อัปเดต' end;
      for r in select distinct x from (
          select s.submitted_by as x union select s.created_by
          union select count1_by from pos_count_lines where session_id=p_session union select count2_by from pos_count_lines where session_id=p_session) z
        where x is not null and x <> coalesce(p_actor, '00000000-0000-0000-0000-000000000000'::uuid) limit 30 loop
        insert into pos_work_notifications(recipient_id, task_id, event_key, title)
        values (r, t.id, 'count_decided:' || p_session || ':' || s.version, left('ผลนับ ' || s.count_no || ': ' || verdict, 200)) on conflict do nothing;
        n := n + 1;
      end loop;
    end if;
    return jsonb_build_object('closed', true, 'notified', n);
  end if;
  select coalesce(name_th, name) into bname from branches where id=s.branch_id;
  title := left('ตรวจอนุมัติผลนับ ' || s.count_no || ' · ' || coalesce(bname,''), 200);
  select e.id into lead from employees e
   where e.status='active' and e.app_access is not false and e.id <> p_actor and e.role::text in ('supervisor','manager','brand_admin','owner')
     and pos_work_branch_access(e.id, s.branch_id)
   order by (e.home_branch_id = s.branch_id) desc nulls last, case e.role::text when 'supervisor' then 0 when 'manager' then 1 when 'brand_admin' then 2 else 3 end, e.first_name
   limit 1;
  if lead is null then return jsonb_build_object('task', null, 'notified', 0); end if;
  insert into pos_work_items(branch_id, created_by, assigned_to, title, description, priority, due_at, source_kind, source_id)
  values (s.branch_id, p_actor, lead, title, 'ส่งตรวจผลนับแล้ว — ตรวจผลต่าง เหตุผล และไฟล์แนบ แล้วอนุมัติ / สั่งนับซ้ำ / ไม่อนุมัติ ที่หลังบ้าน › รอบนับสต๊อก › รออนุมัติการนับ',
          'high', now() + interval '1 day', 'count_review', p_session)
  on conflict (source_kind, source_id) do update set status='todo', title=excluded.title, completed_at=null, version=pos_work_items.version+1, updated_at=now()
  returning * into t;
  for r in select e.id from employees e
     where e.status='active' and e.app_access is not false and e.id <> p_actor and e.id <> lead and e.role::text in ('supervisor','manager','brand_admin')
       and pos_work_branch_access(e.id, s.branch_id) limit 30 loop
    insert into pos_work_notifications(recipient_id, task_id, event_key, title)
    values (r, t.id, 'count_review:' || t.id || ':' || t.version, 'งานใหม่: ' || title) on conflict do nothing;
    n := n + 1;
  end loop;
  return jsonb_build_object('task', t.id, 'assigned_to', lead, 'notified', n + 1);
end $$;

revoke all on function public.pos_count_days(uuid,date,date) from public, anon, authenticated;
grant execute on function public.pos_count_days(uuid,date,date) to service_role;
