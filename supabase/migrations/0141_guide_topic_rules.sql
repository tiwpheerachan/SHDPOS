-- 0141 เกณฑ์ผ่านรายบท: งานที่กำหนดตั้งเกณฑ์ภาพรวม (pass_pct) + รายบท topic_rules = { "<topicId>": { "pass_pct": 90, "min_correct": 8 } }
--   ผ่าน = ได้ % ถึงเกณฑ์ และ (ถ้าตั้ง) ตอบถูกอย่างน้อย min_correct ข้อ — เก็บเกณฑ์ไว้ในรอบสอบ/ผลสอบ ณ ตอนสอบ
alter table public.guide_assignments add column if not exists topic_rules jsonb not null default '{}'::jsonb;
alter table public.guide_quiz_sessions add column if not exists min_correct int;
alter table public.guide_attempts add column if not exists min_correct int;
