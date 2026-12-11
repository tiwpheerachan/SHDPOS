-- 0163 · นับสต๊อก: เหตุผลผลต่างรายสินค้า + บันทึกการสแกนรายชิ้น + ไฟล์แนบไม่จำกัดชนิด + หัวหน้าสั่งนับซ้ำบางรายการ + แจ้งเตือนผู้อนุมัติ
--   pos_count_lines.reason    {code, text, by, at}  — ชำรุด/หาย/อยู่ระหว่างโอน/ยืมโชว์/ลูกค้าคืนรอตรวจ/บันทึกผิด/อื่น ๆ
--   pos_count_lines.scan_log  [{id, t, code, sn?, by, r}] รายชิ้นที่สแกน (r: ok/extra/dup/qty) — เก็บสูงสุด 3,000 รายการ/สินค้า
--   pos_count_sessions.scan_extra  [{id, t, code, by}] โค้ดที่สแกนแล้วไม่ตรงสินค้าใดในรอบ (ให้หัวหน้าเห็น)
--   pos_count_photos.file_name/size_bytes — แนบรูป/PDF/วิดีโอสั้น ได้ไม่จำกัดจำนวน (อัปโหลดเป็นชุด)
--   pos_count_annotate(actor, session, lines)      บันทึกเหตุผล/บันทึกการสแกน ระหว่างนับ (counting/recount เท่านั้น)
--   pos_count_request_recount(actor, session, products, note)  หัวหน้าส่งกลับให้นับซ้ำเฉพาะรายการที่เลือก (review → recount)
--   pos_count_review_task(actor, session, open)    งาน "ตรวจอนุมัติผลนับ" ในศูนย์งาน + แจ้งเตือนหัวหน้า/ผู้จัดการสาขา · open=false ปิดงาน
alter table pos_count_lines add column if not exists reason jsonb;
alter table pos_count_lines add column if not exists scan_log jsonb not null default '[]'::jsonb;
alter table pos_count_sessions add column if not exists scan_extra jsonb not null default '[]'::jsonb;
alter table pos_count_photos add column if not exists file_name text;
alter table pos_count_photos add column if not exists size_bytes bigint;

alter table pos_work_items drop constraint if exists pos_work_items_source_kind_check;
alter table pos_work_items add constraint pos_work_items_source_kind_check
  check (source_kind in ('manual','deferred_sale','ow_sale','ow_transfer','ow_return','count_review'));

