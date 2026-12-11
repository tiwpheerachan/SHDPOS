-- 0168 · คำขอใบกำกับภาษี (หน้าร้านรับคำขอ → ฝ่ายบัญชีออกใบจริงนอกระบบ แล้วบันทึกเลข/ไฟล์กลับมา)
--   • ต่อยอดตาราง tax_invoice_requests (0069 · คำขอจากลิงก์ใบเสร็จ) — เพิ่มช่องข้อมูลผู้ขอแบบเต็ม + สถานะคิว
--       pending = ใหม่ · in_progress = กำลังดำเนินการ · issued = ออกแล้ว/ส่งแล้ว · cancelled/rejected = ยกเลิก
--   • บิลละ 1 คำขอที่ยัง active (pending/in_progress/issued) · แก้ข้อมูล = แก้คำขอเดิม + เก็บประวัติ (tax_invoice_request_history)
--   • กติกา: ลูกค้าต้องขอภายใน 7 วันนับวันสั่งซื้อเป็นวันแรก (เส้นตาย = วันสั่งซื้อ + 6 วันปฏิทิน)
--           ส่งเอกสารภายใน 15 วันทำการหลังวันสั่งซื้อ (ไม่นับ ส-อา + วันหยุดนักขัตฤกษ์ใน pos_holidays)
--   • นโยบายเกินกำหนด: settings['taxinv.policy'].late_mode = 'warn' (ค่าเริ่ม: ส่งได้ + ติดธง + เหตุผล) | 'block'
--   • คำขอใหม่ → งานในศูนย์งาน (source_kind 'tax_invoice') มอบให้ผู้มีสิทธิ์ taxinv.manage + แจ้งเตือน ·
--     due_at = 2 วันก่อนครบ 15 วันทำการ → ระบบเตือน "งานเกินกำหนด" อัตโนมัติ (pos_work_reminders)
--   • ไฟล์ใบกำกับที่ออกแล้ว: bucket ส่วนตัว tax-invoice-files
--   RLS เปิดทุกตาราง · ใช้ผ่าน service_role เท่านั้น

-- ── วันหยุดนักขัตฤกษ์ (แก้ได้ที่หลังบ้าน) ──
create table if not exists pos_holidays (
  holiday_date date primary key,
  name_th text not null,
  name_en text,
  is_active boolean not null default true,
  created_by uuid references employees(id),
  updated_at timestamptz not null default now()
);
alter table pos_holidays enable row level security;
revoke all on pos_holidays from anon, authenticated;

