-- =====================================================================
-- 0121 แคตตาล็อกเต็มในหน้า "สินค้าและราคา" — ทุก SKU จาก Dataverse (MDM) + สินค้าใน POS
--   • สินค้า POS ที่ยังไม่มีแบรนด์ → เติมจาก MDM (ไม่ทับค่าที่ผู้ดูแลตั้งเอง)
--   • dv_sku_stats: ยอดขายต่อ SKU (Lark + POS) · ราคาเฉลี่ยที่ขายได้ · ราคาอ้างอิงล่าสุดจาก Dataverse · ขายล่าสุด · จำนวนสาขา
--   • pos_catalog_list(): ค้นหา/กรอง/เรียง/แบ่งหน้าที่ฐานข้อมูล · pos_catalog_detail(): รายละเอียด 1 SKU (ยอดรายเดือน · รายสาขา · สต๊อก · รุ่นเดียวกัน)
-- =====================================================================

-- (1) เติมแบรนด์จาก MDM ให้สินค้า POS ที่ยังว่าง (เรียกทุกครั้งหลังดึงแคตตาล็อก)
create or replace function pos_apply_dv_conditions() returns json
language plpgsql security definer set search_path = public as $$
declare v_n int; v_base int; v_brand int;
begin
  with m as (
    select distinct on (p.id) p.id, d.sku_id, d.cond, d.cond_grade, d.cond_source, d.base_sku_id
    from products p join dv_skus d on lower(d.sku_code) = lower(p.sku) or lower(d.jst_sku_id) = lower(p.sku)
    order by p.id, (lower(d.jst_sku_id) = lower(p.sku)) desc
  )
  update products p set unit_condition = m.cond, unit_grade = m.cond_grade, unit_condition_source = m.cond_source, dv_sku_id = m.sku_id, updated_at = now()
  from m where p.id = m.id
    and (p.unit_condition, coalesce(p.unit_grade, ''), coalesce(p.unit_condition_source, ''), coalesce(p.dv_sku_id, ''))
        is distinct from (m.cond, coalesce(m.cond_grade, ''), coalesce(m.cond_source, ''), m.sku_id);
  get diagnostics v_n = row_count;
  update products p set base_product_id = b.id
  from dv_skus d join products b on b.dv_sku_id = d.base_sku_id
  where p.dv_sku_id = d.sku_id and d.base_sku_id is not null and p.base_product_id is distinct from b.id;
  get diagnostics v_base = row_count;
  update products p set brand_id = d.brand_id, updated_at = now()
  from dv_skus d where p.dv_sku_id = d.sku_id and p.brand_id is null and d.brand_id is not null;
  get diagnostics v_brand = row_count;
  return json_build_object('updated', v_n, 'linked', v_base, 'brand_filled', v_brand);
end $$;
revoke all on function pos_apply_dv_conditions() from public, anon, authenticated;
grant execute on function pos_apply_dv_conditions() to service_role;

-- (2) สถิติต่อ SKU
create table if not exists dv_sku_stats (
  sku_id text primary key,
  units_all numeric, revenue_all numeric, bills_all int,
  units_90d numeric, revenue_90d numeric, bills_90d int,
  avg_price_90d numeric, ref_price numeric, ref_price_at date,
  last_sold date, branches_90d int,
  refreshed_at timestamptz not null default now()
);
alter table dv_sku_stats enable row level security;
revoke all on dv_sku_stats from anon, authenticated;

create or replace function refresh_dv_sku_stats() returns int
language plpgsql security definer set search_path = public as $$
declare v int; d90 date := (now() at time zone 'Asia/Bangkok')::date - 90;
begin
  delete from dv_sku_stats where true;
  insert into dv_sku_stats (sku_id, units_all, revenue_all, bills_all, units_90d, revenue_90d, bills_90d, avg_price_90d, ref_price, ref_price_at, last_sold, branches_90d)
  with l as (
    select sku_id, sale_date, branch_id, coalesce(order_no, line_id) bill, qty, amount, reference_price
    from legacy_sales_lines where sku_id is not null and status = 'normal' and coalesce(amount, 0) > 0
    union all
    select p.dv_sku_id, (o.created_at at time zone 'Asia/Bangkok')::date, o.branch_id, o.id::text, i.qty, i.line_total, null
    from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id
    where p.dv_sku_id is not null and o.status in ('completed', 'partially_refunded') and i.line_total > 0
  ),
  r as (select distinct on (sku_id) sku_id, reference_price, sale_date from legacy_sales_lines where sku_id is not null and reference_price > 0 order by sku_id, sale_date desc)
  select l.sku_id, sum(l.qty), sum(l.amount), count(distinct l.bill),
         sum(l.qty) filter (where l.sale_date >= d90), sum(l.amount) filter (where l.sale_date >= d90), count(distinct l.bill) filter (where l.sale_date >= d90),
         case when sum(l.qty) filter (where l.sale_date >= d90) > 0 then sum(l.amount) filter (where l.sale_date >= d90) / sum(l.qty) filter (where l.sale_date >= d90) end,
         max(r.reference_price), max(r.sale_date), max(l.sale_date), count(distinct l.branch_id) filter (where l.sale_date >= d90)
  from l left join r on r.sku_id = l.sku_id group by l.sku_id;
  get diagnostics v = row_count;
  return v;
