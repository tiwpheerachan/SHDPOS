-- =====================================================================
-- 0169 สินค้าในใบโอนจากคลังกลางที่ "ยังไม่มีใน POS" → แจ้งเตือนทันที + เพิ่มเข้า POS จากข้อมูลคลังกลาง
--   เดิม: ใบโอนขาเข้าตัดบรรทัดที่ไม่มีสินค้าใน POS ทิ้ง (เหลือแค่โน้ต) → รับเข้าสต๊อกไม่ได้ → ถึงเวลาขายไม่มีสินค้า
--   ใหม่: ใบโอนเก็บบรรทัดนั้นไว้ (missing_items ในใบ) + งาน/กระดิ่งถึงหัวหน้าสาขา
--         พนักงานที่มีสิทธิ์กด "เพิ่มเข้า POS" → สร้างสินค้าจากข้อมูล OneWarehouse (ปิดขาย รอตรวจ) แล้วผูกเข้าใบโอนให้รับของได้ทันที
--         ผู้ดูแลสินค้าได้งาน "ตั้งราคา/ตรวจแล้วเปิดขาย" ทันที (ของเข้าสต๊อกแล้วแต่ยังขายไม่ได้จนกว่าจะเปิดขาย)
-- =====================================================================

-- งานในศูนย์งาน: เพิ่มชนิด missing_product (ใบโอนมีสินค้าไม่อยู่ใน POS) + product_review (สินค้าใหม่รอตั้งราคา/เปิดขาย)
alter table pos_work_items drop constraint if exists pos_work_items_source_kind_check;
alter table pos_work_items add constraint pos_work_items_source_kind_check
  check (source_kind in ('manual','deferred_sale','ow_sale','ow_transfer','ow_return','count_review','tax_invoice','missing_product','product_review'));

-- ผู้ดูแลสินค้า (ผู้มี admin.product_manage: ติ๊กรายคน หรือ ตำแหน่ง brand_admin/hq/owner ที่ไม่ถูกห้าม) ที่เข้าถึงสาขานี้ · ไม่มีเลย → เจ้าของ
create or replace function pos_product_admin_recipients(p_branch uuid)
returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  with m as (
    select e.id, e.role::text as role from employees e
     where e.status = 'active' and e.app_access is not false
       and coalesce(e.permission_overrides->>'admin.product_manage', '') <> 'deny'
       and (e.permission_overrides->>'admin.product_manage' = 'allow' or e.role::text in ('brand_admin', 'hq', 'owner'))
       and (p_branch is null or e.role::text = 'owner' or pos_work_branch_access(e.id, p_branch))
  )
  select id from (
    select id, role from m where role <> 'owner' or not exists (select 1 from m where role <> 'owner')
  ) x order by (role = 'owner'), id limit 30
$$;
revoke all on function pos_product_admin_recipients(uuid) from public, anon, authenticated;