insert into pos_holidays(holiday_date, name_th, name_en) values
  ('2026-01-01','วันขึ้นปีใหม่','New Year''s Day'),
  ('2026-03-03','วันมาฆบูชา','Makha Bucha Day'),
  ('2026-04-06','วันจักรี','Chakri Day'),
  ('2026-04-13','วันสงกรานต์','Songkran'),
  ('2026-04-14','วันสงกรานต์','Songkran'),
  ('2026-04-15','วันสงกรานต์','Songkran'),
  ('2026-05-01','วันแรงงานแห่งชาติ','National Labour Day'),
  ('2026-05-04','วันฉัตรมงคล','Coronation Day'),
  ('2026-05-31','วันวิสาขบูชา','Visakha Bucha Day'),
  ('2026-06-01','ชดเชยวันวิสาขบูชา','Visakha Bucha (substitute)'),
  ('2026-06-03','วันเฉลิมพระชนมพรรษาสมเด็จพระราชินี','Queen Suthida''s Birthday'),
  ('2026-07-28','วันเฉลิมพระชนมพรรษา ร.10','King''s Birthday'),
  ('2026-07-29','วันอาสาฬหบูชา','Asahna Bucha Day'),
  ('2026-07-30','วันเข้าพรรษา','Buddhist Lent Day'),
  ('2026-08-12','วันแม่แห่งชาติ','Queen Mother''s Birthday'),
  ('2026-10-13','วันคล้ายวันสวรรคต ร.9','King Bhumibol Memorial Day'),
  ('2026-10-23','วันปิยมหาราช','Chulalongkorn Day'),
  ('2026-12-05','วันพ่อแห่งชาติ','Father''s Day'),
  ('2026-12-07','ชดเชยวันพ่อแห่งชาติ','Father''s Day (substitute)'),
  ('2026-12-10','วันรัฐธรรมนูญ','Constitution Day'),
  ('2026-12-31','วันสิ้นปี','New Year''s Eve'),
  ('2027-01-01','วันขึ้นปีใหม่','New Year''s Day'),
  ('2027-02-21','วันมาฆบูชา','Makha Bucha Day'),
  ('2027-02-22','ชดเชยวันมาฆบูชา','Makha Bucha (substitute)'),
  ('2027-04-06','วันจักรี','Chakri Day'),
  ('2027-04-13','วันสงกรานต์','Songkran'),
  ('2027-04-14','วันสงกรานต์','Songkran'),
  ('2027-04-15','วันสงกรานต์','Songkran'),
  ('2027-05-01','วันแรงงานแห่งชาติ','National Labour Day'),
  ('2027-05-03','ชดเชยวันแรงงานแห่งชาติ','Labour Day (substitute)'),
  ('2027-05-04','วันฉัตรมงคล','Coronation Day'),
  ('2027-05-20','วันวิสาขบูชา','Visakha Bucha Day'),
  ('2027-06-03','วันเฉลิมพระชนมพรรษาสมเด็จพระราชินี','Queen Suthida''s Birthday'),
  ('2027-07-18','วันอาสาฬหบูชา','Asahna Bucha Day'),
  ('2027-07-19','ชดเชยวันอาสาฬหบูชา / วันเข้าพรรษา','Asahna Bucha (substitute) / Buddhist Lent'),
  ('2027-07-28','วันเฉลิมพระชนมพรรษา ร.10','King''s Birthday'),
  ('2027-08-12','วันแม่แห่งชาติ','Queen Mother''s Birthday'),
  ('2027-10-13','วันคล้ายวันสวรรคต ร.9','King Bhumibol Memorial Day'),
  ('2027-10-23','วันปิยมหาราช','Chulalongkorn Day'),
  ('2027-10-25','ชดเชยวันปิยมหาราช','Chulalongkorn Day (substitute)'),
  ('2027-12-05','วันพ่อแห่งชาติ','Father''s Day'),
  ('2027-12-06','ชดเชยวันพ่อแห่งชาติ','Father''s Day (substitute)'),
  ('2027-12-10','วันรัฐธรรมนูญ','Constitution Day'),
  ('2027-12-31','วันสิ้นปี','New Year''s Eve')
on conflict (holiday_date) do nothing;

insert into settings(key, scope, value, description)
values ('taxinv.policy', 'global', '{"late_mode":"warn"}'::jsonb, 'คำขอใบกำกับภาษี: late_mode = warn (ส่งได้ + ติดธงเกินกำหนด) | block (ห้ามส่งเมื่อเกิน 7 วัน)')
on conflict (key) do nothing;

-- ── ขยายตารางคำขอ ──
alter table tax_invoice_requests
  add column if not exists source text not null default 'customer_link',
  add column if not exists branch_id uuid references branches(id),
  add column if not exists order_date date,
  add column if not exists bill_date date,
  add column if not exists request_deadline date,
  add column if not exists due_date date,
  add column if not exists is_late boolean not null default false,
  add column if not exists late_reason text,
  add column if not exists email text,
  add column if not exists store_name text,
  add column if not exists platform text,
  add column if not exists note text,
  add column if not exists amount_total numeric(14,2),
  add column if not exists amount_vat numeric(14,2),
  add column if not exists requested_by uuid references employees(id),
  add column if not exists started_by uuid references employees(id),
  add column if not exists started_at timestamptz,
  add column if not exists external_invoice_no text,
  add column if not exists issued_date date,
  add column if not exists sent_to_email text,
  add column if not exists issued_by uuid references employees(id),
  add column if not exists issued_at timestamptz,
  add column if not exists file_path text,
  add column if not exists file_name text,
  add column if not exists cancel_reason text,
  add column if not exists cancelled_by uuid references employees(id),
  add column if not exists cancelled_at timestamptz,
  add column if not exists version integer not null default 1;

