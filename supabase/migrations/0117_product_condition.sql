-- =====================================================================
-- 0117 สภาพสินค้าในแคตตาล็อก POS (จากแคตตาล็อก Dataverse 0116)
--   products.unit_condition: normal | display | damaged | spare | sample | unreviewed — ขายเป็น "ของใหม่" ได้เฉพาะ normal
--   unit_grade: เกรดตัวโชว์ (a/b/c) · unit_condition_source: dataverse (ยืนยันใน MDM) | code (อ่านจากรหัส — ยังไม่ยืนยัน)
--   base_product_id: สินค้าของใหม่รุ่นเดียวกัน (ตัวโชว์/ชำรุด → ของใหม่) · dv_sku_id: sku_id ของ Dataverse
--   pos_apply_dv_conditions(): จับคู่ products.sku กับ dv_skus (sku_code / jst_sku_id) แล้วอัปเดต — เรียกหลังดึงแคตตาล็อกทุกครั้ง
-- =====================================================================
alter table products add column if not exists unit_condition text not null default 'normal';
alter table products drop constraint if exists products_unit_condition_check;
alter table products add constraint products_unit_condition_check check (unit_condition in ('normal', 'display', 'damaged', 'spare', 'sample', 'unreviewed'));
alter table products add column if not exists unit_grade text;
alter table products add column if not exists unit_condition_source text;
alter table products add column if not exists dv_sku_id text;
alter table products add column if not exists base_product_id uuid references products(id) on delete set null;

create or replace function pos_apply_dv_conditions() returns json
language plpgsql security definer set search_path = public as $$
declare v_n int; v_base int;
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
  -- ผูกรุ่นของใหม่: base_sku_id → products ที่ dv_sku_id ตรง
  update products p set base_product_id = b.id
  from dv_skus d join products b on b.dv_sku_id = d.base_sku_id
  where p.dv_sku_id = d.sku_id and d.base_sku_id is not null and p.base_product_id is distinct from b.id;
  get diagnostics v_base = row_count;
  return json_build_object('updated', v_n, 'linked', v_base);
end $$;
revoke all on function pos_apply_dv_conditions() from public, anon, authenticated;
grant execute on function pos_apply_dv_conditions() to service_role;