create or replace function public.pos_count_annotate(p_actor uuid, p_session uuid, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; ln jsonb; pid uuid; n int := 0; rm text[]; addl jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from pos_count_sessions where id=p_session for update;
  if not found then raise exception 'count_not_found'; end if;
  if s.status not in ('counting','recount') then raise exception 'count_wrong_status: %', s.status; end if;
  if cardinality(s.assignees) > 0 and not (p_actor = any(s.assignees) or p_actor = s.created_by) then raise exception 'count_not_assignee'; end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'count_invalid_lines'; end if;
  for ln in select value from jsonb_array_elements(p_lines) loop
    -- โค้ดที่ไม่ตรงสินค้าใด → เก็บระดับรอบ
    if ln ? 'extra' then
      select coalesce(jsonb_agg(e), '[]'::jsonb) into addl from (
        select jsonb_build_object('id', left(x->>'id',40), 't', x->>'t', 'code', left(x->>'code',80), 'by', p_actor) e
          from jsonb_array_elements(coalesce(ln->'extra','[]'::jsonb)) x limit 500) z;
      rm := array(select jsonb_array_elements_text(coalesce(ln->'extra_remove','[]'::jsonb)));
      update pos_count_sessions set scan_extra = (
        select coalesce(jsonb_agg(e), '[]'::jsonb) from (
          select e from jsonb_array_elements(scan_extra || addl) e where not ((e->>'id') = any(rm)) limit 3000) q)
       where id=p_session;
      n := n + 1; continue;
    end if;
    pid := (ln->>'product_id')::uuid;
    if not exists(select 1 from pos_count_lines where session_id=p_session and product_id=pid) then raise exception 'count_line_not_in_session'; end if;
    if ln ? 'reason' then
      update pos_count_lines set reason = case
          when ln->'reason' is null or jsonb_typeof(ln->'reason')='null' or (coalesce(ln->'reason'->>'code','')='' and coalesce(trim(ln->'reason'->>'text'),'')='') then null
          else jsonb_build_object('code', left(coalesce(ln->'reason'->>'code','other'),30), 'text', left(trim(coalesce(ln->'reason'->>'text','')),500), 'by', p_actor, 'at', now()) end
       where session_id=p_session and product_id=pid;
    end if;
    if ln ? 'log_add' or ln ? 'log_remove' then
      select coalesce(jsonb_agg(e), '[]'::jsonb) into addl from (
        select jsonb_strip_nulls(jsonb_build_object('id', left(x->>'id',40), 't', x->>'t', 'code', left(x->>'code',80), 'sn', left(x->>'sn',80), 'r', left(x->>'r',10), 'by', p_actor)) e
          from jsonb_array_elements(coalesce(ln->'log_add','[]'::jsonb)) x limit 2000) z;
      rm := array(select jsonb_array_elements_text(coalesce(ln->'log_remove','[]'::jsonb)));
      update pos_count_lines l set scan_log = (
        select coalesce(jsonb_agg(e), '[]'::jsonb) from (
          select e from jsonb_array_elements(l.scan_log || addl) e where not ((e->>'id') = any(rm)) limit 3000) q)
       where session_id=p_session and product_id=pid;
    end if;
    n := n + 1;
  end loop;
  return jsonb_build_object('saved', n);
end $$;

create or replace function public.pos_count_request_recount(p_actor uuid, p_session uuid, p_products uuid[], p_note text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; n int;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from pos_count_sessions where id=p_session for update;
  if not found then raise exception 'count_not_found'; end if;
  if s.status <> 'review' then raise exception 'count_wrong_status: %', s.status; end if;
  if coalesce(cardinality(p_products),0) = 0 then raise exception 'count_recount_pick_lines'; end if;
  if length(trim(coalesce(p_note,''))) < 3 then raise exception 'count_recount_note_required'; end if;
  update pos_count_lines set needs_recount=true, count2=null, count2_sns=null, count2_by=null, count2_at=null, sys2=null
   where session_id=p_session and product_id = any(p_products) and not skipped;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'count_recount_pick_lines'; end if;
  update pos_count_sessions set status='recount', version=version+1 where id=p_session;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('stock_count', p_actor, s.branch_id, 'pos_count_sessions', s.id, s.count_no,
    jsonb_build_object('event','recount_requested','lines', n, 'products', to_jsonb(p_products), 'note', trim(p_note)));
  return jsonb_build_object('status','recount','lines', n);
end $$;

create or replace function public.pos_count_review_task(p_actor uuid, p_session uuid, p_open boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; bname text; lead uuid; t pos_work_items; n int := 0; r uuid; title text;
begin
  select * into s from pos_count_sessions where id=p_session;
  if not found then raise exception 'count_not_found'; end if;
  if not p_open then
    update pos_work_items set status='done', completed_at=now(), version=version+1, updated_at=now()
     where source_kind='count_review' and source_id=p_session and status not in ('done','cancelled');
    return jsonb_build_object('closed', true);
  end if;
  select coalesce(name_th, name) into bname from branches where id=s.branch_id;
  title := left('ตรวจอนุมัติผลนับ ' || s.count_no || ' · ' || coalesce(bname,''), 200);
  -- ผู้อนุมัติ = หัวหน้า/ผู้จัดการที่เห็นสาขานี้ (ไม่รวมผู้ส่ง) · คนประจำสาขาก่อน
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

revoke all on function public.pos_count_annotate(uuid,uuid,jsonb), public.pos_count_request_recount(uuid,uuid,uuid[],text), public.pos_count_review_task(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.pos_count_annotate(uuid,uuid,jsonb), public.pos_count_request_recount(uuid,uuid,uuid[],text), public.pos_count_review_task(uuid,uuid,boolean) to service_role;
