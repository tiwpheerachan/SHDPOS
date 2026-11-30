-- 0106: หน้าลูกค้าคำนวณจากลูกค้า "ทุกคน" (เดิมหน้าเว็บโหลดแค่ 80 คนล่าสุดแล้วคิด KPI/กลุ่ม/อันดับจาก 80 คนนั้น)
--   pos_customer_stats   : ยอด/บิล/ซื้อล่าสุด/แบรนด์/กลุ่ม ของลูกค้าแต่ละคน (POS + Lark) ตามตัวกรอง — ใช้ภายใน
--   pos_customer_page    : แบ่งหน้า + เรียง + กรองกลุ่ม/ความถี่ ฝั่งฐานข้อมูล → {total, rows}
--   pos_customer_summary : ภาพรวมทั้งหมด (KPI, กลุ่ม, ช่วงซื้อล่าสุด, ช่วงยอด, ลูกค้ายอดสูง, เสี่ยงหาย)
--   กติกาเดียวกับเดิม: VIP = ยอด ≥ 50,000 หรือ ≥ 5 บิล · หายไป = ไม่ซื้อ > 180 วัน · ซื้อซ้ำ = ≥ 2 บิล
create or replace function pos_customer_stats(p_q text, p_branches uuid[], p_branch uuid, p_brand uuid)
returns table (id uuid, name text, phone text, email text, member_code text, points numeric, store_credit numeric, tier text, source text,
               orders int, spend numeric, last_at timestamptz, brand_ids uuid[], recency int, segment text)
