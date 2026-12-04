-- 0138 คู่มือในแอป: ประวัติการเรียน · ข้อสอบที่ผู้ดูแลเพิ่มเอง · ผลสอบ · การกำหนดผู้ต้องเรียน/สอบ
--   ผู้เรียน = person_key (อีเมลตัวเล็ก หรือ "emp:<employee_id>" สำหรับคนที่เข้าด้วย PIN)
--   เข้าถึงผ่าน API ฝั่งเซิร์ฟเวอร์ (service role) เท่านั้น — เปิด RLS ไม่มี policy

create table if not exists public.guide_progress (
  person_key text not null,
  topic_id text not null,
  person_name text,
  status text not null default 'started' check (status in ('started', 'completed')),
  last_step int not null default 0,
  steps int not null default 0,
  views int not null default 1,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (person_key, topic_id)
);
create index if not exists guide_progress_topic_idx on public.guide_progress (topic_id);

create table if not exists public.guide_questions (
  id uuid primary key default gen_random_uuid(),
  topic_id text not null,
  q jsonb not null,               -- [th, en, zh]
  choices jsonb not null,         -- [[th,en,zh], ...] 2–5 ข้อ
  answer int not null,
  explain jsonb,                  -- [th, en, zh]
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guide_questions_choices_chk check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 5),
  constraint guide_questions_answer_chk check (answer >= 0 and answer < jsonb_array_length(choices))
);
create index if not exists guide_questions_topic_idx on public.guide_questions (topic_id) where active;

create table if not exists public.guide_attempts (
  id uuid primary key default gen_random_uuid(),
  person_key text not null,
  person_name text,
  topic_id text not null,
  score int not null,
  total int not null,
  pct numeric(5,1) not null,
  pass_pct int not null,
  passed boolean not null,
  answers jsonb not null default '{}'::jsonb,   -- { questionId: choiceIndex }
  share_token text unique,
  created_at timestamptz not null default now()
);
create index if not exists guide_attempts_person_idx on public.guide_attempts (person_key, topic_id, created_at desc);
create index if not exists guide_attempts_topic_idx on public.guide_attempts (topic_id, created_at desc);

create table if not exists public.guide_assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  target_type text not null check (target_type in ('all', 'role', 'person')),
  targets text[] not null default '{}',   -- role: ชื่อตำแหน่ง · person: person_key
  topics text[] not null,
  pass_pct int not null default 80 check (pass_pct between 1 and 100),
  require_quiz boolean not null default true,
  due_date date,
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guide_assignments_topics_chk check (cardinality(topics) > 0)
);

alter table public.guide_progress enable row level security;
alter table public.guide_questions enable row level security;
alter table public.guide_attempts enable row level security;
alter table public.guide_assignments enable row level security;
