-- 0113: สิทธิ์รายคอลัมน์ (ต่อคน ต่อหน้า) — รายการช่องข้อมูลที่ห้ามเห็น (ดู web/src/lib/field-access.ts)
--   เซิร์ฟเวอร์ตัดข้อมูลช่องนั้นออกก่อนส่ง · ลิงก์แชร์เก็บค่าของผู้แชร์ไว้ใน share_links.access.fields
alter table employees add column if not exists field_access jsonb not null default '{}'::jsonb;
