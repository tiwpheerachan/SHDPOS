-- =====================================================================
-- 0126 ราคาปกติ: ตั้งล่วงหน้า + เหตุผลในประวัติ + ตั้งราคาสินค้าคลังกลาง (Dataverse) ที่ยังไม่อยู่ใน POS
--   1) price_list_schedules: ราคาปกติใหม่ที่มีผลตามวันเวลา (รอ → ใช้แล้ว / ยกเลิก)
--      • pos_effective_prices ใช้ราคาที่ถึงเวลาแล้วทันที (ไม่ต้องรอ job) · job ในเว็บเรียก pos_apply_due_list_schedules ทุก 1 นาทีเพื่อเขียนลง products.price
--   2) ประวัติราคาปกติเก็บ "เหตุผล" ด้วย (pos.price_reason)
--   3) pos_prepare_dv_product: สร้างสินค้าใน POS จากแคตตาล็อก Dataverse แบบ "ยังไม่เปิดขาย" (ต้องตรวจ SN/หมวดก่อนเปิดขายตามขั้นตอนเดิม)
-- =====================================================================
create table if not exists price_list_schedules (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  price numeric(12,2) not null check (price > 0 and price <= 10000000),
  effective_at timestamptz not null,
  reason text not null check (length(btrim(reason)) >= 3),
  status text not null default 'pending' check (status in ('pending', 'applied', 'cancelled')),
  created_by uuid, created_at timestamptz not null default now(),
  applied_at timestamptz, cancelled_by uuid, cancelled_at timestamptz
);
alter table pos_price_events drop constraint if exists pos_price_events_kind_check;
alter table pos_price_events add constraint pos_price_events_kind_check check (kind in ('list_price', 'rule_create', 'rule_update', 'rule_status', 'list_schedule', 'list_schedule_cancel'));
create index if not exists price_list_schedules_due on price_list_schedules (effective_at) where status = 'pending';
create index if not exists price_list_schedules_product on price_list_schedules (product_id, effective_at desc);
alter table price_list_schedules enable row level security;
revoke all on price_list_schedules from anon, authenticated;

-- เหตุผลในประวัติราคาปกติ
create or replace function pos_price_event_list() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.price is distinct from old.price then
    insert into pos_price_events(kind, product_ids, batch_id, before, after, actor_id)
    values ('list_price', array[new.id], pos_price_ctx('batch'), jsonb_build_object('price', old.price),
            jsonb_strip_nulls(jsonb_build_object('price', new.price, 'sku', new.sku, 'reason', nullif(current_setting('pos.price_reason', true), ''), 'schedule_id', nullif(current_setting('pos.price_schedule', true), ''))),
            pos_price_ctx('actor'));
  end if;
  return new;
end $$;

create or replace function pos_set_list_price(p_actor uuid, p_product uuid, p_price numeric, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare p products; v_old numeric;
begin
  perform pos_assert_actor_active(p_actor);
  if p_price is null or p_price <= 0 or p_price > 10000000 then raise exception 'list_price_invalid'; end if;
  if length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'list_price_reason_required'; end if;
  select * into p from products where id = p_product for update;
  if not found then raise exception 'list_price_product_not_found'; end if;
  v_old := p.price;
  if v_old = round(p_price, 2) then return jsonb_build_object('id', p.id, 'price', v_old, 'unchanged', true); end if;
  perform set_config('pos.actor', p_actor::text, true);
  perform set_config('pos.price_reason', left(btrim(p_reason), 500), true);
  update products set price = round(p_price, 2), updated_at = now() where id = p.id;
  perform set_config('pos.price_reason', '', true);
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, before_data, after_data)
  values ('list_price_update', p_actor, 'products', p.id, p.sku, jsonb_build_object('price', v_old), jsonb_build_object('price', round(p_price, 2), 'reason', btrim(p_reason)));
  return jsonb_build_object('id', p.id, 'price', round(p_price, 2), 'before', v_old);
end $$;

