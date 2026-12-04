-- 0143 ข้อสอบข้อเขียน (หัวหน้าตรวจ)
--   guide_questions.type = 'single' | 'written' · written: points (คะแนนเต็ม 1–20) + rubric (แนวคำตอบสำหรับผู้ตรวจ [th,en,zh]) · ไม่มีตัวเลือก
--   guide_attempts: status 'final' | 'pending' (มีข้อเขียนรอตรวจ) · points/max_points (คะแนนจริงแบบมีน้ำหนัก) · written = [{ id, q, answer, max, points, comment }]
--   หัวหน้าตรวจแล้วกดส่งคะแนน → คำนวณ % ใหม่ · ผ่าน/ไม่ผ่านตามเกณฑ์ที่บันทึกไว้ในรอบนั้น · ตรวจซ้ำ/แก้คะแนนย้อนหลังได้
alter table public.guide_questions add column if not exists type text not null default 'single';
alter table public.guide_questions add column if not exists points int not null default 1;
alter table public.guide_questions add column if not exists rubric jsonb;
alter table public.guide_questions drop constraint if exists guide_questions_type_chk;
alter table public.guide_questions add constraint guide_questions_type_chk check (type in ('single', 'written') and points between 1 and 20);
alter table public.guide_questions drop constraint if exists guide_questions_choices_chk;
alter table public.guide_questions drop constraint if exists guide_questions_answer_chk;
alter table public.guide_questions add constraint guide_questions_choices_chk check (type = 'written' or (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 5));
alter table public.guide_questions add constraint guide_questions_answer_chk check (type = 'written' or (answer >= 0 and answer < jsonb_array_length(choices)));

alter table public.guide_attempts add column if not exists status text not null default 'final';
alter table public.guide_attempts drop constraint if exists guide_attempts_status_chk;
alter table public.guide_attempts add constraint guide_attempts_status_chk check (status in ('final', 'pending'));
alter table public.guide_attempts add column if not exists points numeric(7,2);
alter table public.guide_attempts add column if not exists max_points numeric(7,2);
alter table public.guide_attempts add column if not exists written jsonb not null default '[]'::jsonb;
alter table public.guide_attempts add column if not exists graded_by text;
alter table public.guide_attempts add column if not exists grader_name text;
alter table public.guide_attempts add column if not exists graded_at timestamptz;
create index if not exists guide_attempts_pending_idx on public.guide_attempts (status, created_at) where status = 'pending';
