-- 0166 เพดานจำนวนช่องของชีตงาน (แทน "ไม่จำกัด" ของ 0160 — แก้ 1 ช่องในชีต 300,000 ช่องเคยเขียนข้อมูลใหม่ ~11 MB ทั้งก้อน จนฐานข้อมูลล่ม)
--   ไฟล์ทั่วไป (สร้างเอง/นำเข้า) ≤ 200,000 ช่อง · รายงานสำคัญจากระบบ (lib/sheets/source-policy) ≤ เพดานทางเทคนิค (ค่าเริ่ม 1,000,000)
--   ตรวจที่เซิร์ฟเวอร์ทุกทาง (สร้าง/นำเข้า/คำสั่งแก้/บันทึก/ย้อน/ทำสำเนา) — lib/sheets/limits.ts
--   cell_limit = เพดานรายไฟล์ที่ผู้ดูแล (สิทธิ์ sheet.limit_manage) ตั้งให้ · null = ใช้ค่าเริ่มตามที่มา
alter table public.app_sheets add column if not exists cell_limit int;
alter table public.app_sheets drop constraint if exists app_sheets_cell_limit_check;
alter table public.app_sheets add constraint app_sheets_cell_limit_check check (cell_limit is null or cell_limit between 1000 and 2000000);
-- กันซ้ำชั้นฐานข้อมูล: ไม่มีไฟล์ใดเกิน 2,000,000 ช่อง (แอปตั้งเพดานจริงต่ำกว่านี้)
alter table public.app_sheets drop constraint if exists app_sheets_cell_count_check;
alter table public.app_sheets add constraint app_sheets_cell_count_check check (cell_count between 0 and 2000000);
comment on column public.app_sheets.cell_limit is 'เพดานจำนวนช่องรายไฟล์ (0166 · ตั้งโดยผู้มีสิทธิ์ sheet.limit_manage) — null = ค่าเริ่มตามที่มา (ทั่วไป 200,000 · รายงานระบบถึงเพดานทางเทคนิค)';
