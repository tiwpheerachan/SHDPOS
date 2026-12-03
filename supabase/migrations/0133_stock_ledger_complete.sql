-- =====================================================================
-- 0133 สมุดสต๊อกครบทุกทาง — ทุกการเปลี่ยน qty_on_hand ต้องลงสมุด stock_movements
--   เดิม: ขาย/คืน/ยกเลิก/ปรับ/นับ ลงผ่าน apply_stock_movement แต่ "โอนผ่านคลังกลาง" และ "ปรับยอดตาม JST" ไม่ลง → ยอดคงเหลือสืบย้อนไม่ได้
--   ใหม่: ตัวดัก AFTER บน stock_levels ลงสมุดทุกครั้งที่ยอดเปลี่ยน (ยกเว้นที่ apply_stock_movement ลงเองแล้ว)
--         ผู้เรียกบอกที่มาผ่าน pos_ledger_ctx(type, ref_table, ref_no, note) · ไม่บอก = manual_adjust "ไม่ระบุที่มา" (เห็นในรายงานเพื่อตามแก้)
--   + ยอดยกมา (opening) ให้ทุกแถวที่ยอดคงเหลือ ≠ ผลรวมสมุด ณ วันที่ติดตั้ง → นับจากนี้ ผลรวมสมุด = ยอดคงเหลือเสมอ
--   + pos_stock_daily(): เข้า/ออกรายวันตามประเภท + ยอดคงเหลือสิ้นวัน (ย้อนจากยอดปัจจุบัน) สำหรับกราฟ
-- =====================================================================

create or replace function pos_ledger_ctx(p_type text, p_ref_table text default null, p_ref_no text default null, p_note text default null)
returns void language plpgsql set search_path = public, pg_temp as $$
begin
  perform set_config('pos.mv_type', coalesce(p_type, ''), true);
  perform set_config('pos.mv_ref_table', coalesce(p_ref_table, ''), true);
  perform set_config('pos.mv_ref_no', coalesce(left(p_ref_no, 120), ''), true);
  perform set_config('pos.mv_note', coalesce(left(p_note, 500), ''), true);
end $$;

create or replace function pos_stock_ledger_capture() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare d numeric; t text; who text; emp uuid;
begin
  d := new.qty_on_hand - case when tg_op = 'INSERT' then 0 else old.qty_on_hand end;
  if d = 0 or coalesce(current_setting('pos.mv_by_apply', true), '') = '1' then return null; end if;
  -- สมุดบันทึกครบยอดอยู่แล้ว (เช่น ลงยอดยกมาเองก่อนสร้างแถว) → ไม่ลงซ้ำ
  if (select coalesce(sum(qty_delta), 0) from stock_movements where branch_id = new.branch_id and product_id = new.product_id) = new.qty_on_hand then return null; end if;
  t := nullif(current_setting('pos.mv_type', true), '');
  if t is null or not (t = any(enum_range(null::movement_type)::text[])) then t := 'manual_adjust'; end if;
  who := nullif(current_setting('pos.actor', true), '');
  if who ~* '^[0-9a-f-]{36}$' then emp := who::uuid; end if;
  insert into stock_movements(branch_id, product_id, type, qty_delta, qty_after, ref_table, ref_no, employee_id, note)
  values (new.branch_id, new.product_id, t::movement_type, d, new.qty_on_hand,
    nullif(current_setting('pos.mv_ref_table', true), ''), nullif(current_setting('pos.mv_ref_no', true), ''), emp,
    coalesce(nullif(current_setting('pos.mv_note', true), ''), 'ปรับยอดโดยระบบ (ไม่ระบุที่มา)'));
  -- ใช้ครั้งเดียว — ไม่ให้ที่มาค้างไปติดการเปลี่ยนแปลงอื่นในทรานแซกชันเดียวกัน
  perform pos_ledger_ctx(null, null, null, null);
  return null;
end $$;
drop trigger if exists pos_stock_ledger_capture on stock_levels;
create trigger pos_stock_ledger_capture after insert or update of qty_on_hand on stock_levels for each row execute function pos_stock_ledger_capture();

create index if not exists stock_movements_branch_time on stock_movements(branch_id, occurred_at desc);
create index if not exists stock_movements_product_time on stock_movements(product_id, occurred_at desc);

