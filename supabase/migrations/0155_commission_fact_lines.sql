-- =====================================================================
-- 0155 ค่าคอมรายบรรทัดบิล (อ่านอย่างเดียว) — ใช้หน้า "ค่าคอมมิชชัน" แบบเจาะ แบรนด์ › สาขา › คน › สินค้า › บรรทัดบิล
--   pos_commission_fact_lines(p_lines, p_from, p_to) = เงื่อนไขเดียวกับ pos_commission_facts (0154) ทุกข้อ แต่คืนรายบรรทัด
--   (k, item, bill, bill_no, at, branch_id, seller, lname, product_id, sku_key, sku_name, qty, net, margin, is_legacy)
--   รวมตาม (k, seller, branch_id) แล้ว = แถวของ pos_commission_facts (ทดสอบใน scripts/test-commission-plans.ts)
--   ไม่เขียนข้อมูลใด ๆ · เรียกได้เฉพาะ service_role
-- =====================================================================
create or replace function pos_commission_fact_lines(p_lines jsonb, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with ln as (
    select x.k, coalesce(x.g, x.k) g, coalesce(x.prio, 2) prio, coalesce(x.ord, 0) ord,
      greatest(coalesce(x.f, p_from), p_from) f, least(coalesce(x.t, p_to), p_to) t, x.scope, x.brand_id, x.category_id,
      coalesce(x.product_ids, '{}') product_ids, coalesce(x.branch_ids, '{}') branch_ids, x.min_price,
      coalesce(x.no_discount, false) no_discount, coalesce(x.deduct_returns, true) deduct_returns, coalesce(nullif(x.channel, ''), 'all') channel,
      coalesce(x.new_cust, false) new_cust, coalesce(x.legacy, false) legacy
    from jsonb_to_recordset(coalesce(p_lines, '[]')) x(k text, g text, prio int, ord int, f timestamptz, t timestamptz, scope text, brand_id uuid, category_id uuid,
      product_ids uuid[], branch_ids uuid[], min_price numeric, no_discount boolean, deduct_returns boolean, channel text, new_cust boolean, legacy boolean)
  ), ord as (
    select o.id, o.order_no, o.branch_id, o.grand_total, o.channel::text channel, o.customer_id, coalesce(o.sale_occurred_at, o.created_at) at, o.salesperson_id, o.cashier_id,
      nullif((select sum(i.line_total) from order_items i where i.order_id = o.id and not coalesce(i.is_gift, false)), 0) lines_total
    from orders o
    where o.status in ('completed', 'partially_refunded') and coalesce(o.sale_occurred_at, o.created_at) >= p_from and coalesce(o.sale_occurred_at, o.created_at) < p_to
      and exists (select 1 from ln)
  ), pos as (
    select 'p:' || i.id::text item, ord.id::text bill, ord.order_no::text bill_no, null::text sku_key, null::text sku_name, ord.branch_id, ord.at, ord.channel, coalesce(i.salesperson_id, ord.salesperson_id, ord.cashier_id) emp,
      null::text lk, null::text lname, i.product_id, p.category_id, p.brand_id, i.qty, coalesce(i.returned_qty, 0) rq,
      i.line_total * coalesce(ord.grand_total / ord.lines_total, 1) net_full,
      (i.discount_amount > 0 or i.discount_percent > 0 or (ord.lines_total is not null and ord.grand_total < ord.lines_total - 0.005)) disc,
      i.unit_cost cost_unit, false is_legacy,
      case when ord.customer_id is null then false else not exists (
        select 1 from orders o2 where o2.customer_id = ord.customer_id and o2.status in ('completed', 'partially_refunded') and o2.id <> ord.id
          and coalesce(o2.sale_occurred_at, o2.created_at) < ord.at) end newc
    from ord join order_items i on i.order_id = ord.id left join products p on p.id = i.product_id
    where not coalesce(i.is_gift, false) and i.qty > 0
  ), leg as (
    select 'l:' || n.line_id item, coalesce(n.branch_id::text, 'lark:' || coalesce(n.place_key, '?')) || '|' || n.sale_date || '|' || n.bill_no bill, n.bill_no::text bill_no, n.sku_key::text sku_key, n.sku_name::text sku_name, n.branch_id,
      (n.sale_date::timestamp + interval '12 hours') at time zone 'Asia/Bangkok' at, case when n.ev then 'event' else 'offline' end channel,
      m.employee_id emp, n.person_key lk, n.person_name lname, n.product_id, p.category_id, coalesce(n.brand_id, p.brand_id, b.brand_id) brand_id,
      case when n.ret then -abs(n.qty) else n.qty end qty, 0::numeric rq, case when n.ret then -abs(n.amount) else n.amount end net_full,
      coalesce(n.discount, 0) > 0 disc, p.cost cost_unit, true is_legacy, false newc
    from legacy_lines_norm((p_from at time zone 'Asia/Bangkok')::date, ((p_to at time zone 'Asia/Bangkok') - interval '1 second')::date, null) n
      left join dv_salesperson_map m on m.name_key = n.person_key
      left join products p on p.id = n.product_id left join branches b on b.id = n.branch_id
    where exists (select 1 from ln where ln.legacy) and coalesce(n.qty, 0) <> 0
  ), it as (select * from pos union all select * from leg),
  m as (
    select distinct on (it.item, ln.g) ln.k, ln.deduct_returns, it.*
    from it join ln on it.at >= ln.f and it.at < ln.t
      and (cardinality(ln.branch_ids) = 0 or it.branch_id = any (ln.branch_ids))
      and (ln.legacy or not it.is_legacy)
      and ((ln.scope = 'sku' and it.product_id = any (ln.product_ids))
        or (ln.scope = 'category' and it.category_id = ln.category_id and (ln.brand_id is null or it.brand_id = ln.brand_id))
        or (ln.scope = 'brand' and it.brand_id = ln.brand_id))
      and (ln.channel = 'all' or it.channel = ln.channel or (ln.channel = 'online' and it.channel like 'online%'))
      and (not ln.no_discount or not it.disc)
      and (not ln.new_cust or it.newc)
      and (ln.min_price is null or (it.qty <> 0 and it.net_full / it.qty >= ln.min_price))
    where it.emp is not null or it.is_legacy
    order by it.item, ln.g, ln.prio, ln.ord
  ), v as (
    select m.k, m.item, m.bill, m.bill_no, m.at, m.product_id, m.sku_key, m.sku_name, m.branch_id, m.is_legacy, case when m.emp is not null then 'e:' || m.emp::text when m.lk is not null then 'n:' || m.lk else '?' end seller, m.lname,
      q.qe qty, case when m.qty <> 0 then m.net_full * q.qe / m.qty else 0 end net, m.cost_unit
    from m cross join lateral (select case
      when m.is_legacy then (case when m.qty < 0 and not m.deduct_returns then 0 else m.qty end)
      when m.deduct_returns then greatest(m.qty - m.rq, 0) else m.qty end qe) q
    where q.qe <> 0
  )
  -- รายบรรทัดบิล (ตัวเดียวกับ pos_commission_facts ทุกเงื่อนไข — รวมตาม k/คนขาย/สาขา แล้วได้ยอดเท่ากัน) → ฝั่งเซิร์ฟเวอร์แบ่งค่าคอมลงบรรทัด
  select coalesce(jsonb_agg(jsonb_build_array(k, item, bill, bill_no, at, branch_id, seller, lname, product_id, sku_key, sku_name, qty, round(net, 6),
    case when cost_unit is not null then round(net / 1.07 - cost_unit * qty, 6) end, is_legacy) order by at, item), '[]')
  from v
$$;

revoke all on function pos_commission_fact_lines(jsonb, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function pos_commission_fact_lines(jsonb, timestamptz, timestamptz) to service_role;