alter table tax_invoice_requests drop constraint if exists tax_invoice_requests_status_check;
alter table tax_invoice_requests add constraint tax_invoice_requests_status_check
  check (status in ('pending', 'in_progress', 'issued', 'rejected', 'cancelled'));
alter table tax_invoice_requests drop constraint if exists tax_invoice_requests_source_check;
alter table tax_invoice_requests add constraint tax_invoice_requests_source_check check (source in ('customer_link', 'pos'));

-- บิลละ 1 คำขอที่ยัง active (เดิม: เฉพาะ pending)
drop index if exists tax_invoice_requests_one_pending;
create unique index if not exists tax_invoice_requests_one_active on tax_invoice_requests(order_id) where status in ('pending', 'in_progress', 'issued');
create index if not exists tax_invoice_requests_status_idx on tax_invoice_requests(status, created_at desc);

-- เติมข้อมูลแถวเดิม (ไม่กระทบสถานะ)
update tax_invoice_requests r set branch_id = o.branch_id,
  bill_date = (coalesce(o.sale_occurred_at, o.created_at) at time zone 'Asia/Bangkok')::date,
  order_date = coalesce(r.order_date, (coalesce(o.sale_occurred_at, o.created_at) at time zone 'Asia/Bangkok')::date),
  amount_total = coalesce(r.amount_total, o.grand_total), amount_vat = coalesce(r.amount_vat, o.vat_amount)
from orders o where o.id = r.order_id and r.branch_id is null;

create table if not exists tax_invoice_request_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references tax_invoice_requests(id),
  action text not null,
  actor_id uuid references employees(id),
  before_data jsonb,
  after_data jsonb,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists tax_invoice_request_history_req on tax_invoice_request_history(request_id, created_at);
alter table tax_invoice_request_history enable row level security;
revoke all on tax_invoice_request_history from anon, authenticated;

-- งานในศูนย์งาน: เพิ่มชนิด tax_invoice (เขียนเงื่อนไขทั้งชุด)
alter table pos_work_items drop constraint if exists pos_work_items_source_kind_check;
alter table pos_work_items add constraint pos_work_items_source_kind_check
  check (source_kind in ('manual','deferred_sale','ow_sale','ow_transfer','ow_return','count_review','tax_invoice'));

insert into storage.buckets (id, name, public) values ('tax-invoice-files', 'tax-invoice-files', false) on conflict (id) do nothing;

-- ── ตัวคำนวณ ──
-- วันทำการที่ n หลังวันเริ่ม (ไม่นับวันเริ่ม · ข้าม ส-อา + วันหยุดที่เปิดใช้)
create or replace function pos_taxinv_add_business_days(p_start date, p_days int)
returns date language plpgsql stable security definer set search_path = public, pg_temp as $$
declare d date := p_start; n int := 0;
begin
  if p_start is null then return null; end if;
  if coalesce(p_days, 0) <= 0 then return p_start; end if;
  loop
    d := d + 1;
    if extract(isodow from d) < 6 and not exists (select 1 from pos_holidays h where h.holiday_date = d and h.is_active) then
      n := n + 1;
    end if;
    exit when n >= p_days or d > p_start + 400;
  end loop;
  return d;
end $$;

-- เลขประจำตัวผู้เสียภาษี 13 หลัก + หลักตรวจสอบ (mod 11)
create or replace function pos_taxinv_tax_id_ok(p_tax text)
returns boolean language plpgsql immutable set search_path = public, pg_temp as $$
declare s int := 0; i int;
begin
  if p_tax is null or p_tax !~ '^\d{13}$' then return false; end if;
  for i in 1..12 loop s := s + substr(p_tax, i, 1)::int * (14 - i); end loop;
  return (11 - s % 11) % 10 = substr(p_tax, 13, 1)::int;
end $$;

