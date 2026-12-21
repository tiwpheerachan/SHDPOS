-- =====================================================================
-- 0174 คอลัมน์ "ไฟล์แนบ/หลักฐาน" ในตารางยอดขาย (แบบ Lark Base)
--   ค่าใน sales_field_values.value = [{path, thumb, name, type, size, w, h}] · ไฟล์อยู่ bucket ส่วนตัว sales-attachments
--   เปิดดูผ่าน signed URL จาก API เท่านั้น (สลิป/หลักฐานอาจมีข้อมูลลูกค้า → ไม่เปิด public)
-- =====================================================================
alter table sales_fields drop constraint if exists sales_fields_type_check;
alter table sales_fields add constraint sales_fields_type_check check (type = any (array['text', 'number', 'select', 'checkbox', 'date', 'file']));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sales-attachments', 'sales-attachments', false, 15728640,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
