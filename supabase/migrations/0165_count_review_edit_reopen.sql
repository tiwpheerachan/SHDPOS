-- 0165 · แก้ผลนับระหว่างรออนุมัติ + เปิดให้แก้ไขหลังอนุมัติ (แบบรอบแก้ไข)
--   กติกา (เจ้าของ): แก้ได้จนกว่าหัวหน้าจะ "อนุมัติ" — counting/recount/review · ผู้มีสิทธิ์นับของสาขา (ผู้นับ/เพื่อนร่วมทีม)
--   · review: แก้ยอดสินค้าที่ไม่ใช่ SN ได้ (pos_count_review_edit) — คำนวณผลต่าง/มูลค่าใหม่ทันที สถานะยังรออนุมัติ · ติดธง edited_after_submit
--     สินค้า SN ระหว่างรออนุมัติ: แก้ชุด SN ไม่ได้ (ผลตรวจราย SN ผูกกับคลังกลาง/ประวัติ SN) → หัวหน้าส่งกลับนับซ้ำ
--     เหตุผล/หมายเหตุ แก้ได้ (pos_count_annotate อนุญาต review) · ทุกการแก้ลง audit_logs และแจ้งผู้อนุมัติ (pos_count_review_task เปิดงานซ้ำ = แจ้งเตือน)
--   · approved: อ่านอย่างเดียว · ผู้มีสิทธิ์อนุมัติ "เปิดให้แก้ไข" (pos_count_reopen, ต้องมีเหตุผล) = สร้าง "รอบแก้ไข" ใหม่ของสินค้าชุดเดิม
--     (ไม่ย้อนรายการปรับสต๊อกเดิม) — รอบแก้ไขนับใหม่ ณ ตอนนั้น แล้วอนุมัติปรับเฉพาะส่วนต่างจากยอดปัจจุบัน (เหมือนรอบนับปกติ = สอดคล้องสมุดสต๊อก)
--     สาขาผูก OW: รอบแก้ไขเป็นรายงานผลต่างฉบับใหม่ · รอบเดิมเก็บ correction_id / reopen_* ไว้อ้างอิง
alter table pos_count_lines add column if not exists edited_after_submit boolean not null default false;
alter table pos_count_sessions add column if not exists corrects uuid references pos_count_sessions(id);
alter table pos_count_sessions add column if not exists correction_id uuid references pos_count_sessions(id);
alter table pos_count_sessions add column if not exists reopened_by uuid references employees(id);
alter table pos_count_sessions add column if not exists reopened_at timestamptz;
alter table pos_count_sessions add column if not exists reopen_reason text;

