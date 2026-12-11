-- =====================================================================
-- 0161 ขายสินค้าที่ "ยังไม่มี SKU ในระบบ" (ต่อยอดรายการขายก่อน 0044)
--
--   หน้าร้านขายของที่ยังไม่มีในแคตตาล็อกได้ โดยบันทึกเป็นรายการขายก่อน (pos_deferred_sales)
--   ที่มีบรรทัด "รอผูก SKU": draft.items[i].product_id = null + draft.items[i].pending_sku = {...ชื่อ/แบรนด์/บาร์โค้ด/SN ที่พิมพ์/รูป}
--   • ยังไม่เป็นบิลขาย → ยังไม่ส่ง JST/OneWarehouse · ยังไม่ตัด/กันสต๊อก · ยังไม่ให้แต้ม
--   • หลังบ้านผูก SKU จริง (pos_map_deferred_pending_line) → กันสต๊อก + กัน SN เหมือนรายการขายก่อนทั่วไป
--   • ผูกครบทุกบรรทัดแล้ว ปิดบิลด้วยปุ่มเดิม (pos_post_deferred_sale) → บิลจริง + สมุดสต๊อก + SN + คิว JST ตามปกติ
--     (เวลาขายใช้ sale_occurred_at = วันที่ขายจริง รายงานยอดขายจึงลงวันถูก)
--   ไม่แก้ฟังก์ชันชำระเงินเดิม — เพิ่มแค่ตัวกันปิดบิล + ฟังก์ชันผูก SKU + bucket รูป
-- =====================================================================

-- 1) ตัวกัน: ห้ามปิดบิลขณะยังมีบรรทัดที่ยังไม่ผูก SKU (กันทุกทาง ไม่ใช่แค่หน้าเว็บ)
create or replace function pos_deferred_pending_guard()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.state = 'posted' and old.state is distinct from 'posted'
     and exists (select 1 from jsonb_array_elements(coalesce(new.draft->'items', '[]'::jsonb)) i
                 where nullif(i->>'product_id', '') is null) then
    raise exception 'sku_pending';
  end if;
  return new;
end $$;
drop trigger if exists pos_deferred_pending_guard on pos_deferred_sales;
create trigger pos_deferred_pending_guard before update of state on pos_deferred_sales
  for each row execute function pos_deferred_pending_guard();

