-- 0160 ชีตงานไม่จำกัดจำนวนช่อง ("ไม่จำกัด" — เปิดรายงานใหญ่ในชีตได้ทั้งหมด)
--   1) เลิกเพดาน cell_count ≤ 50,000 และขนาดข้อมูล ≤ 5 MB (ตัวตรวจขนาดเดิมแปลง jsonb ทั้งก้อนเป็นข้อความทุกครั้งที่บันทึก — ช้าเมื่อไฟล์ใหญ่)
--   ขอบเขตจริงที่เหลือ: แถวไม่เกิน 1,048,576 (เท่า Excel · ตรวจในแอป) · ตัวคำขอส่งแบบแบ่งส่ง (lib/sheets-client) ไม่ติดเพดานขนาดคำขอ
alter table public.app_sheets drop constraint if exists app_sheets_cell_count_check;
alter table public.app_sheets add constraint app_sheets_cell_count_check check (cell_count >= 0);
alter table public.app_sheets drop constraint if exists app_sheets_size_ck;

-- 2) ส่วนของตารางที่แบ่งส่ง (create_part) — เก็บชั่วคราวจนส่วนสุดท้ายมาถึง แล้วลบทิ้ง · ค้างเกิน 1 วันลบอัตโนมัติตอนมีการส่งครั้งถัดไป
create table if not exists public.app_sheet_uploads (
  owner_key text not null,
  upload_key text not null check (char_length(upload_key) between 8 and 64),
  part int not null check (part between 0 and 10000),
  body bytea not null,                       -- gzip ของ JSON {rows, refs}
  created_at timestamptz not null default now(),
  primary key (owner_key, upload_key, part)
);
create index if not exists app_sheet_uploads_created_idx on public.app_sheet_uploads (created_at);
alter table public.app_sheet_uploads enable row level security;
revoke all on public.app_sheet_uploads from anon, authenticated;

-- 3) บันทึกการแก้ร่วมแบบส่งแค่ส่วนต่าง (ชีตใหญ่) — เดิมส่งข้อมูลทั้งไฟล์ทุกครั้งที่แก้ (หลาย MB ต่อการแก้ 1 ช่อง)
--   p_sheets = [{i, set:{ช่อง:ค่า}, del:[ช่อง], meta?:{คุณสมบัติชีตทั้งชุด}}] · p_wb = คุณสมบัติสมุดงานทั้งชุด (null = ไม่เปลี่ยน)
--   ฐานข้อมูลประกอบข้อมูลใหม่จากข้อมูลปัจจุบัน (ล็อกแถว + ตรวจเวอร์ชัน) แล้วใช้ pos_sheet_collab_commit ตัวเดิม (ประวัติ/op-log เหมือนเดิมทุกอย่าง)
create or replace function public.pos_sheet_collab_commit_patch(
  p_sheet uuid, p_expect int, p_sheets jsonb, p_wb jsonb, p_cell_count int, p_by_key text, p_by_name text,
  p_reason text, p_detail jsonb, p_snapshot boolean, p_patch jsonb, p_changes jsonb, p_cells_changed int,
  p_client text, p_batch text, p_kind text, p_ops jsonb, p_conflicts jsonb
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare d jsonb; v int; x jsonb; sh jsonb; c jsonb; i int;
begin
  select data, version into d, v from app_sheets where id = p_sheet and deleted_at is null for update;
  if not found or v <> p_expect then return null; end if;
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
revoke all on function public.pos_sheet_collab_commit_patch(uuid, int, jsonb, jsonb, int, text, text, text, jsonb, boolean, jsonb, jsonb, int, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.pos_sheet_collab_commit_patch(uuid, int, jsonb, jsonb, int, text, text, text, jsonb, boolean, jsonb, jsonb, int, text, text, text, jsonb, jsonb) to service_role;
