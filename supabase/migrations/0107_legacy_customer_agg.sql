-- 0107: สรุปยอด Lark ต่อลูกค้าไว้ล่วงหน้า (materialized view) — หน้าลูกค้าไม่ต้องรวม 7 หมื่นบรรทัดทุกครั้ง (1.8 วิ → เร็ว)
--   รีเฟรชหลังดึงข้อมูล Lark ทุกครั้ง (legacy_refresh_customer_agg) · ยอด POS ยังคิดสดเหมือนเดิม
create materialized view if not exists legacy_customer_agg as
  select l.customer_id, count(distinct coalesce(l.place_key, '') || '|' || l.sale_date || '|' || coalesce(l.order_no, l.line_id))::int bills,
         sum(case when l.channel = 'event' then abs(l.amount) else l.amount end) spend, max(l.sale_date) last_d,
         array_remove(array_agg(distinct l.brand_id), null) brands
  from legacy_sales_lines l
  where l.customer_id is not null and not (l.channel <> 'event' and l.status = 'returned')
  group by l.customer_id;
create unique index if not exists legacy_customer_agg_pk on legacy_customer_agg (customer_id);

create or replace function legacy_refresh_customer_agg() returns void language sql security definer set search_path = public as $$
  refresh materialized view concurrently legacy_customer_agg;
$$;
revoke all on function legacy_refresh_customer_agg() from public, anon, authenticated;
grant execute on function legacy_refresh_customer_agg() to service_role;
revoke all on legacy_customer_agg from public, anon, authenticated;

-- ใช้สรุปล่วงหน้าในตัวคำนวณสถิติลูกค้า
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
    select a.customer_id, a.bills, a.spend, a.last_d, a.brands from legacy_customer_agg a join c on c.id = a.customer_id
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

