-- 0167 ชีตใหญ่เก็บเป็นก้อนแถว (row-block storage) — แก้ 1 ช่อง = เขียนแค่ก้อนที่มีช่องนั้น ไม่ใช่ข้อมูลทั้งไฟล์
--   เดิม: ทั้งสมุดงานเป็น jsonb ก้อนเดียว → แก้ 1 ช่องในชีต 300,000 ช่อง = เขียนใหม่ ~11 MB (+ ภาพเต็มในประวัติทุก 20 เวอร์ชัน) จนฐานข้อมูลล่ม
--   ใหม่ (เฉพาะไฟล์ใหญ่ > 50,000 ช่อง · ไฟล์เล็กเก็บแบบเดิมทุกอย่าง):
--     app_sheets.storage   = 'inline' (เดิม) | 'blocks' | 'pending' (กำลังสร้าง — ยังเปิดไม่ได้)
--     app_sheets.data      = เฉพาะคุณสมบัติสมุดงาน/ชีต (ชื่อ ความกว้าง ผสานเซลล์ กฎ ชื่อช่วง …) + _k = กุญแจชีต + _blk = {rows} — ไม่มีช่อง
--     app_sheet_blocks     = ช่องของแต่ละก้อนแถว (block_rows แถวต่อก้อน) แบบเพิ่มอย่างเดียว: ทุกครั้งที่ก้อนเปลี่ยน = แถวใหม่ (version = เวอร์ชันของไฟล์)
--                            ข้อมูลปัจจุบัน = ก้อนล่าสุดของแต่ละ (ชีต, เลขก้อน) · ข้อมูลเวอร์ชัน n = ก้อนล่าสุดที่ version ≤ n (ประวัติ/ย้อน/กู้คืนตรงทุกช่อง)
--     app_sheet_versions   = ทุกเวอร์ชันเก็บ data = คุณสมบัติ (เล็ก) · ไม่มีภาพเต็มทั้งไฟล์อีก · รายช่องที่เปลี่ยน (app_sheet_changes) + op-log เหมือนเดิม
--   ส่งก้อนใหญ่แบ่งเป็นหลายคำขอผ่าน app_sheet_block_stage (ตามกุญแจ token) แล้วฟังก์ชันย้ายเข้าในธุรกรรมเดียวกับการบันทึก
--   ฟังก์ชันเดิม (pos_sheet_commit / _collab_commit / _collab_commit_patch) ใช้กับไฟล์ inline ต่อ — ไฟล์ blocks = คืน null (ผู้เรียกโหลดใหม่แล้วไปทางใหม่)

alter table public.app_sheets add column if not exists storage text not null default 'inline';
alter table public.app_sheets drop constraint if exists app_sheets_storage_check;
alter table public.app_sheets add constraint app_sheets_storage_check check (storage in ('inline', 'blocks', 'pending'));
alter table public.app_sheets add column if not exists block_rows int;
alter table public.app_sheets drop constraint if exists app_sheets_block_rows_check;
alter table public.app_sheets add constraint app_sheets_block_rows_check check (block_rows is null or block_rows between 1 and 5000);

create table if not exists public.app_sheet_blocks (
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  sheet_key text not null check (char_length(sheet_key) between 1 and 32),
  block_no int not null check (block_no >= 0),
  version int not null,
  cells jsonb not null default '{}'::jsonb,       -- {"A1":{v,f?,…}} เฉพาะแถวของก้อนนี้ · {} = ก้อนว่าง (ลบช่องหมด)
  created_at timestamptz not null default now(),
  primary key (sheet_id, sheet_key, block_no, version)
);
alter table public.app_sheet_blocks alter column cells set compression lz4;

create table if not exists public.app_sheet_block_stage (
  token text not null check (char_length(token) between 8 and 64),
  sheet_id uuid not null references public.app_sheets(id) on delete cascade,
  sheet_key text not null check (char_length(sheet_key) between 1 and 32),
  block_no int not null check (block_no >= 0),
  cells jsonb not null,
  created_at timestamptz not null default now(),
  primary key (token, sheet_key, block_no)
);
create index if not exists app_sheet_block_stage_created_idx on public.app_sheet_block_stage (created_at);

alter table public.app_sheet_blocks enable row level security;
alter table public.app_sheet_block_stage enable row level security;
revoke all on public.app_sheet_blocks, public.app_sheet_block_stage from anon, authenticated;