create or replace function public.pos_count_annotate(p_actor uuid, p_session uuid, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; ln jsonb; pid uuid; n int := 0; rm text[]; addl jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from pos_count_sessions where id=p_session for update;
  if not found then raise exception 'count_not_found'; end if;
  if s.status not in ('counting','recount','review') then raise exception 'count_wrong_status: %', s.status; end if;
  if cardinality(s.assignees) > 0 and not (p_actor = any(s.assignees) or p_actor = s.created_by) then raise exception 'count_not_assignee'; end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'count_invalid_lines'; end if;
  for ln in select value from jsonb_array_elements(p_lines) loop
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
          else jsonb_build_object('code', left(coalesce(ln->'reason'->>'code','other'),30), 'text', left(trim(coalesce(ln->'reason'->>'text','')),500), 'by', p_actor, 'at', now()) end,
          edited_after_submit = edited_after_submit or s.status = 'review'
       where session_id=p_session and product_id=pid;
      if s.status = 'review' then
        insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
        values ('stock_count', p_actor, s.branch_id, 'pos_count_sessions', s.id, s.count_no, jsonb_build_object('event','review_reason_edit','product_id',pid,'reason',ln->'reason'));
      end if;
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

-- แก้ยอดนับระหว่างรออนุมัติ (สินค้าไม่มี SN) → คำนวณผลต่างใหม่ตามสูตรเดียวกับ pos_count_submit · คงสถานะ review
create or replace function public.pos_count_review_edit(p_actor uuid, p_session uuid, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; ln jsonb; l pos_count_lines; pid uuid; q numeric; sysq numeric; n int := 0;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from pos_count_sessions where id=p_session for update;
  if not found then raise exception 'count_not_found'; end if;
  if s.status <> 'review' then raise exception 'count_wrong_status: %', s.status; end if;
  if cardinality(s.assignees) > 0 and not (p_actor = any(s.assignees) or p_actor = s.created_by) then raise exception 'count_not_assignee'; end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'count_invalid_lines'; end if;
  for ln in select value from jsonb_array_elements(p_lines) loop
    pid := (ln->>'product_id')::uuid;
    select * into l from pos_count_lines where session_id=p_session and product_id=pid for update;
    if not found then raise exception 'count_line_not_in_session'; end if;
    if l.track_serial then raise exception 'count_review_sn_locked: %', l.sku; end if;
    if jsonb_typeof(ln->'qty') <> 'number' then raise exception 'count_invalid_qty: %', l.sku; end if;
    q := (ln->>'qty')::numeric;
    if q < 0 or q > 1000000 then raise exception 'count_invalid_qty: %', l.sku; end if;
    if l.skipped or l.final_sys is null then
      sysq := coalesce((select qty_on_hand from stock_levels where branch_id=s.branch_id and product_id=pid), 0);
      update pos_count_lines set skipped=false, skip_reason=null, count1=q, count1_by=coalesce(count1_by, p_actor), count1_at=coalesce(count1_at, now()), sys1=sysq,
        final_qty=q, final_sys=sysq, variance=q - sysq, variance_value=round((q - sysq) * unit_cost, 2), edited_after_submit=true
       where session_id=p_session and product_id=pid;
    else
      update pos_count_lines set
        count1 = case when count2 is null then q else count1 end,
        count2 = case when count2 is not null then q else count2 end,
        final_qty=q, variance=q - final_sys, variance_value=round((q - final_sys) * unit_cost, 2), edited_after_submit=true
       where session_id=p_session and product_id=pid;
    end if;
    insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, before_data, after_data)
    values ('stock_count', p_actor, s.branch_id, 'pos_count_sessions', s.id, s.count_no, jsonb_build_object('qty', l.final_qty, 'variance', l.variance),
      jsonb_build_object('event','review_edit','product_id',pid,'sku',l.sku,'qty',q));
    n := n + 1;
  end loop;
  update pos_count_sessions set version=version+1 where id=p_session;
  return jsonb_build_object('saved', n, 'status', 'review');
end $$;

-- เปิดให้แก้ไขหลังอนุมัติ = สร้างรอบแก้ไข (สินค้าชุดเดิม · แบบนับเดิม · Cut-off · มีรายการให้ตรวจ) — ผู้เรียกตรวจสิทธิ์อนุมัติ+ขอบเขตสาขาแล้ว
create or replace function public.pos_count_reopen(p_actor uuid, p_session uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; pids jsonb; res jsonb; nid uuid;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from pos_count_sessions where id=p_session for update;
  if not found then raise exception 'count_not_found'; end if;
  if s.status <> 'approved' then raise exception 'count_wrong_status: %', s.status; end if;
  if length(trim(coalesce(p_reason,''))) < 3 then raise exception 'count_reopen_reason_required'; end if;
  if s.correction_id is not null and exists(select 1 from pos_count_sessions c where c.id=s.correction_id and c.status in ('counting','recount','review')) then
    return jsonb_build_object('id', s.correction_id, 'existing', true);
  end if;
  select jsonb_agg(product_id) into pids from pos_count_lines where session_id=p_session;
  res := pos_count_open(p_actor, s.branch_id, 'products', jsonb_build_object('product_ids', coalesce(pids,'[]'::jsonb)), 'cutoff', false,
    jsonb_build_object('qty', s.thr_qty, 'pct', s.thr_pct, 'value', s.thr_value, 'recount_other', s.recount_other),
    left('รอบแก้ไขของ ' || s.count_no || ': ' || trim(p_reason), 500), '{}'::uuid[], coalesce(s.count_kind,'sn'), null);
  nid := (res->>'id')::uuid;
  update pos_count_sessions set corrects=p_session where id=nid;
  update pos_count_sessions set correction_id=nid, reopened_by=p_actor, reopened_at=now(), reopen_reason=trim(p_reason) where id=p_session;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('stock_count', p_actor, s.branch_id, 'pos_count_sessions', s.id, s.count_no, jsonb_build_object('event','reopened','reason',trim(p_reason),'correction',res->>'count_no'));
  return res || jsonb_build_object('existing', false);
end $$;

revoke all on function public.pos_count_review_edit(uuid,uuid,jsonb), public.pos_count_reopen(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.pos_count_review_edit(uuid,uuid,jsonb), public.pos_count_reopen(uuid,uuid,text) to service_role;
