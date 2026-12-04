-- 0142 จำนวนข้อต่อครั้ง: ค่าว่าง (null) = สอบทุกข้อในบท (ค่าเริ่มต้นใหม่) · ใส่ตัวเลข = สุ่มเท่านั้นข้อต่อครั้ง
alter table public.guide_assignments alter column question_count drop not null;
alter table public.guide_assignments alter column question_count set default null;
alter table public.guide_assignments drop constraint if exists guide_assignments_qcount_chk;
alter table public.guide_assignments add constraint guide_assignments_qcount_chk check (question_count is null or question_count between 1 and 100);
-- งานเดิมที่ใช้ค่าเริ่มต้น 10 (ซึ่งมากกว่าข้อสอบที่มีต่อบท) → ทุกข้อ
update public.guide_assignments set question_count = null where question_count = 10;
