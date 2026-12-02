-- =====================================================================
-- 0129 สร้างสินค้า POS จากคลังกลางทีละหลายรายการ (ตั้งราคาหลายรายการ/ตาราง Excel) — ใช้ pos_prepare_dv_product ทีละตัว ในธุรกรรมเดียว
--   ยังไม่เปิดขาย (is_active=false) · ผูกกับ SKU เดิมถ้ามีอยู่แล้ว · สูงสุด 1,000 ต่อครั้ง · ตัวที่ผิดพลาดรายงานกลับ ไม่ล้มทั้งชุด
-- =====================================================================
create or replace function pos_prepare_dv_products(p_actor uuid, p_sku_ids text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare sid text; r jsonb; out jsonb := '[]'::jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  if coalesce(array_length(p_sku_ids, 1), 0) > 1000 then raise exception 'prepare_batch_too_large'; end if;
  foreach sid in array coalesce(p_sku_ids, '{}') loop
    begin
      r := pos_prepare_dv_product(p_actor, sid);
      out := out || jsonb_build_object('sku_id', sid, 'id', r->>'id', 'created', (r->>'created')::boolean);
    exception when others then
      out := out || jsonb_build_object('sku_id', sid, 'error', sqlerrm);
    end;
  end loop;
  return out;
end $$;
revoke all on function pos_prepare_dv_products(uuid, text[]) from public, anon, authenticated;
grant execute on function pos_prepare_dv_products(uuid, text[]) to service_role;