-- ตั้งราคาปกติล่วงหน้า (ถ้าเวลาถึงแล้ว = เปลี่ยนทันที)
create or replace function pos_schedule_list_price(p_actor uuid, p_product uuid, p_price numeric, p_effective_at timestamptz, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare s price_list_schedules; p products;
begin
  perform pos_assert_actor_active(p_actor);
  if p_price is null or p_price <= 0 or p_price > 10000000 then raise exception 'list_price_invalid'; end if;
  if length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'list_price_reason_required'; end if;
  if p_effective_at is null or p_effective_at <= now() then return pos_set_list_price(p_actor, p_product, p_price, p_reason); end if;
  if p_effective_at > now() + interval '366 days' then raise exception 'list_schedule_too_far'; end if;
  select * into p from products where id = p_product for update;
  if not found then raise exception 'list_price_product_not_found'; end if;
  if exists (select 1 from price_list_schedules where product_id = p_product and status = 'pending' and effective_at = p_effective_at) then raise exception 'list_schedule_duplicate'; end if;
  insert into price_list_schedules(product_id, price, effective_at, reason, created_by) values (p_product, round(p_price, 2), p_effective_at, left(btrim(p_reason), 500), p_actor) returning * into s;
  insert into pos_price_events(kind, product_ids, before, after, actor_id)
  values ('list_schedule', array[p_product], jsonb_build_object('price', p.price), jsonb_build_object('price', s.price, 'sku', p.sku, 'effective_at', s.effective_at, 'reason', s.reason, 'schedule_id', s.id), p_actor);
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, before_data, after_data)
  values ('list_price_schedule', p_actor, 'products', p.id, p.sku, jsonb_build_object('price', p.price), jsonb_build_object('price', s.price, 'effective_at', s.effective_at, 'reason', s.reason, 'schedule_id', s.id));
  return jsonb_build_object('id', p.id, 'schedule_id', s.id, 'price', s.price, 'effective_at', s.effective_at, 'scheduled', true);
end $$;

create or replace function pos_cancel_list_schedule(p_actor uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare s price_list_schedules; p products;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from price_list_schedules where id = p_id for update;
  if not found then raise exception 'list_schedule_not_found'; end if;
  if s.status <> 'pending' then raise exception 'list_schedule_not_pending'; end if;
  if s.effective_at <= now() then raise exception 'list_schedule_already_due'; end if;
  update price_list_schedules set status = 'cancelled', cancelled_by = p_actor, cancelled_at = now() where id = p_id;
  select * into p from products where id = s.product_id;
  insert into pos_price_events(kind, product_ids, before, after, actor_id)
  values ('list_schedule_cancel', array[s.product_id], jsonb_build_object('price', s.price, 'effective_at', s.effective_at), jsonb_build_object('sku', p.sku, 'schedule_id', s.id), p_actor);
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, before_data, after_data)
  values ('list_price_schedule_cancel', p_actor, 'products', s.product_id, p.sku, jsonb_build_object('price', s.price, 'effective_at', s.effective_at), jsonb_build_object('status', 'cancelled'));
  return jsonb_build_object('id', s.id, 'status', 'cancelled');
end $$;

-- เขียนราคาที่ถึงเวลาลง products.price (หลายอินสแตนซ์ปลอดภัย: skip locked) — ถ้ามีหลายรายการถึงเวลาพร้อมกัน ใช้อันล่าสุด
create or replace function pos_apply_due_list_schedules() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare s price_list_schedules; n int := 0;
begin
  for s in select * from price_list_schedules where status = 'pending' and effective_at <= now() order by product_id, effective_at for update skip locked loop
    perform set_config('pos.actor', coalesce(s.created_by::text, ''), true);
    perform set_config('pos.price_reason', s.reason, true);
    perform set_config('pos.price_schedule', s.id::text, true);
    update products set price = s.price, updated_at = now() where id = s.product_id;
    update price_list_schedules set status = 'applied', applied_at = now() where id = s.id;
    insert into audit_logs(action, actor_id, ref_table, ref_id, before_data, after_data)
    values ('list_price_schedule_apply', s.created_by, 'products', s.product_id, null, jsonb_build_object('price', s.price, 'effective_at', s.effective_at, 'schedule_id', s.id));
    n := n + 1;
  end loop;
  perform set_config('pos.price_reason', '', true); perform set_config('pos.price_schedule', '', true);
  return n;
end $$;

