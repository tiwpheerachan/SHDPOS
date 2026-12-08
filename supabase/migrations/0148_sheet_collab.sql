-- 0148 แก้ชีตงานพร้อมกันหลายคน (co-editing) + เคอร์เซอร์คนอื่น + แม่แบบล็อกโครงสร้าง
--   app_sheet_ops      : บันทึกการแก้ทีละชุด (op-log) เรียงด้วย seq ต่อไฟล์ — เซิร์ฟเวอร์เป็นผู้เรียงลำดับ/แปลงตำแหน่ง/ตัดสิน (ช่องเดียวกัน = คนหลังชนะ + แจ้งชน)
--                        ทุกชุดที่เปลี่ยนข้อมูลจริง = 1 เวอร์ชันใน app_sheet_versions (ผ่าน pos_sheet_commit เดิม) → ประวัติ/ย้อนรายช่องใช้ได้เหมือนเดิม
--   app_sheet_cursors  : ตำแหน่งที่แต่ละแท็บกำลังเลือก/แก้ (ชีต + ช่อง/ช่วง + กำลังพิมพ์ไหม + สี) — 1 แถวต่อแท็บ (client_id) · หมดอายุเอง 30 วินาที
--                        (ไม่ใช้ admin_presence เพราะตารางนั้นเป็น 1 แถวต่อคน และสัญญาณหน้าเว็บทุก 15 วิเขียนทับ — เปิดหลายแท็บจะเพี้ยน)
--   app_sheets.op_seq   : เลข seq ล่าสุดของไฟล์ · app_sheets.template = แม่แบบที่ผูก {id, sheet} (ล็อกหัวตาราง/คอลัมน์ — lib/sheets/templates.ts)
--   pos_sheet_collab_commit() : บันทึกข้อมูล + เวอร์ชัน + รายช่อง (pos_sheet_commit) + op-log ในธุรกรรมเดียว · คืน {version, seq} หรือ null เมื่อมีคนบันทึกก่อน (เซิร์ฟเวอร์ลองใหม่)
--   เข้าถึงผ่านเซิร์ฟเวอร์ (service role) เท่านั้น · สิทธิ์ตรวจที่ /api/admin/sheets/ops (sheet.use + สิทธิ์แก้ไฟล์) และ /api/admin/sheets/ai (sheet.ai)

alter table public.app_sheets add column if not exists op_seq bigint not null default 0;
alter table public.app_sheets add column if not exists template jsonb;

create table if not exists public.app_sheet_ops (
  id bigint generated always as identity primary key,
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  seq bigint not null,
  client_id text not null check (char_length(client_id) between 4 and 64),
  batch_id text not null check (char_length(batch_id) between 4 and 64),
  kind text not null default 'edit' check (kind in ('edit', 'structural', 'ai')),
  ops jsonb not null,                            -- ชุดคำสั่งหลังแปลงตำแหน่งแล้ว (ตามที่ใช้จริง) — ลูกข่ายทุกคนใช้ชุดนี้ซ้ำได้ผลเท่ากัน
  conflicts jsonb,                               -- ช่องที่ชน (คนอื่นแก้หลังจากที่ผู้ส่งเห็น) / คำสั่งที่ถูกตัด
  version int not null,                          -- app_sheets.version หลังชุดนี้
  by_key text,
  by_name text,
  at timestamptz not null default now(),
  constraint app_sheet_ops_seq_uq unique (sheet_id, seq),
  constraint app_sheet_ops_batch_uq unique (sheet_id, client_id, batch_id),
  constraint app_sheet_ops_size_ck check (octet_length(ops::text) <= 2097152)
);
create index if not exists app_sheet_ops_sheet_idx on public.app_sheet_ops (sheet_id, seq desc);

create table if not exists public.app_sheet_cursors (
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  client_id text not null check (char_length(client_id) between 4 and 64),
  person_key text not null,
  name text not null,
  avatar_url text,
  color text not null default '#7950D8',
  sheet_name text,
  cell text,                                     -- "B5"
  range_ref text,                                -- "B5:D9" (ช่วงที่เลือก)
  editing boolean not null default false,        -- กำลังพิมพ์ในช่องนั้น
  updated_at timestamptz not null default now(),
  primary key (sheet_id, client_id)
);
create index if not exists app_sheet_cursors_live_idx on public.app_sheet_cursors (sheet_id, updated_at desc);

alter table public.app_sheet_ops enable row level security;
alter table public.app_sheet_cursors enable row level security;
revoke all on public.app_sheet_ops, public.app_sheet_cursors from anon, authenticated;

create or replace function public.pos_sheet_collab_commit(
  p_sheet uuid, p_expect int, p_data jsonb, p_cell_count int, p_by_key text, p_by_name text,
  p_reason text, p_detail jsonb, p_snapshot boolean, p_patch jsonb, p_changes jsonb, p_cells_changed int,
  p_client text, p_batch text, p_kind text, p_ops jsonb, p_conflicts jsonb
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare v int; s bigint;
begin
  v := pos_sheet_commit(p_sheet, p_expect, p_data, p_cell_count, p_by_key, p_by_name, p_reason, p_detail, p_snapshot, p_patch, p_changes, p_cells_changed);
  if v is null then return null; end if;
  update app_sheets set op_seq = op_seq + 1 where id = p_sheet returning op_seq into s;
  insert into app_sheet_ops(sheet_id, seq, client_id, batch_id, kind, ops, conflicts, version, by_key, by_name)
  values (p_sheet, s, p_client, p_batch, coalesce(p_kind, 'edit'), p_ops, p_conflicts, v, p_by_key, p_by_name);
  return jsonb_build_object('version', v, 'seq', s);
end $$;
revoke all on function public.pos_sheet_collab_commit(uuid, int, jsonb, int, text, text, text, jsonb, boolean, jsonb, jsonb, int, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.pos_sheet_collab_commit(uuid, int, jsonb, int, text, text, text, jsonb, boolean, jsonb, jsonb, int, text, text, text, jsonb, jsonb) to service_role;
