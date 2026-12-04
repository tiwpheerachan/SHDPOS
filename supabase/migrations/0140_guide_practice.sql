-- 0140 แบบฝึกหัดจำลอง (practice): ผลเก็บใน guide_attempts kind='practice' topic_id = 'px:<exercise>'
--   งานที่กำหนดเลือกได้ว่าต้องผ่านแบบฝึกหัดของบทด้วย (require_practice)
alter table public.guide_attempts add column if not exists kind text not null default 'quiz';
alter table public.guide_attempts drop constraint if exists guide_attempts_kind_chk;
alter table public.guide_attempts add constraint guide_attempts_kind_chk check (kind in ('quiz', 'practice'));
alter table public.guide_assignments add column if not exists require_practice boolean not null default false;
