-- =====================================================================
-- 0171 แม่แบบใบเสร็จรายแบรนด์
--   brand_id = null → แม่แบบกลาง (ข้อมูลบริษัท: ชื่อ เลขผู้เสียภาษี ที่อยู่ โทร + ค่าเริ่มต้นทุกแบรนด์)
--   brand_id = แบรนด์ → ทับเฉพาะส่วนที่แบรนด์ตั้ง (โลโก้ หัวเอกสาร ช่องที่แสดง เงื่อนไขรับประกัน ข้อความท้าย)
--   config = jsonb (โครงสร้างตรวจในแอป lib/receipt-template.ts) · version กันแก้ทับกัน · ทุกการแก้ลง audit_logs
-- =====================================================================
create table if not exists pos_receipt_templates (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references brands(id) on delete cascade,
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  version integer not null default 1,
  updated_by uuid references employees(id),
  updated_at timestamptz not null default now()
);
create unique index if not exists pos_receipt_templates_brand on pos_receipt_templates (brand_id) where brand_id is not null;
create unique index if not exists pos_receipt_templates_default on pos_receipt_templates ((true)) where brand_id is null;
alter table pos_receipt_templates enable row level security;
revoke all on pos_receipt_templates from anon, authenticated;

-- บันทึกแม่แบบ (สร้าง/แก้) แบบกันแก้ทับ: p_version = เวอร์ชันที่หน้าจอเห็น (0 = ยังไม่มี)
create or replace function pos_save_receipt_template(p_actor uuid, p_brand uuid, p_config jsonb, p_version integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cur pos_receipt_templates; nxt pos_receipt_templates;
begin
  perform pos_assert_actor_active(p_actor);
  if jsonb_typeof(p_config) is distinct from 'object' then raise exception 'receipt_invalid_config'; end if;
  if p_brand is not null and not exists (select 1 from brands where id = p_brand) then raise exception 'receipt_brand_not_found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('receipt:' || coalesce(p_brand::text, 'default'), 0));
  select * into cur from pos_receipt_templates where brand_id is not distinct from p_brand;
  if coalesce(cur.version, 0) <> coalesce(p_version, 0) then raise exception 'receipt_version_conflict'; end if;
  if cur.id is null then
    insert into pos_receipt_templates(brand_id, config, version, updated_by) values (p_brand, p_config, 1, p_actor) returning * into nxt;
  else
    update pos_receipt_templates set config = p_config, version = version + 1, updated_by = p_actor, updated_at = now() where id = cur.id returning * into nxt;
  end if;
  insert into audit_logs(action, actor_id, ref_table, ref_id, before_data, after_data)
  values ('receipt_template_save', p_actor, 'pos_receipt_templates', nxt.id, cur.config, jsonb_build_object('brand_id', p_brand, 'config', p_config, 'version', nxt.version));
  return jsonb_build_object('id', nxt.id, 'brand_id', nxt.brand_id, 'version', nxt.version, 'updated_at', nxt.updated_at);
end $$;
revoke all on function pos_save_receipt_template(uuid, uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function pos_save_receipt_template(uuid, uuid, jsonb, integer) to service_role;
