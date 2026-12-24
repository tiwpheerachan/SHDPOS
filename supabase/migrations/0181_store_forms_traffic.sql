-- 0181 · แบบฟอร์มประเมินสาขาตามตาราง + บันทึกลูกค้าเข้าร้าน (traffic)
--   pos_forms             แม่แบบฟอร์มรายแบรนด์ (brand_id ว่าง = ใช้ได้ทุกแบรนด์) · fields = หัวข้อ/คำถาม (ดู web/src/lib/forms.ts)
--   pos_form_plans        ตารางงาน: ฟอร์มไหน · สาขาไหน · บ่อยแค่ไหน · เวลาไหน (กฎความถี่เดียวกับตารางนับ — web/src/lib/count-schedule.ts)
--   pos_form_runs         งานแต่ละครั้งของสาขา (plan_id ว่าง = พนักงานเปิดกรอกเอง)
--   pos_form_submissions  คำตอบ + คะแนน + สำเนาคำถาม ณ วันที่ส่ง (แก้แม่แบบทีหลัง ผลเก่าไม่เปลี่ยน) · ส่งกลับให้แก้ = returned แล้วส่งใหม่ได้
--   pos_form_files        รูปหลักฐาน (bucket ส่วนตัว form-evidence)
--   pos_traffic           ลูกค้าเข้าร้านทีละกลุ่ม: มาอย่างไร · ผลเป็นอย่างไร · ไม่ซื้อเพราะอะไร
--   pos_traffic_days      ยืนยันว่าวันนั้นบันทึกครบแล้ว (วันที่ไม่มีลูกค้าก็ยืนยันได้)
--   pos_traffic_sales()   จำนวนบิล/ยอดขายรายสาขา × วัน × ชั่วโมง (POS + ระบบเดิม) ตามสิทธิ์แบรนด์ ใช้จับคู่กับ traffic
create table if not exists pos_forms (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references brands(id),
  name text not null check (length(trim(name)) between 2 and 120),
  description text not null default '' check (length(description) <= 500),
  fields jsonb not null check (jsonb_typeof(fields) = 'array' and jsonb_array_length(fields) between 1 and 100),
  pass_pct int not null default 80 check (pass_pct between 0 and 100),
  active boolean not null default true,
  version int not null default 1,
  created_by uuid references employees(id), created_at timestamptz not null default now(),
  updated_by uuid references employees(id), updated_at timestamptz not null default now()
);
create table if not exists pos_form_plans (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references pos_forms(id),
  name text not null check (length(trim(name)) between 2 and 120),
  branch_ids uuid[] not null check (cardinality(branch_ids) between 1 and 500),
  freq text not null check (freq in ('daily','weekly','monthly')),
  every int not null default 1 check (every between 1 and 52),
  weekdays int[] not null default '{}', monthdays int[] not null default '{}',
  start_date date not null, end_date date,
  start_time time not null default '09:00',
  window_min int not null default 120 check (window_min between 15 and 10080),
  note text check (length(note) <= 500),
  active boolean not null default true,
  version int not null default 1,
  created_by uuid references employees(id), created_at timestamptz not null default now(),
  updated_by uuid references employees(id), updated_at timestamptz not null default now()
);
create table if not exists pos_form_runs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references pos_form_plans(id),
  form_id uuid not null references pos_forms(id),
  branch_id uuid not null references branches(id),
  run_date date not null,
  starts_at timestamptz not null, due_at timestamptz not null check (due_at > starts_at),
  cancelled_at timestamptz, cancel_reason text,
  history jsonb not null default '[]',
  created_by uuid references employees(id), created_at timestamptz not null default now(),
  unique (plan_id, branch_id, run_date)
);
create index if not exists pos_form_runs_branch on pos_form_runs(branch_id, run_date);
create index if not exists pos_form_runs_date on pos_form_runs(run_date);
create index if not exists pos_form_runs_form on pos_form_runs(form_id);

create table if not exists pos_form_submissions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,
  run_id uuid not null references pos_form_runs(id),
  form_version int not null,
  fields jsonb not null, answers jsonb not null,
  score numeric(9,2) not null default 0, max_score numeric(9,2) not null default 0, pct int, passed boolean, fails int not null default 0,
  status text not null default 'submitted' check (status in ('submitted','reviewed','returned')),
  filled_by uuid not null references employees(id), submitted_at timestamptz not null default now(),
  reviewed_by uuid references employees(id), reviewed_at timestamptz, review_note text check (length(review_note) <= 1000),
  constraint pos_form_reviewer_not_filler check (reviewed_by is null or reviewed_by <> filled_by)
);
-- หนึ่งงานมีคำตอบที่ใช้อยู่ได้ชุดเดียว (สองคนกดส่งพร้อมกัน ชุดหลังถูกปฏิเสธ) · ชุดที่ถูกส่งกลับเก็บเป็นประวัติ
create unique index if not exists pos_form_submissions_live on pos_form_submissions(run_id) where status <> 'returned';
create index if not exists pos_form_submissions_run on pos_form_submissions(run_id);