-- apply_stock_movement (ทั้งตัว)
CREATE OR REPLACE FUNCTION public.apply_stock_movement(p_branch_id uuid, p_product_id uuid, p_type movement_type, p_qty_delta numeric, p_ref_table text DEFAULT NULL::text, p_ref_id uuid DEFAULT NULL::uuid, p_ref_no text DEFAULT NULL::text, p_employee_id uuid DEFAULT NULL::uuid, p_serial_id uuid DEFAULT NULL::uuid, p_unit_cost numeric DEFAULT NULL::numeric, p_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_after numeric;
  v_id uuid;
  v_stocked boolean;
begin
  select is_stocked into v_stocked from products where id = p_product_id;
  if coalesce(v_stocked, false) = false then
    return null;   -- สินค้าบริการ ไม่ตัดสต๊อก
  end if;

  insert into stock_levels(branch_id, product_id, qty_on_hand)
  values (p_branch_id, p_product_id, 0)
  on conflict (branch_id, product_id) do nothing;

  perform set_config('pos.mv_by_apply', '1', true);   -- ลงสมุดเองด้านล่าง (ข้อมูลอ้างอิงครบกว่า) → ตัวดักไม่ต้องลงซ้ำ
  update stock_levels
     set qty_on_hand = qty_on_hand + p_qty_delta,
         updated_at = now()
   where branch_id = p_branch_id and product_id = p_product_id
  returning qty_on_hand into v_after;
  perform set_config('pos.mv_by_apply', '0', true);

  insert into stock_movements(
    branch_id, product_id, serial_id, type, qty_delta, qty_after,
    unit_cost, ref_table, ref_id, ref_no, employee_id, note)
  values (
    p_branch_id, p_product_id, p_serial_id, p_type, p_qty_delta, v_after,
    p_unit_cost, p_ref_table, p_ref_id, p_ref_no, p_employee_id, p_note)
  returning id into v_id;

  -- แจ้งเตือนสต๊อกใกล้หมด
  perform check_low_stock(p_branch_id, p_product_id);

  return v_id;
end $function$;

-- pos_ow_apply_movement (ทั้งตัว)
CREATE OR REPLACE FUNCTION public.pos_ow_apply_movement(p_source text, p_key text, p_branch uuid, p_product uuid, p_onhand numeric, p_quarantine numeric, p_serials text[], p_serial_status text, p_ref text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare sn text; held text[];
begin
  if p_serial_status is not null and p_serial_status <> 'sold' and coalesce(p_ref,'') not like 'force:%' then
    select array_agg(s.serial_no) into held from serials s join orders o on o.id = s.sold_order_id
     where s.product_id = p_product and s.serial_no = any(coalesce(p_serials,'{}')) and s.status = 'sold'
       and o.status in ('completed','partially_refunded');
    if held is not null then return false; end if;
  end if;
  insert into pos_ow_movements(source, move_key, branch_id, product_id, qty_on_hand, qty_quarantine, serials, serial_status, ref)
  values (p_source, p_key, p_branch, p_product, coalesce(p_onhand,0), coalesce(p_quarantine,0), coalesce(p_serials,'{}'), p_serial_status, p_ref)
  on conflict (source, move_key) do nothing;
  if not found then return false; end if;
  -- สมุดสต๊อก: โอนเข้า/ออกผ่านคลังกลาง หรือปรับตาม JST (ตัวดักบน stock_levels ลงสมุดให้)
  perform pos_ledger_ctx(case when p_key like 'reconcile%' then 'count_adjust' when coalesce(p_onhand,0) >= 0 then 'transfer_in' else 'transfer_out' end,
    case when p_key like 'reconcile%' then 'pos_ow_movements' else 'transfers' end, nullif(split_part(coalesce(p_ref,''),' ',1),''),
    case when p_key like 'reconcile%' then 'ปรับ SN ตามคลังกลาง (JST)' else coalesce(p_ref,'โอนผ่านคลังกลาง') end);
  insert into stock_levels(branch_id, product_id, qty_on_hand, qty_quarantine)
  values (p_branch, p_product, coalesce(p_onhand,0), greatest(0, coalesce(p_quarantine,0)))
  on conflict (branch_id, product_id) do update set
    qty_on_hand = stock_levels.qty_on_hand + coalesce(p_onhand,0),
    qty_quarantine = greatest(0, stock_levels.qty_quarantine + coalesce(p_quarantine,0)),
    updated_at = now();
  if p_serial_status is not null then
    foreach sn in array coalesce(p_serials,'{}') loop
      insert into serials(product_id, serial_no, branch_id, status, received_at, note)
      values (p_product, sn, p_branch, p_serial_status::serial_status, case when p_serial_status in ('in_stock','defective') then now() end, p_ref)
      on conflict (product_id, serial_no) do update set branch_id = p_branch, status = p_serial_status::serial_status,
        received_at = case when p_serial_status in ('in_stock','defective') then now() else serials.received_at end,
        sold_order_id = case when p_serial_status = 'sold' then serials.sold_order_id end,
        sold_at = case when p_serial_status = 'sold' then serials.sold_at end,
        customer_id = case when p_serial_status = 'sold' then serials.customer_id end,
        note = p_ref, updated_at = now();
    end loop;
  end if;
  return true;
end $function$;

-- pos_ow_reconcile_stock (ทั้งตัว)
CREATE OR REPLACE FUNCTION public.pos_ow_reconcile_stock(p_source text, p_key text, p_branch uuid, p_product uuid, p_target numeric, p_ref text)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare cur numeric; d numeric;
begin
  if p_target is null or p_target < 0 then raise exception 'target must be >= 0'; end if;
  if exists (select 1 from pos_ow_movements where source = p_source and move_key = p_key) then return null; end if;
  select qty_on_hand into cur from stock_levels where branch_id = p_branch and product_id = p_product for update;
  if not found then
    if p_target = 0 then return 0; end if;
    insert into stock_levels(branch_id, product_id, qty_on_hand) values (p_branch, p_product, 0) on conflict (branch_id, product_id) do nothing;
    select qty_on_hand into cur from stock_levels where branch_id = p_branch and product_id = p_product for update;
  end if;
  d := p_target - cur;
  insert into pos_ow_movements(source, move_key, branch_id, product_id, qty_on_hand, qty_quarantine, serials, serial_status, ref)
  values (p_source, p_key, p_branch, p_product, d, 0, '{}', null, p_ref);
  if d <> 0 then perform pos_ledger_ctx('count_adjust', 'pos_ow_movements', null, 'ปรับยอดตามคลังกลาง (JST) · ' || coalesce(p_ref,'')); end if;
  if d <> 0 then update stock_levels set qty_on_hand = p_target, updated_at = now() where branch_id = p_branch and product_id = p_product; end if;
  return d;
end $function$;

-- ── ยอดยกมา: ปิดช่องว่างระหว่างยอดคงเหลือกับสมุด ณ ตอนติดตั้ง ──
insert into stock_movements(branch_id, product_id, type, qty_delta, qty_after, ref_table, note)
select sl.branch_id, sl.product_id, 'opening', sl.qty_on_hand - coalesce(m.s, 0), sl.qty_on_hand, 'stock_levels',
       'ยอดยกมา — เริ่มบันทึกเข้า-ออกครบทุกทาง (ก่อนหน้านี้รับโอน/ปรับตาม JST ไม่ได้ลงสมุด)'
from stock_levels sl left join (select branch_id, product_id, sum(qty_delta) s from stock_movements group by 1, 2) m using (branch_id, product_id)
where sl.qty_on_hand - coalesce(m.s, 0) <> 0;

-- ── รายวันสำหรับกราฟ: เข้า/ออกตามประเภท + ยอดคงเหลือสิ้นวัน (ชิ้น และมูลค่าตามต้นทุนปัจจุบัน) ──
create or replace function pos_stock_daily(p_branches uuid[], p_from date, p_to date, p_product uuid default null)
returns table(day date, qty_in numeric, qty_out numeric, by_type jsonb, closing_qty numeric, closing_value numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  with mv as (
    select (m.occurred_at at time zone 'Asia/Bangkok')::date d, m.type::text t, m.qty_delta q, m.qty_delta * coalesce(p.cost, 0) v
    from stock_movements m join products p on p.id = m.product_id
    where (p_branches is null or m.branch_id = any(p_branches)) and (p_product is null or m.product_id = p_product)
  ), cur as (
    select coalesce(sum(sl.qty_on_hand), 0) q, coalesce(sum(sl.qty_on_hand * coalesce(p.cost, 0)), 0) v
    from stock_levels sl join products p on p.id = sl.product_id
    where (p_branches is null or sl.branch_id = any(p_branches)) and (p_product is null or sl.product_id = p_product)
  ), days as (select generate_series(p_from, p_to, interval '1 day')::date d)
  select days.d,
    coalesce((select sum(q) from mv where mv.d = days.d and q > 0 and t <> 'opening'), 0),
    coalesce((select -sum(q) from mv where mv.d = days.d and q < 0 and t <> 'opening'), 0),
    coalesce((select jsonb_object_agg(t, s) from (select t, sum(q) s from mv where mv.d = days.d group by t) x), '{}'::jsonb),
    (select cur.q from cur) - coalesce((select sum(q) from mv where mv.d > days.d), 0),
    (select cur.v from cur) - coalesce((select sum(v) from mv where mv.d > days.d), 0)
  from days order by 1
$$;