-- 2) ผูกบรรทัดรอ SKU กับสินค้าจริง (ทีละบรรทัด · ล็อกสาขาเดียวกับ checkout · version กันแก้ซ้อน)
create or replace function pos_map_deferred_pending_line(
  p_id uuid, p_actor uuid, p_version integer, p_line integer, p_product uuid, p_serials jsonb, p_note text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d pos_deferred_sales; b uuid; item jsonb; p products; st stock_levels; sn text;
  v_qty numeric; v_serials jsonb := '[]'; v_issues jsonb; v_reserved jsonb; v_items jsonb; n integer;
begin
  perform pos_assert_actor_active(p_actor);
  select branch_id into b from pos_deferred_sales where id = p_id;
  if b is null then raise exception 'deferred_not_found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('checkout:' || b::text, 0));
  select * into d from pos_deferred_sales where id = p_id for update;
  if d.state <> 'pending' then raise exception 'deferred_not_pending'; end if;
  if d.version <> p_version then raise exception 'deferred_version_conflict'; end if;
  n := jsonb_array_length(d.draft->'items');
  if p_line is null or p_line < 0 or p_line >= n then raise exception 'invalid_pending_line'; end if;
  item := d.draft->'items'->p_line;
  if nullif(item->>'product_id', '') is not null or jsonb_typeof(item->'pending_sku') is distinct from 'object' then
    raise exception 'pending_line_already_mapped';
  end if;
  select * into p from products where id = p_product;
  if not found then raise exception 'product_not_found'; end if;
  v_qty := (item->>'qty')::numeric;
  if v_qty is null or v_qty <= 0 then raise exception 'invalid_quantity'; end if;

  -- SN ที่ส่งมอบจริง: ต้องเป็นของสินค้านี้ อยู่สาขานี้ พร้อมขาย และยังไม่ถูกจองที่อื่น
  if p_serials is null then p_serials := '[]'; end if;
  if jsonb_typeof(p_serials) <> 'array' or jsonb_array_length(p_serials) > v_qty then raise exception 'serial_count_mismatch'; end if;
  if (not p.track_serial) and jsonb_array_length(p_serials) > 0 then raise exception 'serial_not_tracked'; end if;
  for sn in select upper(trim(value)) from jsonb_array_elements_text(p_serials) loop
    if length(sn) not between 1 and 200 then raise exception 'invalid_serial'; end if;
    if v_serials ? sn then raise exception 'duplicate_serial'; end if;
    if exists (select 1 from serials where upper(trim(serial_no)) = sn
               and (branch_id is distinct from b or product_id is distinct from p.id or status <> 'in_stock')) then
      raise exception 'serial_not_available';
    end if;
    if exists (select 1 from pos_checkout_holds h, lateral jsonb_array_elements(h.quote->'items') i
               where h.status = 'active' and (h.expires_at > now() or jsonb_array_length(h.recorded_payments) > 0) and i->'serials' ? sn) then
      raise exception 'serial_reserved';
    end if;
    insert into pos_deferred_serial_claims(serial_key, sale_id, product_id) values (sn, p_id, p.id);
    v_serials := v_serials || to_jsonb(sn);
  end loop;

  -- ปัญหาที่เหลือของบรรทัดนี้ (คำนวณใหม่) — ตัด sku_pending ของบรรทัดนี้ออก
  select coalesce(jsonb_agg(x), '[]') into v_issues from jsonb_array_elements(d.issues) x
   where not (x->>'code' = 'sku_pending' and (x->>'line')::int = p_line);
  if not p.is_active then v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'inactive')); end if;
  if p.serial_policy_confirmed = false then v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'sn_policy_unknown')); end if;
  if p.track_serial and jsonb_array_length(v_serials) < v_qty then v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'sn_missing')); end if;
  if p.price is distinct from (item->>'unit_price')::numeric then v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'price_override')); end if;
  if p.brand_id is null or p.category_id is null then v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'master_data')); end if;
  if p.kind::text = 'bundle' then v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'bundle')); end if;

  -- กันสต๊อกเหมือนตอนสร้างรายการขายก่อน (On Hand ตัดตอนปิดบิล)
  v_reserved := d.reserved_items;
  if p.is_stocked then
    select * into st from stock_levels where branch_id = b and product_id = p.id for update;
    if not found then
      insert into stock_levels(branch_id, product_id, qty_on_hand, opening_pending) values (b, p.id, 0, true) returning * into st;
      v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'stock_uninitialized'));
    elsif st.opening_pending then
      v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'stock_uninitialized'));
    end if;
    if st.qty_on_hand + st.qty_otwo - st.qty_reserved - st.qty_reserved_order - st.qty_quarantine - st.qty_held < v_qty
       or pos_sale_block_reason(p.id, b) is not null then
      v_issues := v_issues || jsonb_build_array(jsonb_build_object('product_id', p.id, 'code', 'stock_short'));
    end if;
    update stock_levels set updated_at = now(), qty_reserved_order = qty_reserved_order + v_qty where branch_id = b and product_id = p.id;
    v_reserved := v_reserved || jsonb_build_array(jsonb_build_object('product_id', p.id, 'qty', v_qty));
  end if;

  -- บรรทัดใหม่: ใช้รหัส/ชื่อสินค้าจริง · ราคาขายจริงเดิม (ลูกค้าจ่ายแล้ว) · เก็บสิ่งที่หน้าร้านพิมพ์ไว้ใน pending_sku
  item := item || jsonb_build_object(
    'product_id', p.id, 'sku', p.sku, 'name', p.name_th,
    'kind', case when p.kind::text = 'service' then 'service' when p.kind::text = 'fee' then 'fee' else 'goods' end,
    'track_serial', p.track_serial, 'serials', v_serials,
    'pending_sku', (item->'pending_sku') || jsonb_build_object(
      'mapped_product_id', p.id, 'mapped_sku', p.sku, 'mapped_by', p_actor, 'mapped_at', now(),
      'map_note', nullif(left(coalesce(p_note, ''), 500), '')));
  v_items := jsonb_set(d.draft->'items', array[p_line::text], item);

  update pos_deferred_sales
     set draft = jsonb_set(draft, '{items}', v_items), issues = v_issues, reserved_items = v_reserved,
         version = version + 1, updated_at = now()
   where id = p_id returning * into d;
  insert into pos_deferred_audit(sale_id, actor_id, action, detail) values (p_id, p_actor, 'pending_mapped',
    jsonb_build_object('line', p_line, 'typed_name', item#>>'{pending_sku,name}', 'product_id', p.id, 'sku', p.sku,
                       'serials', v_serials, 'note', nullif(left(coalesce(p_note, ''), 500), '')));
  return to_jsonb(d);
end $$;
revoke all on function pos_map_deferred_pending_line(uuid, uuid, integer, integer, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function pos_map_deferred_pending_line(uuid, uuid, integer, integer, uuid, jsonb, text) to service_role;
revoke all on function pos_deferred_pending_guard() from public, anon, authenticated;

-- 3) รูปสินค้าที่หน้าร้านถ่ายไว้ (ส่วนตัว · อ่านผ่าน signed URL จากเซิร์ฟเวอร์เท่านั้น)
insert into storage.buckets (id, name, public) values ('pending-sku', 'pending-sku', false) on conflict (id) do nothing;