-- ราคาขาย: ถ้ามีราคาปกติล่วงหน้าที่ถึงเวลาแล้ว (job ยังไม่เขียน) ใช้ราคานั้นเป็นราคาปกติทันที — หน้าร้าน/เซิร์ฟเวอร์ได้ค่าเดียวกัน
create or replace function pos_effective_prices(p_branch uuid, p_ids uuid[] default null, p_at timestamptz default now())
returns table(product_id uuid, list_price numeric, price numeric, rule_id uuid, rule_name text, price_type text, ends_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, lp.v, coalesce(r.v, lp.v), r.id, r.name, r.price_type, r.ends_at
  from products p
  cross join lateral (select coalesce((select s.price from price_list_schedules s where s.product_id = p.id and s.status = 'pending' and s.effective_at <= p_at order by s.effective_at desc limit 1), p.price) v) lp
  left join lateral (
    select x.id, x.name, x.price_type, x.ends_at, pos_price_rule_value(x.mode, x.value, lp.v, x.rounding) as v
    from pos_price_rules x
    where x.status = 'active' and x.starts_at <= p_at and x.ends_at > p_at
      and (cardinality(x.branch_ids) = 0 or p_branch = any(x.branch_ids))
      and ((x.scope = 'sku' and p.id = any(x.product_ids))
        or (x.scope = 'category' and x.category_id = p.category_id and (x.brand_id is null or x.brand_id = p.brand_id))
        or (x.scope = 'brand' and x.brand_id = p.brand_id))
      and lp.v > 0
      and pos_price_rule_value(x.mode, x.value, lp.v, x.rounding) is not null
    order by case x.scope when 'sku' then 0 when 'category' then 1 else 2 end, x.starts_at desc, x.created_at desc
    limit 1
  ) r on true
  where p_ids is null or p.id = any(p_ids)
$$;

-- สินค้าคลังกลาง → สินค้าใน POS (ยังไม่เปิดขาย) เพื่อให้ตั้งราคาได้ทันที · ถ้ามี SKU เดียวกันใน POS อยู่แล้ว = ผูกเข้าด้วยกัน
create or replace function pos_prepare_dv_product(p_actor uuid, p_sku_id text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare d dv_skus; dp dv_products; p products; v_sku text; v_name text; created boolean := false;
begin
  perform pos_assert_actor_active(p_actor);
  select * into d from dv_skus where sku_id = p_sku_id;
  if not found then raise exception 'dv_sku_not_found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('dv-prepare:' || p_sku_id, 0));
  select * into p from products where dv_sku_id = p_sku_id order by is_active desc limit 1;
  if found then return jsonb_build_object('id', p.id, 'created', false); end if;
  v_sku := coalesce(nullif(btrim(d.jst_sku_id), ''), d.sku_code);
  perform pg_advisory_xact_lock(hashtextextended('catalog:' || upper(btrim(v_sku)), 0));
  select * into p from products where upper(btrim(sku)) = upper(btrim(v_sku)) for update;
  if found then
    if p.dv_sku_id is not null and p.dv_sku_id <> p_sku_id then raise exception 'dv_sku_conflict'; end if;
    update products set dv_sku_id = p_sku_id, brand_id = coalesce(brand_id, d.brand_id), updated_at = now() where id = p.id returning * into p;
  else
    select * into dp from dv_products where product_id = d.product_id;
    v_name := dv_name(dp.name_th, dp.name, d.sku_code);
    insert into products(sku, name_th, name_en, brand_id, unit, price, cost, track_serial, is_active, unit_condition, unit_grade, unit_condition_source, dv_sku_id, review_note)
    values (v_sku, v_name, nullif(dp.name_en, ''), d.brand_id, coalesce(nullif(d.unit, ''), 'ชิ้น'), 0, 0, coalesce(d.serial_tracking, false), false,
            coalesce(d.cond, 'normal'), d.cond_grade, 'dataverse', p_sku_id, 'สร้างจากคลังกลางตอนตั้งราคา — ตรวจ SN/หมวด/ต้นทุนก่อนเปิดขาย')
    returning * into p;
    created := true;
  end if;
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, before_data, after_data)
  values ('product_prepare_from_dv', p_actor, 'products', p.id, p.sku, null, jsonb_build_object('dv_sku_id', p_sku_id, 'created', created, 'is_active', p.is_active));
  return jsonb_build_object('id', p.id, 'created', created, 'sku', p.sku);
end $$;

revoke all on function pos_schedule_list_price(uuid, uuid, numeric, timestamptz, text), pos_cancel_list_schedule(uuid, uuid), pos_apply_due_list_schedules(), pos_prepare_dv_product(uuid, text) from public, anon, authenticated;
grant execute on function pos_schedule_list_price(uuid, uuid, numeric, timestamptz, text), pos_cancel_list_schedule(uuid, uuid), pos_apply_due_list_schedules(), pos_prepare_dv_product(uuid, text) to service_role;
