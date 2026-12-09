-- 0149 แคตตาล็อกแบบส่วนต่าง (delta) สำหรับหน้าร้าน
--   /api/pos/catalog?since= ดึงเฉพาะสินค้าที่ updated_at เปลี่ยน → ต้องให้การแก้บาร์โค้ด (product_barcodes)
--   ขยับ products.updated_at ด้วย (ตารางบาร์โค้ดไม่มีเวลาแก้ของตัวเอง) + ดัชนี updated_at
--   ไม่แก้ข้อมูลเดิม: แค่ trigger + index
create index if not exists idx_products_updated_at on public.products (updated_at);

create or replace function public.pos_touch_product_from_barcode() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    update public.products set updated_at = now() where id = new.product_id;
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.product_id is distinct from new.product_id) then
    update public.products set updated_at = now() where id = old.product_id;
  end if;
  return null;
end $$;
revoke all on function public.pos_touch_product_from_barcode() from public, anon, authenticated;

drop trigger if exists pos_touch_product_from_barcode on public.product_barcodes;
create trigger pos_touch_product_from_barcode
  after insert or update or delete on public.product_barcodes
  for each row execute function public.pos_touch_product_from_barcode();