-- ผู้รับงาน/แจ้งเตือน = ผู้มี taxinv.manage (ติ๊กรายคน หรือ ตำแหน่ง HQ ที่ไม่ถูกห้าม) · ไม่มีเลย → เจ้าของกิจการ
create or replace function pos_taxinv_recipients()
returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  with m as (
    select e.id, e.role::text as role from employees e
     where e.status = 'active' and e.app_access is not false
       and coalesce(e.permission_overrides->>'taxinv.manage', '') <> 'deny'
       and (e.permission_overrides->>'taxinv.manage' = 'allow' or e.role::text in ('hq', 'owner'))
  )
  select id from (
    select id, role from m where role <> 'owner' or not exists (select 1 from m where role <> 'owner')
  ) x order by (role = 'owner'), id limit 30
$$;

-- ── สร้าง / แก้คำขอจากหน้าร้าน ──
--   p_data: name, buyer_type(person|company), tax_id, branch_no, address_line, subdistrict, district, province, postcode,
--           email, phone, note, order_date(YYYY-MM-DD), store_name, platform, late_reason
create or replace function pos_taxinv_upsert(p_actor uuid, p_order uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o orders; cur tax_invoice_requests; v_id uuid; v_tax text; v_bno text; v_buyer jsonb; v_email text; v_pc text;
  v_today date := (now() at time zone 'Asia/Bangkok')::date; v_bill date; v_od date; v_deadline date; v_due date;
  v_late boolean; v_has boolean; v_mode text; v_reason text; v_addr text; v_bkk boolean; v_task uuid; v_lead uuid; r uuid; v_title text; v_new jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'taxinv_order_not_found'; end if;
  if o.status not in ('completed', 'partially_refunded') then raise exception 'taxinv_order_not_eligible'; end if;
  if not pos_work_branch_access(p_actor, o.branch_id) then raise exception 'taxinv_branch_forbidden'; end if;

  v_tax := regexp_replace(coalesce(p_data->>'tax_id', ''), '\D', '', 'g');
  if length(btrim(coalesce(p_data->>'name', ''))) < 2 then raise exception 'taxinv_name'; end if;
  if length(v_tax) <> 13 then raise exception 'taxinv_tax_id'; end if;
  if not pos_taxinv_tax_id_ok(v_tax) then raise exception 'taxinv_tax_checksum'; end if;
  v_bno := regexp_replace(coalesce(p_data->>'branch_no', ''), '\D', '', 'g');
  if length(v_bno) > 5 then raise exception 'taxinv_branch_no'; end if;
  v_bno := lpad(coalesce(nullif(v_bno, ''), '0'), 5, '0');
  v_email := lower(btrim(coalesce(p_data->>'email', '')));
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 200 then raise exception 'taxinv_email'; end if;
  if length(btrim(coalesce(p_data->>'address_line', ''))) < 1 or length(btrim(coalesce(p_data->>'district', ''))) < 2
     or length(btrim(coalesce(p_data->>'province', ''))) < 2 then raise exception 'taxinv_address'; end if;
  v_pc := btrim(coalesce(p_data->>'postcode', ''));
  if v_pc !~ '^[1-9]\d{4}$' then raise exception 'taxinv_postcode'; end if;

  v_bill := (coalesce(o.sale_occurred_at, o.created_at) at time zone 'Asia/Bangkok')::date;
  begin v_od := coalesce(nullif(p_data->>'order_date', '')::date, v_bill);
  exception when others then raise exception 'taxinv_order_date'; end;
  if v_od > v_today or v_od < v_today - 400 then raise exception 'taxinv_order_date'; end if;
  v_deadline := v_od + 6;
  v_due := pos_taxinv_add_business_days(v_od, 15);
  v_reason := nullif(left(btrim(coalesce(p_data->>'late_reason', '')), 500), '');

  v_bkk := coalesce(p_data->>'province', '') ~ '(กรุงเทพ|Bangkok)';
  v_addr := concat_ws(' ', btrim(p_data->>'address_line'),
    case when coalesce(btrim(p_data->>'subdistrict'), '') <> '' then (case when v_bkk then 'แขวง' else 'ตำบล' end) || btrim(p_data->>'subdistrict') end,
    (case when v_bkk then 'เขต' else 'อำเภอ' end) || btrim(p_data->>'district'),
    (case when v_bkk then '' else 'จังหวัด' end) || btrim(p_data->>'province'), v_pc);
  v_buyer := jsonb_build_object('name', left(btrim(p_data->>'name'), 200),
    'buyer_type', case when p_data->>'buyer_type' = 'company' then 'company' else 'person' end,
    'tax_id', v_tax, 'branch_no', v_bno, 'address', left(v_addr, 500),
    'address_line', left(btrim(p_data->>'address_line'), 300), 'subdistrict', left(btrim(coalesce(p_data->>'subdistrict', '')), 100),
    'district', left(btrim(p_data->>'district'), 100), 'province', left(btrim(p_data->>'province'), 100), 'postcode', v_pc,
    'phone', nullif(left(btrim(coalesce(p_data->>'phone', '')), 30), ''));

  select * into cur from tax_invoice_requests where order_id = o.id and status in ('pending', 'in_progress', 'issued') for update;
  v_has := found;
  if v_has and cur.status = 'issued' then raise exception 'taxinv_already_issued'; end if;
  if exists (select 1 from tax_invoices where order_id = o.id and status = 'issued') then raise exception 'taxinv_already_issued'; end if;

  -- เกินกำหนดขอ (นับจากวันสั่งซื้อที่กรอก · แก้คำขอเดิมใช้ธงเดิมถ้าสร้างทันกำหนด)
  v_late := case when v_has then (cur.created_at at time zone 'Asia/Bangkok')::date > v_deadline else v_today > v_deadline end;
  if v_late then
    select coalesce(value->>'late_mode', 'warn') into v_mode from settings where key = 'taxinv.policy';
    if coalesce(v_mode, 'warn') = 'block' and not v_has then raise exception 'taxinv_late_blocked'; end if;
    if v_reason is null and not (v_has and cur.late_reason is not null) then raise exception 'taxinv_late_reason'; end if;
  end if;

  if v_has then
    update tax_invoice_requests set buyer = v_buyer, email = v_email, note = nullif(left(btrim(coalesce(p_data->>'note', '')), 1000), ''),
      order_date = v_od, request_deadline = v_deadline, due_date = v_due, is_late = v_late,
      late_reason = case when v_late then coalesce(v_reason, cur.late_reason) else null end,
      store_name = coalesce(nullif(left(btrim(coalesce(p_data->>'store_name', '')), 200), ''), cur.store_name),
      platform = coalesce(nullif(left(btrim(coalesce(p_data->>'platform', '')), 200), ''), cur.platform),
      source = case when cur.source = 'customer_link' and cur.requested_by is null then 'pos' else cur.source end,
      requested_by = coalesce(cur.requested_by, p_actor), version = cur.version + 1, updated_at = now()
     where id = cur.id returning to_jsonb(tax_invoice_requests.*) into v_new;
    insert into tax_invoice_request_history(request_id, action, actor_id, before_data, after_data, note)
    values (cur.id, 'corrected', p_actor, to_jsonb(cur) - 'file_path', v_new - 'file_path', case when v_od <> v_bill then 'วันสั่งซื้อต่างจากวันที่บิล ' || v_bill end);
    if cur.work_item_id is not null then
      update pos_work_items set due_at = ((v_due - 2)::timestamp + time '17:00') at time zone 'Asia/Bangkok', version = version + 1, updated_at = now()
       where id = cur.work_item_id and status not in ('done', 'cancelled');
    end if;
    return jsonb_build_object('id', cur.id, 'status', cur.status, 'corrected', true, 'request_deadline', v_deadline, 'due_date', v_due, 'is_late', v_late);
  end if;

  insert into tax_invoice_requests(order_id, buyer, contact, status, source, branch_id, order_date, bill_date, request_deadline, due_date,
    is_late, late_reason, email, store_name, platform, note, amount_total, amount_vat, requested_by)
  values (o.id, v_buyer, v_email, 'pending', 'pos', o.branch_id, v_od, v_bill, v_deadline, v_due, v_late, case when v_late then v_reason end, v_email,
    nullif(left(btrim(coalesce(p_data->>'store_name', '')), 200), ''), nullif(left(btrim(coalesce(p_data->>'platform', '')), 200), ''),
    nullif(left(btrim(coalesce(p_data->>'note', '')), 1000), ''), o.grand_total, o.vat_amount, p_actor)
  returning id into v_id;
  insert into tax_invoice_request_history(request_id, action, actor_id, after_data, note)
  values (v_id, 'created', p_actor, (select to_jsonb(t) from tax_invoice_requests t where t.id = v_id),
    concat_ws(' · ', case when v_late then 'เกินกำหนดขอ 7 วัน' end, case when v_od <> v_bill then 'วันสั่งซื้อต่างจากวันที่บิล ' || v_bill end));

  -- งาน + แจ้งเตือนผู้ดูแลคำขอ
  v_title := left('ขอใบกำกับภาษี · บิล ' || o.order_no || ' · ' || (v_buyer->>'name') || case when v_late then ' · เกินกำหนด' else '' end, 200);
  select x into v_lead from pos_taxinv_recipients() x limit 1;
  if v_lead is not null then
    insert into pos_work_items(branch_id, created_by, assigned_to, title, description, priority, due_at, source_kind, source_id)
    values (o.branch_id, p_actor, v_lead, v_title,
      'ออกใบกำกับภาษีในระบบบัญชี ส่งอีเมลถึง ' || v_email || ' ภายใน ' || to_char(v_due, 'DD/MM/YYYY') ||
      ' (15 วันทำการ) แล้วบันทึกเลขที่/ไฟล์ที่ หลังบ้าน › ยอดขาย › คำขอใบกำกับภาษี',
      case when v_late then 'high' else 'normal' end, ((v_due - 2)::timestamp + time '17:00') at time zone 'Asia/Bangkok', 'tax_invoice', v_id)
    on conflict (source_kind, source_id) do nothing
    returning id into v_task;
    update tax_invoice_requests set work_item_id = v_task where id = v_id;
    for r in select x from pos_taxinv_recipients() x loop
      insert into pos_work_notifications(recipient_id, task_id, event_key, title)
      values (r, v_task, 'taxinv:' || v_id || ':new', 'คำขอใบกำกับภาษีใหม่: ' || v_title) on conflict do nothing;
    end loop;
  end if;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('tax_invoice_request', p_actor, o.branch_id, 'tax_invoice_requests', v_id, o.order_no,
    jsonb_build_object('source', 'pos', 'late', v_late, 'due_date', v_due));
  return jsonb_build_object('id', v_id, 'status', 'pending', 'corrected', false, 'request_deadline', v_deadline, 'due_date', v_due, 'is_late', v_late);
end $$;

-- ── หลังบ้าน: เริ่มดำเนินการ / บันทึกออกแล้ว / แนบไฟล์ / ยกเลิก ──
--   p_action: start | issue {invoice_no, issued_date, sent_to_email} | attach {file_path, file_name} | cancel {reason} | reopen
create or replace function pos_taxinv_action(p_actor uuid, p_id uuid, p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cur tax_invoice_requests; v_new jsonb; v_no text; v_date date; v_mail text; v_reason text;
begin
  perform pos_assert_actor_active(p_actor);
  select * into cur from tax_invoice_requests where id = p_id for update;
  if not found then raise exception 'taxinv_not_found'; end if;
  if p_action = 'start' then
    if cur.status <> 'pending' then raise exception 'taxinv_bad_state'; end if;
    update tax_invoice_requests set status = 'in_progress', started_by = p_actor, started_at = now(), version = version + 1, updated_at = now() where id = p_id;
    if cur.work_item_id is not null then
      update pos_work_items set status = 'in_progress', version = version + 1, updated_at = now() where id = cur.work_item_id and status = 'todo';
    end if;
  elsif p_action = 'issue' then
    if cur.status not in ('pending', 'in_progress', 'issued') then raise exception 'taxinv_bad_state'; end if;
    v_no := nullif(left(btrim(coalesce(p_data->>'invoice_no', '')), 60), '');
    if v_no is null then raise exception 'taxinv_invoice_no'; end if;
    begin v_date := coalesce(nullif(p_data->>'issued_date', '')::date, (now() at time zone 'Asia/Bangkok')::date);
    exception when others then raise exception 'taxinv_issued_date'; end;
    if v_date > (now() at time zone 'Asia/Bangkok')::date + 1 then raise exception 'taxinv_issued_date'; end if;
    v_mail := nullif(lower(btrim(coalesce(p_data->>'sent_to_email', ''))), '');
    if v_mail is not null and v_mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'taxinv_email'; end if;
    update tax_invoice_requests set status = 'issued', external_invoice_no = v_no, issued_date = v_date, sent_to_email = coalesce(v_mail, cur.email),
      issued_by = p_actor, issued_at = now(), started_by = coalesce(started_by, p_actor), started_at = coalesce(started_at, now()),
      version = version + 1, updated_at = now() where id = p_id;
    if cur.work_item_id is not null then
      update pos_work_items set status = 'done', completed_at = now(), version = version + 1, updated_at = now() where id = cur.work_item_id and status not in ('done', 'cancelled');
    end if;
  elsif p_action = 'attach' then
    if cur.status in ('cancelled', 'rejected') then raise exception 'taxinv_bad_state'; end if;
    if coalesce(p_data->>'file_path', '') !~ ('^' || p_id::text || '/') then raise exception 'taxinv_file'; end if;
    update tax_invoice_requests set file_path = p_data->>'file_path', file_name = left(coalesce(p_data->>'file_name', 'invoice.pdf'), 200),
      version = version + 1, updated_at = now() where id = p_id;
  elsif p_action = 'cancel' then
    if cur.status in ('cancelled', 'rejected') then raise exception 'taxinv_bad_state'; end if;
    v_reason := nullif(left(btrim(coalesce(p_data->>'reason', '')), 500), '');
    if v_reason is null then raise exception 'taxinv_cancel_reason'; end if;
    update tax_invoice_requests set status = 'cancelled', cancel_reason = v_reason, cancelled_by = p_actor, cancelled_at = now(),
      version = version + 1, updated_at = now() where id = p_id;
    if cur.work_item_id is not null then
      update pos_work_items set status = 'cancelled', version = version + 1, updated_at = now() where id = cur.work_item_id and status not in ('done', 'cancelled');
    end if;
  else
    raise exception 'taxinv_bad_action';
  end if;
  select to_jsonb(t) into v_new from tax_invoice_requests t where t.id = p_id;
  insert into tax_invoice_request_history(request_id, action, actor_id, before_data, after_data, note)
  values (p_id, p_action, p_actor, to_jsonb(cur) - 'file_path', v_new - 'file_path', case when p_action = 'cancel' then v_reason when p_action = 'attach' then p_data->>'file_name' end);
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, after_data)
  values ('tax_invoice_request_' || p_action, p_actor, cur.branch_id, 'tax_invoice_requests', p_id,
    jsonb_build_object('status', v_new->>'status', 'invoice_no', v_new->>'external_invoice_no'));
  return jsonb_build_object('id', p_id, 'status', v_new->>'status', 'version', (v_new->>'version')::int);
end $$;

-- ── คำขอจากลิงก์ใบเสร็จ (0069) — เขียนใหม่ทั้งฟังก์ชัน ลายเซ็นเดิม · ใช้สถานะ active ชุดใหม่ + เติมวันกำหนด ──
create or replace function pos_request_tax_invoice(p_order uuid, p_buyer jsonb, p_contact text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; cur tax_invoice_requests; v_buyer jsonb; v_tax text; v_who uuid; v_task uuid; v_id uuid; v_od date;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'tax_invoice_order_not_found'; end if;
  if o.status not in ('completed', 'partially_refunded') then raise exception 'tax_invoice_order_not_eligible'; end if;
  if exists (select 1 from tax_invoices where order_id = o.id and status = 'issued') then raise exception 'tax_invoice_already_issued'; end if;
  v_tax := regexp_replace(coalesce(p_buyer->>'tax_id', ''), '\D', '', 'g');
  if length(btrim(coalesce(p_buyer->>'name', ''))) < 2 then raise exception 'tax_invoice_buyer_name'; end if;
  if length(v_tax) <> 13 then raise exception 'tax_invoice_buyer_tax_id'; end if;
  if length(btrim(coalesce(p_buyer->>'address', ''))) < 10 then raise exception 'tax_invoice_buyer_address'; end if;
  v_buyer := jsonb_build_object('name', left(btrim(p_buyer->>'name'), 200), 'tax_id', v_tax,
    'branch_no', lpad(coalesce(nullif(regexp_replace(coalesce(p_buyer->>'branch_no', ''), '\D', '', 'g'), ''), '00000'), 5, '0'),
    'address', left(btrim(p_buyer->>'address'), 500), 'phone', nullif(left(btrim(coalesce(p_buyer->>'phone', '')), 30), ''));
  select * into cur from tax_invoice_requests where order_id = o.id and status in ('pending', 'in_progress', 'issued') for update;
  if found then
    if cur.status = 'issued' then raise exception 'tax_invoice_already_issued'; end if;
    update tax_invoice_requests set buyer = cur.buyer || v_buyer, contact = nullif(left(btrim(coalesce(p_contact, '')), 200), ''), version = version + 1, updated_at = now() where id = cur.id;
    insert into tax_invoice_request_history(request_id, action, after_data, note) values (cur.id, 'corrected', jsonb_build_object('buyer', v_buyer), 'ลูกค้าแก้ผ่านลิงก์ใบเสร็จ');
    return jsonb_build_object('id', cur.id, 'status', cur.status, 'updated', true);
  end if;
  v_od := (coalesce(o.sale_occurred_at, o.created_at) at time zone 'Asia/Bangkok')::date;
  v_who := pos_ow_issue_assignee(o.branch_id, null);
  if v_who is not null then
    insert into pos_work_items(branch_id, created_by, assigned_to, title, description, priority, due_at, source_kind)
    values (o.branch_id, v_who, v_who, left('ลูกค้าขอใบกำกับภาษีเต็มรูป · บิล ' || o.order_no, 200),
      'ลูกค้าขอผ่านลิงก์/QR บนใบเสร็จ: ' || (v_buyer->>'name') || ' (เลขผู้เสียภาษี ' || v_tax || ')' || chr(10) ||
      'ดูคิวที่ หลังบ้าน › ยอดขาย › คำขอใบกำกับภาษี', 'normal', now() + interval '24 hours', 'manual')
    returning id into v_task;
    insert into pos_work_activity(task_id, actor_id, action, body) values (v_task, null, 'linked', 'ระบบสร้างจากคำขอใบกำกับภาษีของลูกค้า');
  end if;
  insert into tax_invoice_requests(order_id, buyer, contact, work_item_id, source, branch_id, order_date, bill_date, request_deadline, due_date,
    is_late, amount_total, amount_vat)
  values (o.id, v_buyer, nullif(left(btrim(coalesce(p_contact, '')), 200), ''), v_task, 'customer_link', o.branch_id, v_od, v_od, v_od + 6,
    pos_taxinv_add_business_days(v_od, 15), (now() at time zone 'Asia/Bangkok')::date > v_od + 6, o.grand_total, o.vat_amount)
  returning id into v_id;
  insert into tax_invoice_request_history(request_id, action, after_data, note) values (v_id, 'created', jsonb_build_object('buyer', v_buyer), 'ลูกค้าขอผ่านลิงก์ใบเสร็จ');
  insert into audit_logs(action, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('tax_invoice_request', o.branch_id, 'tax_invoice_requests', v_id, o.order_no, jsonb_build_object('tax_id', v_tax));
  return jsonb_build_object('id', v_id, 'status', 'pending');
end $$;

-- แถวเดิม: เติมเส้นตาย/กำหนดส่ง
update tax_invoice_requests set request_deadline = order_date + 6, due_date = pos_taxinv_add_business_days(order_date, 15)
 where order_date is not null and due_date is null;

revoke all on function pos_taxinv_add_business_days(date, int), pos_taxinv_tax_id_ok(text), pos_taxinv_recipients(),
  pos_taxinv_upsert(uuid, uuid, jsonb), pos_taxinv_action(uuid, uuid, text, jsonb), pos_request_tax_invoice(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function pos_taxinv_add_business_days(date, int), pos_taxinv_tax_id_ok(text), pos_taxinv_recipients(),
  pos_taxinv_upsert(uuid, uuid, jsonb), pos_taxinv_action(uuid, uuid, text, jsonb), pos_request_tax_invoice(uuid, jsonb, text) to service_role;
