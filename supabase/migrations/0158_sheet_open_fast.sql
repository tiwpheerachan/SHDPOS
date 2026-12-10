-- 0158 "เปิดใน Excel ของแอป" เร็วขึ้น (ข้อมูลเหมือนเดิมทุกช่อง)
--   1) ดัชนีเลขบิลระบบเดิม (legacy_sales_lines.order_no) — เดิมหาเลขบิลทีละ 400 เลข = อ่านทั้งตาราง (seq scan) ทุกชุด
--   2) pos_sheet_bill_lookup()   : หาเลขบิล POS + Lark ทั้งหมดในคำถามเดียว (เดิม 2 × ⌈n/400⌉ คำถามต่อกัน)
--        Lark = แถวแรกของบิลตามลำดับในตาราง (ctid) — ตรงกับผลเดิมที่อ่านแบบ seq scan แล้วเก็บแถวแรกที่เจอ
--   3) pos_sheet_person_lookup() : รหัสพนักงาน + คีย์พนักงานขาย Lark → อีเมล ในคำถามเดียว
--   4) pos_sheet_create()        : สร้างไฟล์ + เหตุการณ์ + เวอร์ชันแรก ในธุรกรรมเดียว — ส่งข้อมูลทั้งไฟล์ครั้งเดียว (เดิมส่ง 2 รอบ: ตัวไฟล์ + เวอร์ชัน)
--        รับ id จากหน้าเว็บได้ (เปิดหน้าแก้ทันทีระหว่างบันทึก) — id ซ้ำ = ผิดพลาด ไม่ทับของเดิม
--   5) เก็บ data ของไฟล์/เวอร์ชันแบบ lz4 (บีบอัดเร็วกว่า pglz — มีผลกับแถวใหม่ ข้อมูลเดิมไม่เปลี่ยน)
--   ทุกฟังก์ชัน: service role เท่านั้น (เซิร์ฟเวอร์ตรวจสิทธิ์ sheet.use / sales.trace / sales.view / สาขาก่อนเรียก)

create index if not exists legacy_sales_lines_order_no_idx on public.legacy_sales_lines (order_no) where source = 'lark';

-- คืนเป็น jsonb ก้อนเดียว (ไม่ติดเพดานแถวของ API ที่ 1,000 แถว)
create or replace function public.pos_sheet_bill_lookup(p_pos_nos text[], p_lark_nos text[])
returns jsonb language sql stable set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select 'pos'::text as src, o.order_no, o.client_uuid, o.created_at, null::date as sale_date, o.branch_id
      from orders o
     where cardinality(p_pos_nos) > 0 and o.order_no = any(p_pos_nos)
    union all
    select * from (
      select distinct on (l.order_no) 'lark'::text, l.order_no, null::uuid, null::timestamptz, l.sale_date, l.branch_id
        from legacy_sales_lines l
       where cardinality(p_lark_nos) > 0 and l.source = 'lark' and l.order_no = any(p_lark_nos)
       order by l.order_no, l.ctid
    ) y
  ) x
$$;
revoke all on function public.pos_sheet_bill_lookup(text[], text[]) from public, anon, authenticated;
grant execute on function public.pos_sheet_bill_lookup(text[], text[]) to service_role;

create or replace function public.pos_sheet_person_lookup(p_emp_ids uuid[], p_lark_keys text[])
returns jsonb language sql stable set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    -- คีย์ Lark ที่จับคู่แล้ว (employee_id ไม่ว่าง) + อีเมลของพนักงานนั้น (found = มีแถวพนักงานจริง)
    select m.name_key, m.employee_id, e.email, e.id is not null as found
      from dv_salesperson_map m left join employees e on e.id = m.employee_id
     where cardinality(p_lark_keys) > 0 and m.name_key = any(p_lark_keys) and m.employee_id is not null
    union all
    select null::text, e.id, e.email, true
      from employees e
     where cardinality(p_emp_ids) > 0 and e.id = any(p_emp_ids)
  ) x
$$;
revoke all on function public.pos_sheet_person_lookup(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.pos_sheet_person_lookup(uuid[], text[]) to service_role;

create or replace function public.pos_sheet_create(
  p_id uuid, p_title text, p_owner_key text, p_owner_email text, p_owner_name text, p_source text,
  p_data jsonb, p_cell_count int, p_event_kind text, p_event_detail jsonb, p_reason text, p_version_detail jsonb
) returns table(id uuid, version int, op_seq bigint, created_at timestamptz, updated_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
declare s app_sheets;
begin
  insert into app_sheets(id, title, owner_key, owner_email, owner_name, data, source, cell_count, updated_by, updated_by_name)
  values (coalesce(p_id, gen_random_uuid()), p_title, p_owner_key, p_owner_email, p_owner_name, p_data, p_source, p_cell_count, p_owner_key, p_owner_name)
  returning * into s;
  insert into app_sheet_events(sheet_id, kind, actor_key, actor_name, detail) values (s.id, p_event_kind, p_owner_key, p_owner_name, p_event_detail);
  -- เวอร์ชันแรก = ภาพเต็ม (คัดลอกในฐานข้อมูล ไม่ส่งข้อมูลซ้ำทางสาย)
  insert into app_sheet_versions(sheet_id, version, data, reason, detail, cells_changed, saved_by, saved_by_name)
  values (s.id, s.version, s.data, p_reason, p_version_detail, p_cell_count, p_owner_key, p_owner_name);
  return query select s.id, s.version, s.op_seq, s.created_at, s.updated_at;
end $$;
revoke all on function public.pos_sheet_create(uuid, text, text, text, text, text, jsonb, int, text, jsonb, text, jsonb) from public, anon, authenticated;
grant execute on function public.pos_sheet_create(uuid, text, text, text, text, text, jsonb, int, text, jsonb, text, jsonb) to service_role;

alter table public.app_sheets alter column data set compression lz4;
alter table public.app_sheet_versions alter column data set compression lz4;
