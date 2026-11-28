-- 0102 ระบบแชร์กลาง (มุมมองตาราง + แดชบอร์ด AI): ลิงก์สาธารณะหลายลิงก์ต่อรายการ + ประวัติการแชร์
--   share_links: แต่ละลิงก์มีชื่อผู้ถือ (label) · ข้อมูลสด/ภาพนิ่ง · วันหมดอายุหรือไม่หมด · ปิดใช้ได้ · นับการเปิด/เปิดล่าสุด
--   share_events: ใครทำอะไรเมื่อไร (สร้างลิงก์/ปิด/เปิดใหม่/เปลี่ยนวันหมดอายุ/แชร์รายคน/เลิกแชร์)
create table if not exists share_links (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('sheet_view', 'ai_dashboard')),
  target_id uuid not null,
  token text not null unique,
  label text,
  mode text not null default 'live' check (mode in ('live', 'snapshot')),
  snapshot jsonb,
  snapshot_at timestamptz,
  branches uuid[],
  expires_at timestamptz,
  disabled_at timestamptz,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  views int not null default 0,
  last_opened_at timestamptz
);
create index if not exists share_links_target_idx on share_links (target_kind, target_id);
create table if not exists share_events (
  id bigserial primary key,
  target_kind text not null,
  target_id uuid not null,
  link_id uuid,
  actor_id uuid,
  action text not null,
  detail jsonb,
  at timestamptz not null default now()
);
create index if not exists share_events_target_idx on share_events (target_kind, target_id, at desc);
alter table share_links enable row level security;
alter table share_events enable row level security;
-- ลิงก์เดิมแบบเก่า (1 ลิงก์ต่อมุมมอง) → ย้ายมาตารางใหม่
insert into share_links (target_kind, target_id, token, mode, snapshot, snapshot_at, branches, expires_at, created_by, views)
select 'sheet_view', id, link_token, link_mode, link_snapshot, link_snapshot_at, link_branches, link_expires_at, coalesce(link_created_by, owner_id), link_views
from pos_report_views where link_token is not null
on conflict (token) do nothing;
