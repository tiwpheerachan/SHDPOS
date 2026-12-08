-- 0147 ประวัติการแก้ชีตงานแบบละเอียด + ย้อน/กู้คืน + บันทึกการนำไปใช้กับระบบ
--   app_sheet_versions   : 1 แถว / 1 เวอร์ชันของข้อมูล (บันทึก/นำเข้า/ย้อน/กู้คืน/ทำสำเนา)
--                          data = ภาพเต็มทั้งไฟล์ (ทุก 20 เวอร์ชัน + ทุกครั้งที่นำเข้า/กู้คืน/แก้จำนวนมาก) · patch = เฉพาะส่วนที่เปลี่ยนจากเวอร์ชันก่อน
--                          (สร้างเวอร์ชันใดก็ได้ใหม่ = ภาพเต็มล่าสุดที่ ≤ n แล้วไล่ patch ต่อ) · ไม่ลบอะไรเลย — การย้อนทุกครั้งคือเวอร์ชันใหม่
--   app_sheet_changes    : 1 แถว / 1 ช่องที่เปลี่ยน (ค่า+สูตร เดิม → ใหม่) หรือ 1 แถวสรุปโครงสร้าง (เพิ่ม/ลบ/เปลี่ยนชื่อชีต, แทรก/ลบแถว-คอลัมน์)
--   app_sheet_apply_log  : การนำชีตไปใช้กับระบบ (ราคา/ต้นทุน) + เลขชุดของระบบ + เดิม→ใหม่ราย SKU + ใครย้อน/เมื่อไร
--   pos_sheet_commit()   : บันทึกข้อมูล + เวอร์ชัน + รายการช่องที่เปลี่ยน ในธุรกรรมเดียว (ตรวจเลขเวอร์ชันกันทับกัน)
--   เข้าถึงผ่านเซิร์ฟเวอร์ (service role) เท่านั้น · สิทธิ์ sheet.history / sheet.revert ตรวจที่ /api/admin/sheets

create table if not exists public.app_sheet_versions (
  id bigint generated always as identity primary key,
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  version int not null,
  data jsonb,                                    -- ภาพเต็ม (มีหรือไม่มีก็ได้)
  patch jsonb,                                   -- ส่วนต่างจาก version-1 (เมื่อไม่มีภาพเต็ม)
  reason text not null check (reason in ('baseline', 'create', 'import', 'duplicate', 'save', 'revert_cell', 'revert_save', 'restore')),
  detail jsonb,                                  -- เช่น {from_version, cell, forced, skipped[]} · สรุปโครงสร้าง
  cells_changed int not null default 0,
  saved_by text,
  saved_by_name text,
  saved_at timestamptz not null default now(),
  constraint app_sheet_versions_body_ck check (data is not null or patch is not null),
  constraint app_sheet_versions_uq unique (sheet_id, version)
);
create index if not exists app_sheet_versions_sheet_idx on public.app_sheet_versions (sheet_id, version desc);
create index if not exists app_sheet_versions_snap_idx on public.app_sheet_versions (sheet_id, version desc) where data is not null;

create table if not exists public.app_sheet_changes (
  id bigint generated always as identity primary key,
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  version int not null,
  kind text not null default 'cell' check (kind in ('cell', 'sheet_add', 'sheet_delete', 'sheet_rename', 'sheet_props', 'rows_insert', 'rows_delete', 'cols_insert', 'cols_delete', 'bulk')),
  sheet_name text,
  cell text,                                     -- "A1" (kind = cell)
  old_value text, old_formula text, new_value text, new_formula text,
  old_cell jsonb, new_cell jsonb,                -- ช่องเต็ม (รวมรูปแบบ) ใช้ย้อนได้ตรงทุกอย่าง
  detail jsonb,
  by_key text,
  by_name text,
  at timestamptz not null default now()
);
create index if not exists app_sheet_changes_ver_idx on public.app_sheet_changes (sheet_id, version desc);
create index if not exists app_sheet_changes_cell_idx on public.app_sheet_changes (sheet_id, sheet_name, cell, version desc);

