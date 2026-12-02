-- =====================================================================
-- 0123 สินค้าจริง + SKU ย่อย (สี/ความจุ) สำหรับหน้าตั้งราคา
--   ลำดับ: 1) กลุ่มจาก Dataverse (หลาย SKU ใต้ product_id เดียวกัน — หลังทีม Dataverse publish การจัดกลุ่ม)
--          2) ระหว่างรอ: จับกลุ่มจากชื่อ (แบรนด์เดียวกัน · ตัดคำสี/ความจุออก) — แสดงว่า "จับกลุ่มอัตโนมัติ" ผู้ใช้เลือก SKU เองทุกครั้ง
-- =====================================================================
create or replace function sku_group_key(t text) returns text language sql immutable as $$
  select nullif(regexp_replace(replace(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(t, '')),
    '\d+\s*(gb|tb)|\d+\s*[+/]\s*\d+', ' ', 'g'),
    '\m(black|white|grey|gray|silver|blue|red|green|pink|gold|golden|purple|yellow|orange|beige|brown|navy|mint|rose|champagne|titanium|graphite|midnight|starlight|cream|ivory|khaki|lavender|teal|cyan|sky|dark|light|matte|space)\M', ' ', 'g'),
    '(สี)?(ดำ|ขาว|เทา|เงิน|ฟ้า|น้ำเงิน|แดง|เขียว|ชมพู|ทอง|ม่วง|เหลือง|ส้ม|น้ำตาล|ครีม)', ' ', 'g'),
    '+', 'plus'), '[^a-z0-9ก-๙]+', '', 'g'), '')
$$;

create or replace function pos_catalog_group(p_key text) returns json
language sql stable security definer set search_path = public as $$
  with me as (
    select d.sku_id, d.product_id, d.brand_id, d.cond, sku_group_key(d.sku_code) gk from dv_skus d where d.sku_id = p_key
  ),
  by_dv as (select d.sku_id from dv_skus d, me where d.product_id = me.product_id),
  by_name as (select d.sku_id from dv_skus d, me where me.gk is not null and d.brand_id = me.brand_id and d.cond = me.cond and sku_group_key(d.sku_code) = me.gk),
  pick as (
    select case when (select count(*) from by_dv) > 1 then 'dataverse' when (select count(*) from by_name) > 1 then 'name' else 'single' end mode
  ),
  ids as (
    select sku_id from by_dv where (select mode from pick) = 'dataverse'
    union select sku_id from by_name where (select mode from pick) = 'name'
    union select sku_id from me
  )
  select json_build_object(
    'mode', (select mode from pick),
    'skus', coalesce((select json_agg(row_to_json(x) order by x.is_me desc, x.sku_code) from (
      select d.sku_id key, d.sku_id, coalesce(p.sku, d.jst_sku_id, d.sku_code) sku, d.sku_code, coalesce(nullif(p.name_th, ''), dp.name_th, dp.name, d.sku_code) name,
             d.cond, d.cond_grade, p.id pos_id, p.price, p.is_active, p.image_url, p.cost, coalesce(p.brand_id, d.brand_id) brand_id, s.ref_price, s.avg_price_90d, s.units_90d,
             d.sku_id = p_key is_me
      from ids join dv_skus d on d.sku_id = ids.sku_id
      left join lateral (select * from products p0 where p0.dv_sku_id = d.sku_id order by p0.is_active desc limit 1) p on true
      left join dv_products dp on dp.product_id = d.product_id
      left join dv_sku_stats s on s.sku_id = d.sku_id) x), '[]'::json)
  )
$$;
revoke all on function pos_catalog_group(text) from public, anon, authenticated;
grant execute on function pos_catalog_group(text) to service_role;