create table if not exists pos_form_files (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references pos_form_runs(id),
  field_id text not null check (length(field_id) between 1 and 40),
  path text not null unique, mime text not null, size_bytes int not null, file_name text,
  created_by uuid not null references employees(id), created_at timestamptz not null default now(), deleted_at timestamptz
);
create index if not exists pos_form_files_run on pos_form_files(run_id) where deleted_at is null;

create table if not exists pos_traffic (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,
  branch_id uuid not null references branches(id),
  at timestamptz not null,
  day date generated always as ((at at time zone 'Asia/Bangkok')::date) stored,
  groups int not null default 1 check (groups between 1 and 500),
  people int not null default 1 check (people between 1 and 5000),
  source text check (source in ('walk_by','intent','online','returning','referral','appointment')),
  outcome text not null check (outcome in ('bought','looking','interested','service')),
  reason text check (reason in ('price','no_stock','no_model','comparing','thinking','no_installment','no_time','other')),
  brand_id uuid references brands(id),
  interest text check (length(interest) <= 120),
  note text check (length(note) <= 300),
  created_by uuid not null references employees(id), created_at timestamptz not null default now(),
  deleted_at timestamptz, deleted_by uuid references employees(id),
  check (people >= groups),
  check (reason is null or outcome in ('looking','interested'))
);
create index if not exists pos_traffic_branch_day on pos_traffic(branch_id, day) where deleted_at is null;
create index if not exists pos_traffic_day on pos_traffic(day) where deleted_at is null;
create table if not exists pos_traffic_days (
  branch_id uuid not null references branches(id), day date not null,
  note text check (length(note) <= 300),
  closed_by uuid not null references employees(id), closed_at timestamptz not null default now(),
  primary key (branch_id, day)
);

-- บิลและยอดขายรายสาขา/วัน/ชั่วโมง · ยอดระบบเดิมไม่มีเวลา (hr = null) · บิลหลายแบรนด์คิดยอดเฉพาะส่วนที่ผู้ดูมีสิทธิ์
create or replace function public.pos_traffic_sales(p_from date, p_to date, p_branches uuid[] default null, p_acl jsonb default null)
returns table (branch_id uuid, day date, hr int, bills int, amount numeric)
language sql stable set search_path = public, pg_temp as $$
  with o as (
    select x.id, x.branch_id, x.grand_total, coalesce(x.sale_occurred_at, x.created_at) at time zone 'Asia/Bangkok' t
    from orders x
    where x.status::text in ('completed','partially_refunded')
      and (p_branches is null or x.branch_id = any(p_branches))
      and coalesce(x.sale_occurred_at, x.created_at) >= (p_from::timestamp at time zone 'Asia/Bangkok')
      and coalesce(x.sale_occurred_at, x.created_at) < ((p_to + 1)::timestamp at time zone 'Asia/Bangkok')
  ), v as (
    select o.branch_id, o.t, o.grand_total amt from o where p_acl is null
    union all
    select o.branch_id, o.t, o.grand_total * i.seen / nullif(i.total, 0)
    from o join lateral (
      select sum(oi.line_total) total, sum(oi.line_total) filter (where acl_ok(p_acl, p.brand_id, o.branch_id)) seen,
             bool_or(acl_ok(p_acl, p.brand_id, o.branch_id)) ok
      from order_items oi left join products p on p.id = oi.product_id where oi.order_id = o.id) i on i.ok
    where p_acl is not null
  )
  select v.branch_id, v.t::date, extract(hour from v.t)::int, count(*)::int, round(coalesce(sum(v.amt), 0), 2) from v group by 1, 2, 3
  union all
  select l.branch_id, l.sale_date, null, count(distinct coalesce(l.place_key, '') || '|' || l.bill_no)::int, round(sum(l.amount), 2)
  from legacy_lines_norm(p_from, p_to, p_branches) l
  where l.branch_id is not null and not l.ret and not l.ev and acl_ok(p_acl, l.brand_id, l.branch_id) group by 1, 2
$$;

alter table pos_forms enable row level security; alter table pos_form_plans enable row level security; alter table pos_form_runs enable row level security;
alter table pos_form_submissions enable row level security; alter table pos_form_files enable row level security;
alter table pos_traffic enable row level security; alter table pos_traffic_days enable row level security;
revoke all on pos_forms, pos_form_plans, pos_form_runs, pos_form_submissions, pos_form_files, pos_traffic, pos_traffic_days from anon, authenticated;
grant all on pos_forms, pos_form_plans, pos_form_runs, pos_form_submissions, pos_form_files, pos_traffic, pos_traffic_days to service_role;
revoke all on function public.pos_traffic_sales(date, date, uuid[], jsonb) from public, anon, authenticated;
grant execute on function public.pos_traffic_sales(date, date, uuid[], jsonb) to service_role;
insert into storage.buckets (id, name, public, file_size_limit) values ('form-evidence', 'form-evidence', false, 15728640) on conflict (id) do nothing;