-- ── ไฟล์ inline เดิม: ปฏิเสธเมื่อไฟล์กลายเป็น blocks แล้ว (กันเขียนข้อมูลทั้งไฟล์ทับคุณสมบัติ) · ลายเซ็นเดิม ──
create or replace function public.pos_sheet_commit(
  p_sheet uuid, p_expect int, p_data jsonb, p_cell_count int, p_by_key text, p_by_name text,
  p_reason text, p_detail jsonb, p_snapshot boolean, p_patch jsonb, p_changes jsonb, p_cells_changed int
) returns int language plpgsql set search_path = public, pg_temp as $$
declare s app_sheets; v int; now_ts timestamptz := now();
begin
  select * into s from app_sheets where id = p_sheet and deleted_at is null for update;
  if not found or s.version <> p_expect or s.storage <> 'inline' then return null; end if;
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

create or replace function public.pos_sheet_collab_commit_patch(
  p_sheet uuid, p_expect int, p_sheets jsonb, p_wb jsonb, p_cell_count int, p_by_key text, p_by_name text,
  p_reason text, p_detail jsonb, p_snapshot boolean, p_patch jsonb, p_changes jsonb, p_cells_changed int,
  p_client text, p_batch text, p_kind text, p_ops jsonb, p_conflicts jsonb
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare d jsonb; v int; st text; x jsonb; sh jsonb; c jsonb; i int;
begin
  select data, version, storage into d, v, st from app_sheets where id = p_sheet and deleted_at is null for update;
  if not found or v <> p_expect or st <> 'inline' then return null; end if;
  for x in select e from jsonb_array_elements(coalesce(p_sheets, '[]'::jsonb)) e loop
    i := (x->>'i')::int;
    sh := d->'sheets'->i;
    if sh is null then raise exception 'sheet index % missing', i; end if;
    c := ((sh->'cells') - coalesce(array(select jsonb_array_elements_text(x->'del')), '{}'::text[])) || coalesce(x->'set', '{}'::jsonb);
    if x ? 'meta' then sh := (x->'meta') || jsonb_build_object('name', sh->'name', 'cells', c);
    else sh := jsonb_set(sh, '{cells}', c); end if;
    d := jsonb_set(d, array['sheets', i::text], sh);
  end loop;
  if p_wb is not null then d := p_wb || jsonb_build_object('sheets', d->'sheets'); end if;
  return pos_sheet_collab_commit(p_sheet, p_expect, d, p_cell_count, p_by_key, p_by_name, p_reason, p_detail, p_snapshot, p_patch, p_changes, p_cells_changed, p_client, p_batch, p_kind, p_ops, p_conflicts);
end $$;

-- ── บันทึกไฟล์ blocks: คุณสมบัติ + ก้อนที่เปลี่ยน (ส่งตรง p_blocks และ/หรือที่พักไว้ด้วย p_token) + เวอร์ชัน + รายช่อง + op-log (เมื่อมี p_client) ──
--   คืน {version, seq?} · null = มีคนบันทึกก่อน/ไฟล์ไม่ใช่ blocks (ผู้เรียกโหลดใหม่แล้วลองอีกครั้ง)
create or replace function public.pos_sheet_commit_blocks(
  p_sheet uuid, p_expect int, p_meta jsonb, p_blocks jsonb, p_token text, p_cell_count int, p_by_key text, p_by_name text,
  p_reason text, p_detail jsonb, p_changes jsonb, p_cells_changed int,
  p_client text, p_batch text, p_kind text, p_ops jsonb, p_conflicts jsonb
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare s app_sheets; v int; q bigint; now_ts timestamptz := now();
begin
  select * into s from app_sheets where id = p_sheet and deleted_at is null for update;
  if not found or s.version <> p_expect or s.storage <> 'blocks' then
    if p_token is not null then delete from app_sheet_block_stage where token = p_token; end if;
    return null;
  end if;
  if not exists (select 1 from app_sheet_versions where sheet_id = p_sheet and version = p_expect) then
    insert into app_sheet_versions(sheet_id, version, data, reason, saved_by, saved_by_name, saved_at)
    values (p_sheet, p_expect, s.data, 'baseline', s.updated_by, s.updated_by_name, s.updated_at);
  end if;
  update app_sheets set data = p_meta, cell_count = p_cell_count, version = version + 1, updated_at = now_ts, updated_by = p_by_key, updated_by_name = p_by_name
   where id = p_sheet returning version into v;
  if p_token is not null then
    insert into app_sheet_blocks(sheet_id, sheet_key, block_no, version, cells)
    select p_sheet, sheet_key, block_no, v, cells from app_sheet_block_stage where token = p_token and sheet_id = p_sheet;
    delete from app_sheet_block_stage where token = p_token;
  end if;
  if p_blocks is not null and jsonb_typeof(p_blocks) = 'array' and jsonb_array_length(p_blocks) > 0 then
    insert into app_sheet_blocks(sheet_id, sheet_key, block_no, version, cells)
    select p_sheet, x.k, x.b, v, coalesce(x.cells, '{}'::jsonb) from jsonb_to_recordset(p_blocks) as x(k text, b int, cells jsonb)
    on conflict (sheet_id, sheet_key, block_no, version) do update set cells = excluded.cells;
  end if;
  insert into app_sheet_versions(sheet_id, version, data, patch, reason, detail, cells_changed, saved_by, saved_by_name, saved_at)
  values (p_sheet, v, p_meta, null, p_reason, p_detail, coalesce(p_cells_changed, 0), p_by_key, p_by_name, now_ts);
  if p_changes is not null and jsonb_typeof(p_changes) = 'array' and jsonb_array_length(p_changes) > 0 then
    insert into app_sheet_changes(sheet_id, version, kind, sheet_name, cell, old_value, old_formula, new_value, new_formula, old_cell, new_cell, detail, by_key, by_name, at)
    select p_sheet, v, coalesce(x.kind, 'cell'), x.sheet_name, x.cell, x.old_value, x.old_formula, x.new_value, x.new_formula, x.old_cell, x.new_cell, x.detail, p_by_key, p_by_name, now_ts
      from jsonb_to_recordset(p_changes) as x(kind text, sheet_name text, cell text, old_value text, old_formula text, new_value text, new_formula text, old_cell jsonb, new_cell jsonb, detail jsonb);
  end if;
  if p_client is null then return jsonb_build_object('version', v); end if;
  update app_sheets set op_seq = op_seq + 1 where id = p_sheet returning op_seq into q;
  insert into app_sheet_ops(sheet_id, seq, client_id, batch_id, kind, ops, conflicts, version, by_key, by_name)
  values (p_sheet, q, p_client, p_batch, coalesce(p_kind, 'edit'), p_ops, p_conflicts, v, p_by_key, p_by_name);
  return jsonb_build_object('version', v, 'seq', q);
end $$;

-- ── เปลี่ยนไฟล์ inline เป็น blocks (ข้อมูลเท่าเดิม · เวอร์ชันไม่เปลี่ยน): ก้อนทั้งหมดพักไว้ที่ p_token แล้วย้ายเข้าเป็น version = p_expect ──
--   false = เวอร์ชันเปลี่ยนระหว่างนั้น/ไม่ใช่ inline (ทิ้งของที่พักไว้ · ผู้เรียกไปทางเดิมหรือลองใหม่)
create or replace function public.pos_sheet_to_blocks(p_sheet uuid, p_expect int, p_meta jsonb, p_token text, p_block_rows int)
returns boolean language plpgsql set search_path = public, pg_temp as $$
declare s app_sheets;
begin
  select * into s from app_sheets where id = p_sheet and deleted_at is null for update;
  if not found or s.version <> p_expect or s.storage <> 'inline' then
    delete from app_sheet_block_stage where token = p_token;
    return false;
  end if;
  delete from app_sheet_blocks where sheet_id = p_sheet; -- เศษจากครั้งก่อนที่ไม่สำเร็จ (ไฟล์ inline ไม่ใช้ก้อนเลย)
  insert into app_sheet_blocks(sheet_id, sheet_key, block_no, version, cells)
  select p_sheet, sheet_key, block_no, p_expect, cells from app_sheet_block_stage where token = p_token and sheet_id = p_sheet;
  delete from app_sheet_block_stage where token = p_token;
  update app_sheets set storage = 'blocks', block_rows = p_block_rows, data = p_meta where id = p_sheet;
  return true;
end $$;

-- ── สร้างไฟล์ใหม่แบบ blocks: ไฟล์ + เหตุการณ์ + เวอร์ชันแรก (คุณสมบัติ) สถานะ pending → ส่งก้อนเข้าที่พัก → pos_sheet_blocks_finish ──
create or replace function public.pos_sheet_create_blocks(
  p_id uuid, p_title text, p_owner_key text, p_owner_email text, p_owner_name text, p_source text,
  p_meta jsonb, p_cell_count int, p_block_rows int, p_event_kind text, p_event_detail jsonb, p_reason text, p_version_detail jsonb
) returns table(id uuid, version int, op_seq bigint, created_at timestamptz, updated_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
declare s app_sheets;
begin
  insert into app_sheets(id, title, owner_key, owner_email, owner_name, data, source, cell_count, updated_by, updated_by_name, storage, block_rows)
  values (coalesce(p_id, gen_random_uuid()), p_title, p_owner_key, p_owner_email, p_owner_name, p_meta, p_source, p_cell_count, p_owner_key, p_owner_name, 'pending', p_block_rows)
  returning * into s;
  insert into app_sheet_events(sheet_id, kind, actor_key, actor_name, detail) values (s.id, p_event_kind, p_owner_key, p_owner_name, p_event_detail);
  insert into app_sheet_versions(sheet_id, version, data, reason, detail, cells_changed, saved_by, saved_by_name)
  values (s.id, s.version, s.data, p_reason, p_version_detail, p_cell_count, p_owner_key, p_owner_name);
  return query select s.id, s.version, s.op_seq, s.created_at, s.updated_at;
end $$;
create or replace function public.pos_sheet_blocks_finish(p_sheet uuid, p_token text) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare s app_sheets;
begin
  select * into s from app_sheets where id = p_sheet for update;
  if not found or s.storage <> 'pending' then delete from app_sheet_block_stage where token = p_token; return false; end if;
  insert into app_sheet_blocks(sheet_id, sheet_key, block_no, version, cells)
  select p_sheet, sheet_key, block_no, s.version, cells from app_sheet_block_stage where token = p_token and sheet_id = p_sheet;
  delete from app_sheet_block_stage where token = p_token;
  update app_sheets set storage = 'blocks' where id = p_sheet;
  return true;
end $$;

-- ── อ่าน: ดัชนีก้อนของเวอร์ชันใด ๆ (ล่าสุดของแต่ละ (ชีต, เลขก้อน) ที่ version ≤ p_upto · null = ปัจจุบัน) แล้วดึงเนื้อทีละชุด (ขนาน) ──
create or replace function public.pos_sheet_block_index(p_sheet uuid, p_upto int)
returns table(sheet_key text, block_no int, version int)
language sql stable set search_path = public, pg_temp as $$
  select distinct on (b.sheet_key, b.block_no) b.sheet_key, b.block_no, b.version
    from app_sheet_blocks b
   where b.sheet_id = p_sheet and (p_upto is null or b.version <= p_upto)
   order by b.sheet_key, b.block_no, b.version desc
$$;
create or replace function public.pos_sheet_blocks_get(p_sheet uuid, p_keys text[], p_nos int[], p_vers int[])
returns table(sheet_key text, block_no int, cells jsonb)
language sql stable set search_path = public, pg_temp as $$
  select b.sheet_key, b.block_no, b.cells
    from unnest(p_keys, p_nos, p_vers) as w(k, n, v)
    join app_sheet_blocks b on b.sheet_id = p_sheet and b.sheet_key = w.k and b.block_no = w.n and b.version = w.v
$$;

revoke all on function public.pos_sheet_commit_blocks(uuid, int, jsonb, jsonb, text, int, text, text, text, jsonb, jsonb, int, text, text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.pos_sheet_to_blocks(uuid, int, jsonb, text, int) from public, anon, authenticated;
revoke all on function public.pos_sheet_create_blocks(uuid, text, text, text, text, text, jsonb, int, int, text, jsonb, text, jsonb) from public, anon, authenticated;
revoke all on function public.pos_sheet_blocks_finish(uuid, text) from public, anon, authenticated;
revoke all on function public.pos_sheet_block_index(uuid, int) from public, anon, authenticated;
revoke all on function public.pos_sheet_blocks_get(uuid, text[], int[], int[]) from public, anon, authenticated;
grant execute on function public.pos_sheet_commit_blocks(uuid, int, jsonb, jsonb, text, int, text, text, text, jsonb, jsonb, int, text, text, text, jsonb, jsonb) to service_role;
grant execute on function public.pos_sheet_to_blocks(uuid, int, jsonb, text, int) to service_role;
grant execute on function public.pos_sheet_create_blocks(uuid, text, text, text, text, text, jsonb, int, int, text, jsonb, text, jsonb) to service_role;
grant execute on function public.pos_sheet_blocks_finish(uuid, text) to service_role;
grant execute on function public.pos_sheet_block_index(uuid, int) to service_role;
grant execute on function public.pos_sheet_blocks_get(uuid, text[], int[], int[]) to service_role;
