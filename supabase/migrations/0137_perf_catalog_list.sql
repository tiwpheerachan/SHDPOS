-- 0137 perf: pos_catalog_list ช้า ~2-3 วิ — ในฟังก์ชัน SQL ตัวกรองที่เป็นพารามิเตอร์ (p_q is null or ...) ถูกดันเข้า CTE base
-- ทำให้ตัววางแผนคาดว่าได้ 1 แถว → nested loop สแกน dv_sku_stats 13k รอบ · แก้: base as materialized (ผลลัพธ์เหมือนเดิมทุกไบต์) → ~0.2 วิ
CREATE OR REPLACE FUNCTION public.pos_catalog_list(p_q text DEFAULT NULL::text, p_brands uuid[] DEFAULT NULL::uuid[], p_allow_nobrand boolean DEFAULT true, p_brand uuid DEFAULT NULL::uuid, p_cond text DEFAULT NULL::text, p_pos text DEFAULT 'all'::text, p_sort text DEFAULT 'revenue'::text, p_limit integer DEFAULT 60, p_offset integer DEFAULT 0)
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with stock as (select product_id, sum(qty_on_hand) on_hand, count(*) filter (where qty_on_hand > 0) branches from stock_levels group by 1),
  base as materialized (
    select d.sku_id as key, d.sku_id, coalesce(p.sku, d.jst_sku_id, d.sku_code) sku, d.sku_code,
           coalesce(nullif(p.name_th, ''), dv_name(dp.name_th, dp.name, d.sku_code)) name, coalesce(dp.name_en, p.name_en) name_en, dp.name_zh,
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
      limit greatest(1, least(p_limit, 5000)) offset greatest(0, p_offset)) x), '[]'::json)
  )
$function$

;
