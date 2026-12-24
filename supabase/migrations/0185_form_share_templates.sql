-- 0185 · แบบฟอร์มแบบ Google Form + คัดลอกงานสาขาเป็นเทมเพลต  (ต่อจาก 0181–0184 · เพิ่มอย่างเดียว ของเดิมไม่เปลี่ยน · รันซ้ำได้)
--   pos_forms.visibility    'me' เฉพาะคนสร้าง · 'team' ตามสิทธิ์และรายชื่อเดิม (ค่าเริ่มต้น) · 'public' ใครมีลิงก์ก็ตอบได้ ไม่ต้องล็อกอิน
--   pos_forms.public_token  รหัสในลิงก์สาธารณะ (ตั้งใหม่ได้ = ลิงก์เก่าใช้ไม่ได้) · public_opts {"until","limit","thanks"} · cover = รูปหัวฟอร์ม
--   pos_form_responses      คำตอบที่ไม่ได้มาจากงานของสาขา (ลิงก์สาธารณะ หรือเจ้าของฟอร์มกรอกเอง) — งานของสาขายังอยู่ pos_form_submissions
--   pos_job_templates       ชุดงานที่คัดลอกจากช่วงวันไว้ใช้ซ้ำ · items = [{"offset":วันที่เท่าไร,"branch_id","task":{…}}] (ดู web/src/lib/jobs.ts)
alter table pos_forms add column if not exists visibility text not null default 'team' check (visibility in ('me', 'team', 'public'));
alter table pos_forms add column if not exists public_token text unique check (public_token is null or length(public_token) between 20 and 64);
alter table pos_forms add column if not exists public_opts jsonb not null default '{}' check (jsonb_typeof(public_opts) = 'object');
alter table pos_forms add column if not exists cover text check (length(cover) <= 60);

create table if not exists pos_form_responses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,
  form_id uuid not null references pos_forms(id),
  source text not null check (source in ('public', 'self')),
  form_version int not null,
  fields jsonb not null, answers jsonb not null,
  score numeric(9,2) not null default 0, max_score numeric(9,2) not null default 0, pct int, passed boolean, fails int not null default 0,
  filled_by uuid references employees(id), submitted_at timestamptz not null default now(),
  deleted_at timestamptz, deleted_by uuid references employees(id),
  check (source = 'public' or filled_by is not null)
);
create index if not exists pos_form_responses_form on pos_form_responses(form_id, submitted_at desc) where deleted_at is null;

create table if not exists pos_job_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  days int not null check (days between 1 and 31),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 3000),
  shared boolean not null default true,
  created_by uuid not null references employees(id), created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table pos_form_responses enable row level security; alter table pos_job_templates enable row level security;
revoke all on pos_form_responses, pos_job_templates from public, anon, authenticated;
grant all on pos_form_responses, pos_job_templates to service_role;
-- จำนวนคำตอบจากลิงก์สาธารณะและที่เจ้าของกรอกเอง รายฟอร์ม (หน้ารวมแบบฟอร์ม)
create or replace function pos_form_response_counts(p_forms uuid[]) returns table(form_id uuid, n int, last_at timestamptz)
language sql stable set search_path = public as $$
  select r.form_id, count(*)::int, max(r.submitted_at) from pos_form_responses r where r.deleted_at is null and r.form_id = any(p_forms) group by r.form_id
$$;
revoke all on function pos_form_response_counts(uuid[]) from public, anon, authenticated;
grant execute on function pos_form_response_counts(uuid[]) to service_role;
notify pgrst, 'reload schema';