end $$;
revoke all on function refresh_dv_sku_stats() from public, anon, authenticated;
grant execute on function refresh_dv_sku_stats() to service_role;
select refresh_dv_sku_stats();

-- (3) รายการแคตตาล็อก (แบ่งหน้าที่ฐานข้อมูล)
create or replace function pos_catalog_list(
  p_q text default null, p_brands uuid[] default null, p_allow_nobrand boolean default true,
  p_brand uuid default null, p_cond text default null, p_pos text default 'all', p_sort text default 'revenue',
  p_limit int default 60, p_offset int default 0
) returns json language sql stable security definer set search_path = public as $$
  with stock as (select product_id, sum(qty_on_hand) on_hand, count(*) filter (where qty_on_hand > 0) branches from stock_levels group by 1),
  base as (
    select d.sku_id as key, d.sku_id, coalesce(p.sku, d.jst_sku_id, d.sku_code) sku, d.sku_code,
           coalesce(nullif(p.name_th, ''), dp.name_th, dp.name, d.sku_code) name, coalesce(dp.name_en, p.name_en) name_en, dp.name_zh,
           coalesce(p.brand_id, d.brand_id) brand_id, d.brand_dv, d.cond, d.cond_grade, d.cond_hint, d.cond_hint_grade, d.base_sku_id, d.serial_tracking, d.variant_id, d.product_id dv_product_id,
           p.id pos_id, p.price, p.is_active, p.track_serial, p.image_url, p.kind, p.category_id, p.cost,
           st.on_hand, st.branches stock_branches, s.units_90d, s.revenue_90d, s.bills_90d, s.avg_price_90d, s.ref_price, s.last_sold, s.units_all, s.revenue_all, s.branches_90d
    from dv_skus d
    left join lateral (select * from products p0 where p0.dv_sku_id = d.sku_id order by p0.is_active desc limit 1) p on true
    left join dv_products dp on dp.product_id = d.product_id
    left join dv_sku_stats s on s.sku_id = d.sku_id
    left join stock st on st.product_id = p.id
    union all
    select 'pos:' || p.id, null, p.sku, p.sku, p.name_th, p.name_en, null, p.brand_id, null, p.unit_condition, p.unit_grade, null, null, null, null, null, null,
           p.id, p.price, p.is_active, p.track_serial, p.image_url, p.kind, p.category_id, p.cost,
           st.on_hand, st.branches, null, null, null, null, null, null, null, null, null
    from products p left join stock st on st.product_id = p.id where p.dv_sku_id is null
  ),
  f as (
    select b.*, br.name brand_name, br.origin brand_origin from base b left join brands br on br.id = b.brand_id
    where (p_brands is null or b.brand_id = any (p_brands) or (b.brand_id is null and p_allow_nobrand))
      and (p_brand is null or b.brand_id = p_brand)
      and (p_cond is null or (p_cond = 'not_normal' and b.cond <> 'normal') or b.cond = p_cond)
      and (p_pos = 'all' or (p_pos = 'in' and b.pos_id is not null) or (p_pos = 'active' and b.is_active) or (p_pos = 'not_in' and b.pos_id is null)
           or (p_pos = 'noprice' and b.pos_id is not null and coalesce(b.price, 0) <= 0) or (p_pos = 'selling' and coalesce(b.units_90d, 0) > 0))
      and (p_q is null or p_q = '' or b.sku ilike '%' || p_q || '%' or b.sku_code ilike '%' || p_q || '%' or b.name ilike '%' || p_q || '%' or coalesce(b.name_en, '') ilike '%' || p_q || '%')
  )
  select json_build_object(
    'total', (select count(*) from f),
    'summary', (select json_build_object('in_pos', count(*) filter (where pos_id is not null), 'active', count(*) filter (where is_active), 'normal', count(*) filter (where cond = 'normal'),
                 'selling', count(*) filter (where coalesce(units_90d, 0) > 0), 'revenue_90d', coalesce(sum(revenue_90d), 0), 'noprice', count(*) filter (where pos_id is not null and coalesce(price, 0) <= 0)) from f),
    'rows', coalesce((select json_agg(row_to_json(x)) from (
      select * from f order by
        case when p_sort = 'name' then name end asc nulls last,
        case when p_sort = 'price' then coalesce(price, ref_price, avg_price_90d) end desc nulls last,
        case when p_sort = 'last_sold' then last_sold end desc nulls last,
        case when p_sort = 'stock' then on_hand end desc nulls last,
        case when p_sort = 'units' then units_90d end desc nulls last,
        revenue_90d desc nulls last, revenue_all desc nulls last, name asc
      limit greatest(1, least(p_limit, 200)) offset greatest(0, p_offset)) x), '[]'::json)
  )
