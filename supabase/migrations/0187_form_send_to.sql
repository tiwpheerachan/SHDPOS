-- 0187 พนักงานเลือกได้ว่าส่งผลฟอร์มให้ใคร (เพิ่มอย่างเดียว ไม่แก้ข้อมูลเดิม · รันซ้ำได้)
--   pos_form_sends      ผลแต่ละใบส่งถึงใครบ้าง · picked = พนักงานเลือกเอง (ใช้แนะนำคนที่ส่งบ่อย ระบบไม่เลือกให้เอง)
--   pos_form_send_sets  ชุดคนรับของสาขา ตั้งชื่อไว้แล้วแตะครั้งเดียวใส่ครบ · เอาออก = archived_at (กู้คืนได้)
create table if not exists pos_form_sends (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references pos_form_submissions(id) on delete cascade,
  form_id uuid not null references pos_forms(id),
  branch_id uuid not null references branches(id),
  recipient_id uuid not null references employees(id),
  sent_by uuid not null references employees(id),
  picked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (submission_id, recipient_id)
);
create index if not exists pos_form_sends_learn on pos_form_sends(branch_id, created_at desc) where picked;
create index if not exists pos_form_sends_person on pos_form_sends(recipient_id, created_at desc);
create index if not exists pos_form_sends_form on pos_form_sends(form_id);

create table if not exists pos_form_send_sets (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  name text not null check (length(btrim(name)) between 2 and 60),
  people uuid[] not null check (cardinality(people) between 1 and 30),
  created_by uuid not null references employees(id),
  updated_by uuid not null references employees(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create unique index if not exists pos_form_send_sets_name on pos_form_send_sets(branch_id, lower(name)) where archived_at is null;

alter table pos_form_sends enable row level security;
alter table pos_form_send_sets enable row level security;
revoke all on pos_form_sends, pos_form_send_sets from public, anon, authenticated;
grant all on pos_form_sends, pos_form_send_sets to service_role;
notify pgrst, 'reload schema';