language sql stable security definer set search_path = public as $$
  with c as (
    select c.* from customers c
    where (p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%' or c.member_code ilike '%' || p_q || '%' or c.email ilike '%' || p_q || '%')
      and (p_branches is null or c.first_branch_id = any(p_branches)
           or exists (select 1 from orders o where o.customer_id = c.id and o.branch_id = any(p_branches))
           or exists (select 1 from legacy_sales_lines l where l.customer_id = c.id and l.branch_id = any(p_branches)))
      and (p_branch is null or c.first_branch_id = p_branch
           or exists (select 1 from orders o where o.customer_id = c.id and o.branch_id = p_branch)
           or exists (select 1 from legacy_sales_lines l where l.customer_id = c.id and l.branch_id = p_branch))
      and (p_brand is null
           or exists (select 1 from legacy_sales_lines l where l.customer_id = c.id and l.brand_id = p_brand)
           or exists (select 1 from orders o join order_items i on i.order_id = o.id join products p on p.id = i.product_id where o.customer_id = c.id and p.brand_id = p_brand))
  ), lk as (
    select l.customer_id, count(distinct coalesce(l.place_key, '') || '|' || l.sale_date || '|' || coalesce(l.order_no, l.line_id)) bills,
           sum(case when l.channel = 'event' then abs(l.amount) else l.amount end) spend, max(l.sale_date) last_d,
           array_remove(array_agg(distinct l.brand_id), null) brands
    from legacy_sales_lines l join c on c.id = l.customer_id
    where not (l.channel <> 'event' and l.status = 'returned') group by l.customer_id
  ), po as (
    select o.customer_id, count(*) bills, sum(o.grand_total) spend, max(o.created_at) last_at,
           array_remove(array_agg(distinct p.brand_id), null) brands
    from orders o join c on c.id = o.customer_id
    left join order_items i on i.order_id = o.id left join products p on p.id = i.product_id
    where o.status not in ('voided', 'draft', 'refunded') group by o.customer_id
  ), s as (
    select c.id, c.name, c.phone, c.email, c.member_code, coalesce(c.points, 0)::numeric points, coalesce(c.store_credit, 0)::numeric store_credit, c.tier, c.source,
           (coalesce(lk.bills, 0) + coalesce(po.bills, 0))::int orders, coalesce(lk.spend, 0) + coalesce(po.spend, 0) spend,
           greatest((lk.last_d::text || 'T12:00:00+07:00')::timestamptz, po.last_at) last_at,
           array(select distinct unnest(coalesce(lk.brands, '{}') || coalesce(po.brands, '{}'))) brand_ids
    from c left join lk on lk.customer_id = c.id left join po on po.customer_id = c.id
  )
  select s.*, case when s.last_at is null then null else floor(extract(epoch from now() - s.last_at) / 86400)::int end recency,
         case when s.last_at is not null and now() - s.last_at > interval '180 days' and s.orders > 0 then 'lost'
              when s.spend >= 50000 or s.orders >= 5 then 'vip' when s.orders >= 2 then 'returning' else 'new' end segment
  from s
$$;

create or replace function pos_customer_page(p_q text default null, p_branches uuid[] default null, p_branch uuid default null, p_brand uuid default null,
  p_seg text default null, p_recency text default null, p_sort text default 'spend', p_offset int default 0, p_limit int default 100)
returns json language sql stable security definer set search_path = public as $$
  with s as (select * from pos_customer_stats(p_q, p_branches, p_branch, p_brand)),
  f as (
    select * from s
    where (p_seg is null or p_seg = 'all' or s.segment = p_seg)
      and (p_recency is null or p_recency = 'all'
           or (p_recency = '30' and s.recency <= 30) or (p_recency = '90' and s.recency <= 90)
           or (p_recency = 'stale' and s.recency > 180) or (p_recency = 'never' and s.recency is null))
  ), pg as (
    select f.*, (select coalesce(array_agg(b.name order by b.name), '{}') from brands b where b.id = any(f.brand_ids)) brand_names from f
    order by case when p_sort = 'name' then f.name end asc,
             case when p_sort = 'recent' then coalesce(f.recency, 1000000) end asc,
             case when p_sort = 'orders' then f.orders end desc,
             case when p_sort = 'points' then f.points end desc,
             f.spend desc, f.id
    offset greatest(0, coalesce(p_offset, 0)) limit greatest(1, least(coalesce(p_limit, 100), 100000))
  )
  select json_build_object('total', (select count(*) from f), 'all', (select count(*) from s),
    'segments', (select json_object_agg(segment, n) from (select segment, count(*) n from s group by 1) x),
    'rows', coalesce((select json_agg(pg) from pg), '[]'::json))
$$;

create or replace function pos_customer_summary(p_branches uuid[] default null, p_branch uuid default null, p_brand uuid default null)
returns json language sql stable security definer set search_path = public as $$
  with s as (select * from pos_customer_stats(null, p_branches, p_branch, p_brand)),
  b as (select * from s where orders > 0),
  ranked as (select spend, row_number() over (order by spend desc) rn, count(*) over () n from b),
  pick as (select s.id, s.name, s.phone, s.orders, s.spend, s.recency, s.segment, s.source from s)
  select json_build_object(
    'total', (select count(*) from s), 'buyers', (select count(*) from b),
    'repeat', (select count(*) from b where orders >= 2), 'spend', (select coalesce(sum(spend), 0) from b),
    'avg_orders', (select coalesce(avg(orders), 0) from b), 'points', (select coalesce(sum(points), 0) from s), 'credit', (select coalesce(sum(store_credit), 0) from s),
    'top20_share', (select case when sum(spend) > 0 then sum(spend) filter (where rn <= ceil(n * 0.2)) / sum(spend) else 0 end from ranked),
    'segments', (select json_object_agg(segment, n) from (select segment, count(*) n from s group by 1) x),
    'recency', json_build_array(
      (select count(*) from b where recency <= 30), (select count(*) from b where recency > 30 and recency <= 90),
      (select count(*) from b where recency > 90 and recency <= 180), (select count(*) from b where recency > 180 and recency <= 365),
      (select count(*) from b where recency > 365), (select count(*) from s where orders = 0)),
    'spend_bands', (select json_agg(json_build_object('n', n, 'sum', sm) order by k) from (
      select k, count(b.*) n, coalesce(sum(b.spend), 0) sm from generate_series(0, 4) k left join b on
        (k = 0 and b.spend < 1000) or (k = 1 and b.spend >= 1000 and b.spend < 5000) or (k = 2 and b.spend >= 5000 and b.spend < 20000)
        or (k = 3 and b.spend >= 20000 and b.spend < 50000) or (k = 4 and b.spend >= 50000) group by k) x),
    'top', (select coalesce(json_agg(t), '[]') from (select * from pick where orders > 0 order by spend desc limit 8) t),
    'at_risk', (select coalesce(json_agg(t), '[]') from (select * from pick where (segment = 'vip' or orders >= 2) and recency between 60 and 180 order by spend desc limit 6) t))
$$;

revoke all on function pos_customer_stats(text, uuid[], uuid, uuid) from public, anon, authenticated;
revoke all on function pos_customer_page(text, uuid[], uuid, uuid, text, text, text, int, int) from public, anon, authenticated;
revoke all on function pos_customer_summary(uuid[], uuid, uuid) from public, anon, authenticated;