create table if not exists public.app_sheet_apply_log (
  id bigint generated always as identity primary key,
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  template text not null check (template in ('price', 'cost')),
  batch_id uuid,                                 -- pos_price_batches.id / pos_cost_batches.id
  sheet_version int,
  sheet_name text,
  rows_applied int not null default 0,
  items jsonb,                                   -- [{sku, name?, field, old, new}] (สูงสุด 5,000)
  summary jsonb,
  by_key text,
  by_name text,
  at timestamptz not null default now(),
  reverted_by text,
  reverted_by_name text,
  reverted_at timestamptz,
  revert_result jsonb
);
create index if not exists app_sheet_apply_log_sheet_idx on public.app_sheet_apply_log (sheet_id, at desc);
create unique index if not exists app_sheet_apply_log_batch_uq on public.app_sheet_apply_log (template, batch_id) where batch_id is not null;

alter table public.app_sheet_versions enable row level security;
alter table public.app_sheet_changes enable row level security;
alter table public.app_sheet_apply_log enable row level security;
revoke all on public.app_sheet_versions, public.app_sheet_changes, public.app_sheet_apply_log from anon, authenticated;

-- บันทึกแบบอะตอม: อัปเดตไฟล์ (ตรวจเวอร์ชัน) + เวอร์ชัน + รายการช่องที่เปลี่ยน · คืนเลขเวอร์ชันใหม่ หรือ null เมื่อมีคนบันทึกก่อน
--   ถ้ายังไม่มีเวอร์ชันฐาน (ไฟล์เดิมก่อนมีระบบประวัติ) → เก็บภาพเต็มของข้อมูลเดิมเป็น "baseline" ก่อนในธุรกรรมเดียวกัน
create or replace function public.pos_sheet_commit(
  p_sheet uuid, p_expect int, p_data jsonb, p_cell_count int, p_by_key text, p_by_name text,
  p_reason text, p_detail jsonb, p_snapshot boolean, p_patch jsonb, p_changes jsonb, p_cells_changed int
) returns int language plpgsql set search_path = public, pg_temp as $$
declare s app_sheets; v int; now_ts timestamptz := now();
begin
  select * into s from app_sheets where id = p_sheet and deleted_at is null for update;
  if not found or s.version <> p_expect then return null; end if;
  if not exists (select 1 from app_sheet_versions where sheet_id = p_sheet and version = p_expect) then
    insert into app_sheet_versions(sheet_id, version, data, reason, saved_by, saved_by_name, saved_at)
    values (p_sheet, p_expect, s.data, 'baseline', s.updated_by, s.updated_by_name, s.updated_at);
  end if;
  update app_sheets set data = p_data, cell_count = p_cell_count, version = version + 1, updated_at = now_ts, updated_by = p_by_key, updated_by_name = p_by_name
   where id = p_sheet returning version into v;
  insert into app_sheet_versions(sheet_id, version, data, patch, reason, detail, cells_changed, saved_by, saved_by_name, saved_at)
  values (p_sheet, v, case when p_snapshot or p_patch is null then p_data end, case when p_snapshot then null else p_patch end,
          p_reason, p_detail, coalesce(p_cells_changed, 0), p_by_key, p_by_name, now_ts);
  if p_changes is not null and jsonb_typeof(p_changes) = 'array' and jsonb_array_length(p_changes) > 0 then
    insert into app_sheet_changes(sheet_id, version, kind, sheet_name, cell, old_value, old_formula, new_value, new_formula, old_cell, new_cell, detail, by_key, by_name, at)
    select p_sheet, v, coalesce(x.kind, 'cell'), x.sheet_name, x.cell, x.old_value, x.old_formula, x.new_value, x.new_formula, x.old_cell, x.new_cell, x.detail, p_by_key, p_by_name, now_ts
      from jsonb_to_recordset(p_changes) as x(kind text, sheet_name text, cell text, old_value text, old_formula text, new_value text, new_formula text, old_cell jsonb, new_cell jsonb, detail jsonb);
  end if;
  return v;
end $$;
revoke all on function public.pos_sheet_commit(uuid, int, jsonb, int, text, text, text, jsonb, boolean, jsonb, jsonb, int) from public, anon, authenticated;
grant execute on function public.pos_sheet_commit(uuid, int, jsonb, int, text, text, text, jsonb, boolean, jsonb, jsonb, int) to service_role;
