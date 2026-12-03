-- =====================================================================
-- 0134 ประวัติสต๊อกสำหรับรายงาน (อ่านอย่างเดียว — ไม่แก้สมุดที่ล็อกไว้)
--   v_stock_history = สมุด stock_movements (ไม่รวมยอดยกมาของ 0133) + การเคลื่อนไหวคลังกลาง (pos_ow_movements) ที่เกิดก่อนติดตั้งตัวดัก
--   → ย้อนดูเข้า-ออกได้ตั้งแต่เริ่มใช้คลังกลาง · ยอดคงเหลือย้อนหลัง = ยอดปัจจุบัน − ผลรวมการเคลื่อนไหวหลังวันนั้น
-- =====================================================================
create or replace view v_stock_history as
  with t0 as (select coalesce(min(created_at), now()) t0 from stock_movements where type = 'opening' and ref_table = 'stock_levels')
  select m.id, m.branch_id, m.product_id, m.type::text type, m.qty_delta, m.ref_table, m.ref_no, m.ref_id, m.employee_id, m.note, m.occurred_at, false as backfill
  from stock_movements m where not (m.type = 'opening' and m.ref_table = 'stock_levels')
  union all
  select md5(o.source || o.move_key)::uuid, o.branch_id, o.product_id,
    case when o.move_key like 'reconcile%' then 'count_adjust' when o.qty_on_hand > 0 then 'transfer_in' else 'transfer_out' end,
    o.qty_on_hand, case when o.move_key like 'reconcile%' then 'pos_ow_movements' else 'transfers' end,
    case when o.move_key like 'reconcile%' then null else nullif(split_part(coalesce(o.ref, ''), ' ', 1), '') end, null, null,
    case when o.move_key like 'reconcile%' then 'ปรับยอดตามคลังกลาง (JST)' else coalesce(o.ref, 'โอนผ่านคลังกลาง') end, o.applied_at, true
  from pos_ow_movements o, t0 where o.qty_on_hand <> 0 and o.applied_at < t0.t0;
revoke all on v_stock_history from anon, authenticated;

create or replace function pos_stock_daily(p_branches uuid[], p_from date, p_to date, p_product uuid default null)
returns table(day date, qty_in numeric, qty_out numeric, by_type jsonb, closing_qty numeric, closing_value numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  with mv as (
    select (h.occurred_at at time zone 'Asia/Bangkok')::date d, h.type t, h.qty_delta q, h.qty_delta * coalesce(p.cost, 0) v
    from v_stock_history h join products p on p.id = h.product_id
    where (p_branches is null or h.branch_id = any(p_branches)) and (p_product is null or h.product_id = p_product)
  ), cur as (
    select coalesce(sum(sl.qty_on_hand), 0) q, coalesce(sum(sl.qty_on_hand * coalesce(p.cost, 0)), 0) v
    from stock_levels sl join products p on p.id = sl.product_id
    where (p_branches is null or sl.branch_id = any(p_branches)) and (p_product is null or sl.product_id = p_product)
  ), days as (select generate_series(p_from, p_to, interval '1 day')::date d)
  select days.d,
    coalesce((select sum(q) from mv where mv.d = days.d and q > 0), 0),
    coalesce((select -sum(q) from mv where mv.d = days.d and q < 0), 0),
    coalesce((select jsonb_object_agg(t, s) from (select t, sum(q) s from mv where mv.d = days.d group by t) x), '{}'::jsonb),
    (select cur.q from cur) - coalesce((select sum(q) from mv where mv.d > days.d), 0),
    (select cur.v from cur) - coalesce((select sum(v) from mv where mv.d > days.d), 0)
  from days order by 1
$$;
