-- 0145 ชีตงาน (Excel ในแอป) — นำเข้า/แก้/สูตร/แชร์/ดาวน์โหลด .xlsx + นำข้อมูลไปใช้กับระบบผ่านเส้นทางเดิม
--   app_sheets        : สมุดงาน 1 ไฟล์ = หลายชีต (data jsonb {sheets:[{name, cells{"A1":{v,f?,fmt?}}, colWidths?, frozen?, rows?, cols?, filters?}]})
--   app_sheet_events  : ประวัติ (สร้าง/นำเข้า/แก้/แชร์/เปลี่ยนชื่อ/ทำสำเนา/ลบ/นำไปใช้กับระบบ/ดาวน์โหลด)
--   เข้าถึงผ่านเซิร์ฟเวอร์ (service role) เท่านั้น — /api/admin/sheets ตรวจสิทธิ์ sheet.use / sheet.share / sheet.apply
--   ผู้ใช้ = person_key (อีเมลตัวเล็ก หรือ "emp:<employee_id>") แบบเดียวกับระบบการเรียนรู้

create table if not exists public.app_sheets (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  owner_key text not null,
  owner_email text,
  owner_name text,
  data jsonb not null default '{"sheets":[]}'::jsonb,
  source text,                                   -- ชื่อไฟล์ที่นำเข้า หรือหน้าที่เปิดมา (เช่น "/admin/sales")
  visibility text not null default 'private' check (visibility in ('private', 'team', 'people')),
  share_mode text not null default 'edit' check (share_mode in ('edit', 'view')),
  shared_with text[] not null default '{}',      -- person_key
  shared_groups uuid[] not null default '{}',    -- guide_groups.id
  cell_count int not null default 0 check (cell_count between 0 and 50000),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  updated_by_name text,
  deleted_at timestamptz,
  -- กันไฟล์ใหญ่เกิน (≈5 MB ของ JSON) — เซิร์ฟเวอร์ตรวจก่อนแล้ว ชั้นนี้กันซ้ำ
  constraint app_sheets_size_ck check (octet_length(data::text) <= 5242880)
);
create index if not exists app_sheets_owner_idx on public.app_sheets (owner_key, updated_at desc) where deleted_at is null;
create index if not exists app_sheets_team_idx on public.app_sheets (updated_at desc) where deleted_at is null and visibility = 'team';
create index if not exists app_sheets_shared_idx on public.app_sheets using gin (shared_with) where deleted_at is null;
create index if not exists app_sheets_groups_idx on public.app_sheets using gin (shared_groups) where deleted_at is null;

create table if not exists public.app_sheet_events (
  id bigint generated always as identity primary key,
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  kind text not null check (kind in ('created', 'imported', 'edited', 'shared', 'renamed', 'duplicated', 'deleted', 'restored', 'applied', 'downloaded')),
  actor_key text,
  actor_name text,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index if not exists app_sheet_events_sheet_idx on public.app_sheet_events (sheet_id, created_at desc);

alter table public.app_sheets enable row level security;
alter table public.app_sheet_events enable row level security;
revoke all on public.app_sheets, public.app_sheet_events from anon, authenticated;
