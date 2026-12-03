-- =====================================================================
-- 0135 อ่านสมุดสต๊อก (รายงาน) — รายการเข้า-ออกพร้อม "ยอดหลังรายการ" ที่คำนวณจากประวัติทั้งหมดของสินค้า×สาขา
--   ยอดหลังรายการ = ยอดคงเหลือปัจจุบัน − ผลรวมการเคลื่อนไหวที่เกิดหลังรายการนั้น (ตรงกับยอดจริงเสมอ)
-- =====================================================================
create or replace function pos_stock_ledger(p_branches uuid[], p_product uuid, p_types text[], p_from timestamptz, p_to timestamptz, p_q text, p_limit int, p_offset int)
returns table(id uuid, occurred_at timestamptz, branch_id uuid, product_id uuid, sku text, name text, type text, qty_delta numeric, balance_after numeric,
  ref_table text, ref_no text, employee_id uuid, note text, backfill boolean, total bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  with h as (
    select v.*, sl.qty_on_hand - coalesce(sum(v.qty_delta) over (partition by v.branch_id, v.product_id order by v.occurred_at desc, v.id desc
             rows between unbounded preceding and 1 preceding), 0) bal
    from v_stock_history v join stock_levels sl on sl.branch_id = v.branch_id and sl.product_id = v.product_id
    where (p_branches is null or v.branch_id = any(p_branches)) and (p_product is null or v.product_id = p_product)
  ), f as (
    select h.*, p.sku, p.name_th from h join products p on p.id = h.product_id
    where (p_types is null or h.type = any(p_types)) and (p_from is null or h.occurred_at >= p_from) and (p_to is null or h.occurred_at < p_to)
      and (coalesce(p_q, '') = '' or p.sku ilike '%' || p_q || '%' or p.name_th ilike '%' || p_q || '%' or coalesce(h.ref_no, '') ilike '%' || p_q || '%')
  )
  select f.id, f.occurred_at, f.branch_id, f.product_id, f.sku, f.name_th, f.type, f.qty_delta, f.bal, f.ref_table, f.ref_no, f.employee_id, f.note, f.backfill, count(*) over ()
  from f order by f.occurred_at desc, f.id desc limit greatest(1, least(coalesce(p_limit, 200), 2000)) offset greatest(0, coalesce(p_offset, 0))
$$;
