-- 0139 การเรียนรู้แบบกลุ่ม: หัวหน้าหลายคน × สมาชิกหลายคน · กลุ่มผูกแบรนด์ได้ · ข้อสอบของกลุ่ม
--   ตั้งค่าการสอบต่องาน: สลับข้อ/ตัวเลือก · จำนวนข้อ · จับเวลา · จำกัดครั้ง · ไม่ผ่านต้องเรียนใหม่ · ช่วงเวลาเริ่ม-สิ้นสุด
--   รอบสอบ (session) เก็บลำดับข้อ/ตัวเลือกที่สุ่มไว้ฝั่งเซิร์ฟเวอร์ · ลิงก์แชร์รายงานความคืบหน้ากลุ่ม (เว็บ)

create table if not exists public.guide_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  brand_id uuid,
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.guide_group_members (
  group_id uuid not null references public.guide_groups(id) on delete cascade,
  person_key text not null,
  role text not null default 'member' check (role in ('leader', 'member')),
  added_by text,
  added_at timestamptz not null default now(),
  primary key (group_id, person_key)
);
create index if not exists guide_group_members_person_idx on public.guide_group_members (person_key);

alter table public.guide_assignments
  add column if not exists group_id uuid references public.guide_groups(id) on delete cascade,
  add column if not exists start_date date,
  add column if not exists question_count int not null default 10,
  add column if not exists shuffle_questions boolean not null default true,
  add column if not exists shuffle_choices boolean not null default true,
  add column if not exists time_limit_min int,
  add column if not exists max_attempts int,
  add column if not exists relearn_on_fail boolean not null default true;
alter table public.guide_assignments drop constraint if exists guide_assignments_target_type_check;
alter table public.guide_assignments add constraint guide_assignments_target_type_check check (target_type in ('all', 'role', 'person', 'group'));
alter table public.guide_assignments add constraint guide_assignments_qcount_chk check (question_count between 1 and 50);
alter table public.guide_assignments add constraint guide_assignments_time_chk check (time_limit_min is null or time_limit_min between 1 and 240);
alter table public.guide_assignments add constraint guide_assignments_attempts_chk check (max_attempts is null or max_attempts between 1 and 50);
create index if not exists guide_assignments_group_idx on public.guide_assignments (group_id);

alter table public.guide_questions add column if not exists group_id uuid references public.guide_groups(id) on delete cascade;
create index if not exists guide_questions_group_idx on public.guide_questions (group_id);

alter table public.guide_attempts
  add column if not exists session_id uuid,
  add column if not exists started_at timestamptz,
  add column if not exists seconds int;

create table if not exists public.guide_quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  person_key text not null,
  topic_id text not null,
  questions jsonb not null,        -- [{ id, order: [ลำดับตัวเลือกเดิม ตามที่แสดง] }]
  pass_pct int not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  submitted_at timestamptz
);
create index if not exists guide_quiz_sessions_person_idx on public.guide_quiz_sessions (person_key, started_at desc);

create table if not exists public.guide_report_shares (
  token text primary key,
  group_id uuid references public.guide_groups(id) on delete cascade,   -- null = ทุกกลุ่มที่ผู้สร้างเห็น (ระบุใน scope)
  scope jsonb not null default '{}'::jsonb,                             -- { groups: [...] } ณ ตอนสร้าง
  title text,
  created_by text,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.guide_groups enable row level security;
alter table public.guide_group_members enable row level security;
alter table public.guide_quiz_sessions enable row level security;
alter table public.guide_report_shares enable row level security;

-- จับเวลาเริ่มเมื่อผู้สอบกด "เริ่มทำ" (ไม่ใช่ตอนเปิดหน้าต่าง)
alter table public.guide_quiz_sessions add column if not exists time_limit_min int;
alter table public.guide_quiz_sessions add column if not exists begun_at timestamptz;
