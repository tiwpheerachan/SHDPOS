-- =====================================================================
-- 0131 ดึงคลังกลางล้มเหลว (statement timeout) — pos_apply_dv_conditions ช้าเกินหลังสินค้า POS เพิ่มจาก 51 → 4,859
--   เดิม join ด้วย lower(a)=lower(b) OR lower(c)=lower(b) → เทียบทีละคู่ ~65 ล้านครั้ง (เกิน 2 นาที)
--   ใหม่: 3 join ตรง (ผูกเดิม dv_sku_id → รหัส JST → รหัส MDM) + index บน lower() → hash join ไม่กี่ร้อย ms
--   ลำดับความสำคัญ: ผูกไว้แล้วชนะ (กันสลับตัว) · ยังไม่ผูก: รหัส JST ก่อน แล้วค่อยรหัส MDM (เหมือนเดิม)
-- =====================================================================
create index if not exists dv_skus_lower_code_idx on dv_skus (lower(sku_code));
create index if not exists dv_skus_lower_jst_idx on dv_skus (lower(jst_sku_id));
create index if not exists products_lower_sku_idx on products (lower(sku));

create or replace function pos_apply_dv_conditions() returns json
language plpgsql security definer set search_path = public as $$
declare v_n int; v_base int; v_brand int;
begin
  with cand as (
    select p.id, d.sku_id, d.cond, d.cond_grade, d.cond_source, 0 pri from products p join dv_skus d on d.sku_id = p.dv_sku_id
    union all
    select p.id, d.sku_id, d.cond, d.cond_grade, d.cond_source, 1 from products p join dv_skus d on lower(d.jst_sku_id) = lower(p.sku)
    union all
    select p.id, d.sku_id, d.cond, d.cond_grade, d.cond_source, 2 from products p join dv_skus d on lower(d.sku_code) = lower(p.sku)
  ),
  m as (select distinct on (id) * from cand order by id, pri, sku_id)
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