-- งาน "ใบโอนมีสินค้าไม่อยู่ใน POS" (1 ใบโอน = 1 งาน) · รายการว่าง = ปิดงานให้เอง · รายการเปลี่ยน = อัปเดต/เปิดงานใหม่ (กระดิ่งแจ้งเตือน)
create or replace function pos_missing_product_task(p_transfer uuid, p_branch uuid, p_actor uuid, p_transfer_no text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  n int := coalesce(jsonb_array_length(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end), 0);
  v_lead uuid; v_task uuid; v_sig text; v_list text;
begin
  if p_transfer is null or p_branch is null then raise exception 'missing_task_args'; end if;
  if n = 0 then
    update pos_work_items set status = 'done', completed_at = now(), updated_at = now(), version = version + 1
     where source_kind = 'missing_product' and source_id = p_transfer and status not in ('done', 'cancelled');
    return null;
  end if;
  v_lead := pos_ow_issue_assignee(p_branch, p_actor);
  if v_lead is null then return null; end if;
  v_sig := md5(p_items::text);
  select string_agg((i->>'sku') || coalesce(' · ' || nullif(i->>'name', ''), '') || ' ×' || coalesce(i->>'qty', '?'), ', ')
    into v_list from jsonb_array_elements(p_items) i;
  insert into pos_work_items(branch_id, created_by, assigned_to, title, description, priority, source_kind, source_id, source_sig)
  values (p_branch, coalesce(p_actor, v_lead), v_lead,
    left('ใบโอน ' || coalesce(p_transfer_no, '') || ' มีสินค้า ' || n || ' รายการที่ยังไม่มีใน POS', 200),
    left('เปิดใบโอนนี้ที่หน้า "โอนสินค้า" แล้วกด "เพิ่มเข้า POS" ก่อนรับของ — ระบบดึงชื่อ/บาร์โค้ด/การติดตาม SN จากคลังกลางให้ ไม่ต้องพิมพ์เอง · ' || coalesce(v_list, ''), 2000),
    'high', 'missing_product', p_transfer, v_sig)
  on conflict (source_kind, source_id) do update
     set title = excluded.title, description = excluded.description, source_sig = excluded.source_sig, priority = 'high',
         status = case when pos_work_items.status in ('done', 'cancelled') then 'todo' else pos_work_items.status end,
         completed_at = null, updated_at = now(), version = pos_work_items.version + 1
   where pos_work_items.source_sig is distinct from excluded.source_sig
  returning id into v_task;
  return v_task;
end $$;
revoke all on function pos_missing_product_task(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

-- สร้างสินค้า 1 ตัวจากข้อมูลคลังกลาง (OneWarehouse /products) — ปิดขาย รอตรวจ · ซ้ำ = คืนตัวเดิม (idempotent)
--   p_detail: { sku, name, short_name, barcode, brand, category, serial_tracking, is_combined, sale_price, cost_price, image_url }
--   ไม่ตั้งราคาขาย (ราคาต้องผ่านผู้มีสิทธิ์ตั้งราคา) — เก็บราคาจากคลังกลางไว้เป็นข้อมูลอ้างอิงในงานตรวจ
create or replace function pos_add_product_from_ow(p_actor uuid, p_sku text, p_detail jsonb, p_branch uuid, p_ref text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  key text := upper(trim(coalesce(p_sku, ''))); d jsonb := coalesce(p_detail, '{}'::jsonb);
  p products; v_brand uuid; v_category uuid; v_barcode text; v_barcode_note text; n int; v_task uuid; r uuid; v_lead uuid; v_ref_price text;
begin
  perform pos_assert_actor_active(p_actor);
  if key = '' then raise exception 'sku_required'; end if;
  if upper(trim(coalesce(d->>'sku', ''))) <> key then raise exception 'ow_sku_mismatch'; end if;
  if p_branch is null or not pos_work_branch_access(p_actor, p_branch) then raise exception 'branch_forbidden'; end if;
  perform pg_advisory_xact_lock(hashtextextended('catalog:' || key, 0));
  select count(*) into n from products where upper(trim(sku)) = key;
  if n > 1 then raise exception 'duplicate_sku_in_pos'; end if;
  select * into p from products where upper(trim(sku)) = key;
  if p.id is not null then return jsonb_build_object('id', p.id, 'sku', p.sku, 'created', false, 'is_active', p.is_active); end if;

  v_barcode := nullif(trim(d->>'barcode'), '');
  if v_barcode is not null then
    perform pg_advisory_xact_lock(hashtextextended('barcode:' || v_barcode, 0));
    if exists (select 1 from product_barcodes b where b.barcode = v_barcode) then
      v_barcode_note := 'บาร์โค้ดจากคลังกลางถูกใช้กับสินค้าอื่นแล้ว — ไม่ได้ผูก'; v_barcode := null;
    end if;
  end if;
  select case when count(*) = 1 then (array_agg(id))[1] end into v_brand from brands
   where lower(trim(code)) = lower(trim(d->>'brand')) or lower(trim(name)) = lower(trim(d->>'brand'));
  select case when count(*) = 1 then (array_agg(id))[1] end into v_category from categories
   where lower(trim(code)) = lower(trim(d->>'category')) or lower(trim(name_th)) = lower(trim(d->>'category')) or lower(trim(name_en)) = lower(trim(d->>'category'));
  v_ref_price := case when jsonb_typeof(d->'sale_price') = 'number' then ' · ราคาในคลังกลาง ' || (d->>'sale_price') else '' end;

  insert into products(sku, name_th, short_name, brand_id, category_id, price, cost, kind, track_serial, image_url, is_active, review_note)
  values (trim(p_sku), coalesce(nullif(trim(d->>'name'), ''), trim(p_sku)), nullif(trim(d->>'short_name'), ''), v_brand, v_category,
    0, coalesce((case when jsonb_typeof(d->'cost_price') = 'number' then (d->>'cost_price')::numeric end), 0),
    case when (d->>'is_combined') = 'true' then 'bundle'::product_kind else 'goods'::product_kind end,
    coalesce((case when jsonb_typeof(d->'serial_tracking') = 'boolean' then (d->>'serial_tracking')::boolean end), false),
    nullif(d->>'image_url', ''), false,
    left('เพิ่มจากใบโอน ' || coalesce(p_ref, '') || ' · รอตั้งราคา/ตรวจแบรนด์ หมวด SN ก่อนเปิดขาย' || v_ref_price || coalesce(' · ' || v_barcode_note, ''), 500))
  returning * into p;
  if v_barcode is not null then insert into product_barcodes(product_id, barcode) values (p.id, v_barcode) on conflict do nothing; end if;

  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('product_add_from_transfer', p_actor, p_branch, 'products', p.id, p_ref,
    jsonb_build_object('sku', p.sku, 'name', p.name_th, 'track_serial', p.track_serial, 'kind', p.kind, 'brand_matched', v_brand is not null,
      'category_matched', v_category is not null, 'barcode', v_barcode, 'ow', d));

  -- งานถึงผู้ดูแลสินค้า: ตั้งราคา/ตรวจแล้วเปิดขาย (ของกำลังเข้าสต๊อกสาขา)
  select x into v_lead from pos_product_admin_recipients(p_branch) x limit 1;
  if v_lead is not null then
    insert into pos_work_items(branch_id, created_by, assigned_to, title, description, priority, source_kind, source_id)
    values (p_branch, p_actor, v_lead, left('สินค้าใหม่จากใบโอน รอตั้งราคา/เปิดขาย: ' || p.name_th || ' (' || p.sku || ')', 200),
      'สาขาเพิ่มสินค้านี้ตอนรับของจากใบโอน ' || coalesce(p_ref, '') || ' — ของเข้าสต๊อกได้แล้วแต่ยังขายไม่ได้ ตั้งราคา ตรวจแบรนด์/หมวด/SN แล้วกดเปิดขายที่ หลังบ้าน › สินค้า' || v_ref_price,
      'high', 'product_review', p.id)
    on conflict (source_kind, source_id) do nothing
    returning id into v_task;
    if v_task is not null then
      for r in select x from pos_product_admin_recipients(p_branch) x loop
        if r <> v_lead then
          insert into pos_work_notifications(recipient_id, task_id, event_key, title)
          values (r, v_task, 'product_review:' || p.id || ':new', left('สินค้าใหม่รอตั้งราคา/เปิดขาย: ' || p.name_th, 200)) on conflict do nothing;
        end if;
      end loop;
    end if;
  end if;
  return jsonb_build_object('id', p.id, 'sku', p.sku, 'created', true, 'is_active', false, 'brand_matched', v_brand is not null,
    'category_matched', v_category is not null, 'barcode_note', v_barcode_note);
end $$;
revoke all on function pos_add_product_from_ow(uuid, text, jsonb, uuid, text) from public, anon, authenticated;

-- เปิดขายแล้ว → ปิดงาน "รอตั้งราคา/เปิดขาย" ให้เอง
create or replace function pos_product_review_task_close()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.is_active and not coalesce(old.is_active, false) then
    update pos_work_items set status = 'done', completed_at = now(), updated_at = now(), version = version + 1
     where source_kind = 'product_review' and source_id = new.id and status not in ('done', 'cancelled');
  end if;
  return new;
end $$;
drop trigger if exists pos_product_review_task_close on products;
create trigger pos_product_review_task_close after update of is_active on products
  for each row execute function pos_product_review_task_close();
