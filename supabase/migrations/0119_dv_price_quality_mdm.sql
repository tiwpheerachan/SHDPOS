-- =====================================================================
-- 0119 ข้อมูลใหม่จาก Dataverse (2 ธ.ค. 2569)
--   1) คุณภาพราคาของยอดขายออฟไลน์ (Lark): price_quality · reference_price · implied_discount (ค่าประมาณ ใช้กับข้อมูลย้อนหลังเท่านั้น)
--      legacy_sales_compact ส่งต่อไปหน้าเว็บ (ต่อท้ายรายการสินค้า: [..., ดัชนีคุณภาพราคา, ส่วนลดแฝง]) + รายชื่อ 'pqs'
--   2) แบรนด์ตาม MDM: ทีม Dataverse สั่งให้ใช้ brand_id จาก /master/skus (ตาม sku_id) เป็นหลัก ไม่ทำกฎแมปเอง
--      → ลบ alias "70" ที่เคยใส่เอง · ยอด Lark ที่มี sku_id ใช้แบรนด์ของ SKU ใน MDM
--   3) สภาพสินค้า: ใช้ condition จาก MDM ตรง ๆ (ทีม Dataverse แมป MKT-/grade ให้) · การอ่านจากรหัสเหลือเป็น "คำใบ้" (cond_hint) แสดงหลังบ้านเท่านั้น
-- =====================================================================
alter table legacy_sales_lines add column if not exists price_quality text;
alter table legacy_sales_lines add column if not exists reference_price numeric(14,2);
alter table legacy_sales_lines add column if not exists reference_price_source text;
alter table legacy_sales_lines add column if not exists implied_discount numeric(14,2);

alter table dv_skus add column if not exists cond_hint text;
alter table dv_skus add column if not exists cond_hint_grade text;

-- (2) แบรนด์ตาม MDM
delete from dv_brand_map where dv_brand_id = '70' and source = 'manual';
update legacy_sales_lines l set brand_id = d.brand_id
from dv_skus d where d.sku_id = l.sku_id and d.brand_id is not null and l.brand_id is distinct from d.brand_id;

-- (3) สภาพสินค้าตาม MDM: ค่าที่เคยอ่านจากรหัส → ย้ายไปเป็นคำใบ้ · ค่าที่ใช้กลับเป็นของ MDM
update dv_skus set cond_hint = case when cond_source = 'code' then cond end, cond_hint_grade = case when cond_source = 'code' then cond_grade end,
  cond = case when coalesce(condition, '') in ('normal', 'display', 'damaged', 'spare', 'sample', 'unreviewed') then condition else 'unreviewed' end,
  cond_grade = grade, cond_source = 'dataverse';
select pos_apply_dv_conditions();

-- (1) ส่งคุณภาพราคา/ส่วนลดแฝงไปกับยอดบีบอัด (อ่านกลับจากบรรทัดจริงด้วย line_id — ไม่เปลี่ยนรูปแบบ legacy_lines_norm)
create or replace function legacy_sales_compact(p_from date, p_to date, p_branches uuid[] default null, p_acl jsonb default null)
returns json language sql stable set search_path = public as $function$
  with n as (select * from (select * from legacy_lines_norm(p_from, p_to, p_branches) x0 where acl_ok(p_acl, x0.brand_id, x0.branch_id))),
  sk as (select sku_key, min(sku_name) nm, min(product_id::text) pid, min(brand_id::text) bid, row_number() over (order by sku_key) - 1 i from n group by sku_key),
  py as (select pay, row_number() over (order by pay) - 1 i from (select distinct coalesce(pay, '') pay from n) x),
  pe as (select n.person_key, coalesce(m.sample_name, min(n.person_name)) nm, m.employee_id::text eid, row_number() over (order by n.person_key) - 1 i
         from n left join dv_salesperson_map m on m.name_key = n.person_key where n.person_key is not null group by n.person_key, m.sample_name, m.employee_id),
  st as (select sale_type, row_number() over (order by sale_type) - 1 i from (select distinct sale_type from n where sale_type is not null) x),
  pqv as (select n.line_id, q.price_quality pq, q.implied_discount impl from n join legacy_sales_lines q on q.line_id = n.line_id),
  pq as (select pq, row_number() over (order by pq) - 1 i from (select distinct pq from pqv where pq is not null) x),
  li as (
    select n.*, sk.i si, py.i pi, coalesce(pe.i, -1) pei, coalesce(st.i, -1) sti, coalesce(pq.i, -1) pqi, coalesce(pqv.impl, 0) impl
    from n join sk using (sku_key) join py on py.pay = coalesce(n.pay, '')
    left join pe on pe.person_key = n.person_key left join st on st.sale_type = n.sale_type
    left join pqv on pqv.line_id = n.line_id left join pq on pq.pq = pqv.pq
  ),
  bl as (
    select coalesce(branch_id::text, 'lark:' || coalesce(place_key, 'unknown')) br, sale_date, bill_no, ret, bool_or(ev) ev, place_key,
           json_agg(json_build_array(si, qty, unit_price, discount, amount, pi, pei, sti, pqi, impl) order by line_id) items,
           min(order_source) osrc, min(edc_bank) edc, min(payment_bank) pbank,
           min(customer_id::text) cid, min(customer_name) cname, min(customer_phone) cphone
    from li group by coalesce(branch_id::text, 'lark:' || coalesce(place_key, 'unknown')), place_key, sale_date, bill_no, ret
  )
  select json_build_object(
    'skus', coalesce((select json_agg(json_build_array(sku_key, nm, pid, bid) order by i) from sk), '[]'),
    'pays', coalesce((select json_agg(pay order by i) from py), '[]'),
    'persons', coalesce((select json_agg(json_build_array(person_key, nm, eid) order by i) from pe), '[]'),
    'stypes', coalesce((select json_agg(sale_type order by i) from st), '[]'),
    'pqs', coalesce((select json_agg(pq order by i) from pq), '[]'),
    'places', coalesce((select json_object_agg(place_key, json_build_array(nm, ev)) from (select place_key, min(place_name) nm, bool_or(ev) ev from n where branch_id is null and place_key is not null group by place_key) p), '{}'),
    'bills', coalesce((select json_agg(json_build_array(br, sale_date, bill_no, case when ret then 1 else 0 end, case when ev then 1 else 0 end, items, coalesce(place_key, 'unknown'), osrc, edc, pbank, cid, cname, cphone) order by sale_date desc, bill_no) from bl), '[]')
  )
$function$;
