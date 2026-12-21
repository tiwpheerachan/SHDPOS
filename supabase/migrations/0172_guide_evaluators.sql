-- =====================================================================
-- 0172 ผู้ประเมินการเรียนรู้รายคน — "คนนี้ประเมินคนนี้" (นอกเหนือจากหัวหน้ากลุ่ม)
--   ผู้ประเมินเห็นของผู้ถูกประเมิน: ความคืบหน้า · ผลสอบ (เฉลยรายข้อ) · ผลภาคปฏิบัติ (ตอบอะไรรายขั้น + ไทม์ไลน์) · ตรวจข้อเขียนได้
--   ผู้ประเมิน 1 คนดูได้หลายคน · ผู้ถูกประเมิน 1 คนมีผู้ประเมินได้หลายคน · ใช้ person_key แบบเดียวกับ guide_attempts (อีเมลตัวเล็ก)
--   จัดการผ่าน /api/guide เท่านั้น (service role) — ไม่เปิดให้ anon/authenticated
-- =====================================================================
create table if not exists guide_evaluators (
  id uuid primary key default gen_random_uuid(),
  evaluator_key text not null check (length(evaluator_key) between 3 and 200),
  evaluator_name text,
  learner_key text not null check (length(learner_key) between 3 and 200),
  learner_name text,
  note text check (note is null or length(note) <= 200),
  created_by text,
  created_at timestamptz not null default now(),
  constraint guide_evaluators_not_self check (evaluator_key <> learner_key),
  constraint guide_evaluators_uniq unique (evaluator_key, learner_key)
);
create index if not exists guide_evaluators_evaluator on guide_evaluators (evaluator_key);
create index if not exists guide_evaluators_learner on guide_evaluators (learner_key);
alter table guide_evaluators enable row level security;
revoke all on guide_evaluators from anon, authenticated;
