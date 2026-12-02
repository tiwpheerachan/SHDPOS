-- =====================================================================
-- 0127 ร่างตารางตั้งราคา (มุมมอง Excel) — เก็บบนเซิร์ฟเวอร์ หลายร่าง · เวอร์ชัน · ประวัติ · แชร์ (ระบบแชร์กลาง share_links kind=price_sheet)
--   price_sheet_drafts: ร่าง 1 ชุด (ค่าที่กรอก + ตัวกรอง + ความกว้างคอลัมน์) · owner + shared/shared_with (รูปแบบเดียวกับมุมมองอื่น)
--   price_sheet_versions: ทุกครั้งที่บันทึก เก็บสำเนา (ย้อนกลับได้) · price_sheet_events: ใคร ทำอะไร เมื่อไร
-- =====================================================================
create table if not exists price_sheet_drafts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  owner_id uuid not null,
  edits jsonb not null default '{}'::jsonb,
  filters jsonb not null default '{}'::jsonb,
  col_widths jsonb not null default '{}'::jsonb,
  product_ids uuid[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'submitted', 'archived')),
  version int not null default 1,
  shared boolean not null default false,
  shared_with uuid[] not null default '{}',
  submitted_at timestamptz, submitted_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), updated_by uuid
);
create index if not exists price_sheet_drafts_owner on price_sheet_drafts (owner_id, updated_at desc);

create table if not exists price_sheet_versions (
  id bigserial primary key,
  draft_id uuid not null references price_sheet_drafts(id) on delete cascade,
  version int not null,
  edits jsonb not null,
  rows_changed int not null default 0,
  saved_by uuid, saved_at timestamptz not null default now(),
  unique (draft_id, version)
);

create table if not exists price_sheet_events (
  id bigserial primary key,
  draft_id uuid not null references price_sheet_drafts(id) on delete cascade,
  actor_id uuid, action text not null, detail jsonb, at timestamptz not null default now()
);
create index if not exists price_sheet_events_draft on price_sheet_events (draft_id, at desc);

alter table price_sheet_drafts enable row level security;
alter table price_sheet_versions enable row level security;
alter table price_sheet_events enable row level security;
revoke all on price_sheet_drafts, price_sheet_versions, price_sheet_events from anon, authenticated;

-- ระบบแชร์กลางรองรับตารางตั้งราคา
alter table share_links drop constraint if exists share_links_target_kind_check;
alter table share_links add constraint share_links_target_kind_check check (target_kind in ('sheet_view', 'ai_dashboard', 'page_view', 'price_sheet'));