$$;
revoke all on function pos_catalog_list(text, uuid[], boolean, uuid, text, text, text, int, int) from public, anon, authenticated;
grant execute on function pos_catalog_list(text, uuid[], boolean, uuid, text, text, text, int, int) to service_role;

-- (4) รายละเอียด 1 SKU
create or replace function pos_catalog_detail(p_key text) returns json
language sql stable security definer set search_path = public as $$
  with k as (select case when p_key like 'pos:%' then null else p_key end sku_id, case when p_key like 'pos:%' then substring(p_key from 5)::uuid end pos_id),
  d as (select d.* from dv_skus d, k where d.sku_id = k.sku_id),
  p as (select p.* from products p, k where p.id = k.pos_id or (k.sku_id is not null and p.dv_sku_id = k.sku_id) order by p.is_active desc limit 1)
  select json_build_object(
    'dv', (select row_to_json(d) from d),
    'dv_product', (select row_to_json(x) from dv_products x, d where x.product_id = d.product_id),
    'pos', (select row_to_json(p) from p),
    'stats', (select row_to_json(s) from dv_sku_stats s, k where s.sku_id = k.sku_id),
    'monthly', coalesce((select json_agg(json_build_array(m, u, a) order by m) from (
        select to_char(sale_date, 'YYYY-MM') m, sum(qty) u, sum(amount) a from legacy_sales_lines l, k
        where l.sku_id = k.sku_id and l.status = 'normal' and l.sale_date >= (now() at time zone 'Asia/Bangkok')::date - 365 group by 1) z), '[]'),
    'by_branch', coalesce((select json_agg(json_build_array(branch_id, place_name, u, a) order by a desc) from (
        select l.branch_id, min(l.place_name) place_name, sum(qty) u, sum(amount) a from legacy_sales_lines l, k
        where l.sku_id = k.sku_id and l.status = 'normal' and l.sale_date >= (now() at time zone 'Asia/Bangkok')::date - 90 group by 1 order by 4 desc limit 15) z), '[]'),
    'price_quality', coalesce((select json_object_agg(q, n) from (select coalesce(price_quality, 'unknown') q, count(*) n from legacy_sales_lines l, k where l.sku_id = k.sku_id group by 1) z), '{}'),
    'stock', coalesce((select json_agg(json_build_array(s.branch_id, s.qty_on_hand, s.qty_reserved) order by s.qty_on_hand desc) from stock_levels s, p where s.product_id = p.id and s.qty_on_hand <> 0), '[]'),
    'related', coalesce((select json_agg(json_build_object('sku_id', r.sku_id, 'sku_code', r.sku_code, 'cond', r.cond, 'grade', coalesce(r.cond_grade, r.cond_hint_grade), 'hint', r.cond_hint)) from (
        select r.* from dv_skus r, k, d where r.sku_id <> k.sku_id and (r.base_sku_id = k.sku_id or (d.base_sku_id is not null and (r.sku_id = d.base_sku_id or r.base_sku_id = d.base_sku_id))) limit 30) r), '[]')
  )
$$;
revoke all on function pos_catalog_detail(text) from public, anon, authenticated;
grant execute on function pos_catalog_detail(text) to service_role;
