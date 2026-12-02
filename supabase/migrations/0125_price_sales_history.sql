-- =====================================================================
-- 0125 ประวัติ "ขายที่ราคาไหน ได้เท่าไร" ต่อ SKU (ใช้ในแผงตั้งราคา)
--   ราคาอ้างอิงของ Dataverse มักคงที่ทั้งช่วง → แบ่งช่วงจาก "ราคาที่ลูกค้าจ่ายจริงต่อชิ้น" (ปัดหลักสิบ)
--   points: ราคาจริง × ชิ้น/ยอด/บิล/วันแรก–วันล่าสุด · months: รายเดือน ราคาหลักที่ขาย (ชิ้นมากสุด) ต่ำสุด/สูงสุด/เฉลี่ย
--   รวม Lark (sku_id) + POS (สินค้าที่ dv_sku_id ตรง หรือ p_pos)
-- =====================================================================
create or replace function pos_price_sales_history(p_sku_id text, p_pos uuid default null) returns json
language sql stable security definer set search_path = public as $$
  with l as (
    select sale_date d, qty q, amount a, coalesce(order_no, line_id) bill, 'lark' src from legacy_sales_lines
    where p_sku_id is not null and sku_id = p_sku_id and status = 'normal' and qty > 0 and amount > 0
    union all
    select (o.created_at at time zone 'Asia/Bangkok')::date, i.qty, i.line_total, o.id::text, 'pos'
    from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id
    where (p.id = p_pos or (p_sku_id is not null and p.dv_sku_id = p_sku_id)) and o.status in ('completed', 'partially_refunded') and i.qty > 0 and i.line_total > 0 and not coalesce(i.is_gift, false)
  ),
  u as (select d, q, a, bill, src, round(a / q, -1) pp from l),
  mm as (select to_char(d, 'YYYY-MM') m, pp, sum(q) q, sum(a) a from u group by 1, 2),
  mode as (select distinct on (m) m, pp from mm order by m, q desc, pp desc)
  select json_build_object(
    'points', coalesce((select json_agg(json_build_object('price', pp, 'units', q, 'revenue', a, 'bills', b, 'first', f, 'last', t) order by pp desc) from (
      select pp, sum(q) q, sum(a) a, count(distinct bill) b, min(d) f, max(d) t from u group by pp) z), '[]'),
    'months', coalesce((select json_agg(json_build_object('m', z.m, 'units', z.q, 'revenue', z.a, 'avg', round(z.a / nullif(z.q, 0), 2), 'min', z.mn, 'max', z.mx, 'main', mode.pp) order by z.m) from (
      select to_char(d, 'YYYY-MM') m, sum(q) q, sum(a) a, min(pp) mn, max(pp) mx from u group by 1) z join mode on mode.m = z.m), '[]'),
    'total', (select json_build_object('units', coalesce(sum(q), 0), 'revenue', coalesce(sum(a), 0), 'first', min(d), 'last', max(d)) from u)
  )
$$;
revoke all on function pos_price_sales_history(text, uuid) from public, anon, authenticated;
grant execute on function pos_price_sales_history(text, uuid) to service_role;
