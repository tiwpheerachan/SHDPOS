-- 0186 แบบฟอร์มแบบตารางช่อง + ที่มาของเทมเพลต (เพิ่มคอลัมน์อย่างเดียว ของเดิมไม่เปลี่ยน)
--   style: form = เรียงเป็นข้อแบบ Google Form · sheet = ตารางช่องเหมือนใบกระดาษ (Daily Sales Report กรอกบนใบได้เลย)
--   copied_from: ฟอร์มที่ใช้เป็นเทมเพลตตั้งต้น
--   ที่มาของแต่ละช่อง (หัวหน้าตั้ง/สูตร/พนักงานกรอก) อยู่ใน pos_forms.fields และคนรับผลอยู่ใน pos_forms.access ซึ่งเป็น jsonb เดิม
alter table pos_forms add column if not exists style text not null default 'form' check (style in ('form', 'sheet'));
alter table pos_forms add column if not exists copied_from uuid references pos_forms(id) on delete set null;
create index if not exists pos_forms_copied_from on pos_forms(copied_from) where copied_from is not null;
notify pgrst, 'reload schema';
