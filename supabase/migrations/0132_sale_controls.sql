-- =====================================================================
-- 0132 ควบคุมการขาย 4 เรื่อง
--   1) ของแถมแบบ "เลือก 1 จากกลุ่ม" + ลำดับสำรอง + ยอมขายต่อเมื่อของแถมหมดทุกตัว (gift_allow_skip)
--   2) ระงับขายรายสินค้า — ทุกสาขาหรือบางสาขา · มีเหตุผล/วันสิ้นสุด (pos_product_sale_blocks) · บังคับที่เซิร์ฟเวอร์ตอนจองสต๊อก
--   3) กันสต๊อกเอง (pos_stock_holds → stock_levels.qty_held) — ยอดที่กันหักออกจากยอดขายได้ · หมดอายุเองได้
--   4) ช่วงเวลาในวัน/วันในสัปดาห์ สำหรับแคมเปญ (ส่วนลด/ของแถม/คูปอง) และราคาช่วงเวลา (เหมือนกฎแต้ม 0061/0064: 0=อาทิตย์ · ข้ามคืนได้)
-- =====================================================================

-- ── ตัวช่วยกลาง ───────────────────────────────────────────────────────
create or replace function pos_in_time_window(p_days int[], p_from time, p_to time, p_at timestamptz default now())
returns boolean language sql stable set search_path = public, pg_temp as $$
  select (coalesce(cardinality(p_days), 0) = 0 or extract(dow from (p_at at time zone 'Asia/Bangkok'))::int = any(p_days))
     and (case when p_from is not null and p_to is not null and p_from > p_to
               then (p_at at time zone 'Asia/Bangkok')::time >= p_from or (p_at at time zone 'Asia/Bangkok')::time < p_to
               else (p_from is null or (p_at at time zone 'Asia/Bangkok')::time >= p_from)
                and (p_to is null or (p_at at time zone 'Asia/Bangkok')::time < p_to) end)
$$;

-- ── 4) ช่วงเวลา: คอลัมน์ ────────────────────────────────────────────────
alter table campaigns add column if not exists days_of_week int[] not null default '{}',
  add column if not exists time_from time, add column if not exists time_to time,
  add column if not exists gift_allow_skip boolean not null default false;
alter table campaigns drop constraint if exists campaigns_days_check;
alter table campaigns add constraint campaigns_days_check check (days_of_week <@ array[0,1,2,3,4,5,6]);
alter table pos_price_rules add column if not exists days_of_week int[] not null default '{}',
  add column if not exists time_from time, add column if not exists time_to time;
alter table pos_price_rules drop constraint if exists pos_price_rules_days_check;
alter table pos_price_rules add constraint pos_price_rules_days_check check (days_of_week <@ array[0,1,2,3,4,5,6]);

-- ── 1) กลุ่มของแถม ─────────────────────────────────────────────────────
alter table campaign_products add column if not exists gift_group text,
  add column if not exists gift_priority int not null default 0;

-- ── 2) ระงับขาย ─────────────────────────────────────────────────────────
create table if not exists pos_product_sale_blocks (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  branch_id uuid references branches(id) on delete cascade,      -- null = ทุกสาขา
  reason text not null check (length(btrim(reason)) between 3 and 500),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,                                              -- null = จนกว่าจะยกเลิก
  active boolean not null default true,
  created_by uuid references employees(id), created_at timestamptz not null default now(),
  released_by uuid references employees(id), released_at timestamptz, release_note text,
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists pos_sale_blocks_lookup on pos_product_sale_blocks(product_id, branch_id) where active;
alter table pos_product_sale_blocks enable row level security;

create or replace function pos_sale_block_reason(p_product uuid, p_branch uuid, p_at timestamptz default now())
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select b.reason from pos_product_sale_blocks b
  where b.active and b.product_id = p_product and (b.branch_id is null or b.branch_id = p_branch)
    and b.starts_at <= p_at and (b.ends_at is null or b.ends_at > p_at)
  order by b.branch_id nulls first, b.created_at limit 1
$$;

-- ── 3) กันสต๊อก ─────────────────────────────────────────────────────────
alter table stock_levels add column if not exists qty_held numeric not null default 0;
create table if not exists pos_stock_holds (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  qty numeric not null check (qty > 0 and qty <= 100000),
  reason text not null check (length(btrim(reason)) between 3 and 500),
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active','released','expired')),
  created_by uuid references employees(id), created_at timestamptz not null default now(),
  released_by uuid references employees(id), released_at timestamptz, release_note text
);
create index if not exists pos_stock_holds_active on pos_stock_holds(branch_id, product_id) where status = 'active';
alter table pos_stock_holds enable row level security;

create or replace function pos_recalc_held(p_branch uuid, p_product uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v numeric;
begin
  select coalesce(sum(qty), 0) into v from pos_stock_holds where branch_id = p_branch and product_id = p_product and status = 'active';
  insert into stock_levels(branch_id, product_id, qty_on_hand, qty_held) values (p_branch, p_product, 0, v)
  on conflict (branch_id, product_id) do update set qty_held = excluded.qty_held, updated_at = now();
end $$;

create or replace function pos_stock_holds_sync() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op in ('UPDATE','DELETE') then perform pos_recalc_held(old.branch_id, old.product_id); end if;
  if tg_op in ('INSERT','UPDATE') then perform pos_recalc_held(new.branch_id, new.product_id); end if;
  return null;
end $$;
drop trigger if exists pos_stock_holds_sync on pos_stock_holds;
create trigger pos_stock_holds_sync after insert or update or delete on pos_stock_holds for each row execute function pos_stock_holds_sync();

/** ปิดยอดกันที่หมดอายุ (เรียกตอนจองสต๊อก + วงรอบเซิร์ฟเวอร์) */
create or replace function pos_expire_stock_holds(p_branch uuid default null) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  update pos_stock_holds set status = 'expired', released_at = now(), release_note = 'หมดอายุอัตโนมัติ'
  where status = 'active' and expires_at is not null and expires_at <= now() and (p_branch is null or branch_id = p_branch);
  get diagnostics n = row_count; return n;
end $$;

/** จำนวนที่ "ขายได้จริง" ณ สาขา — ระงับขาย/ปิดขาย = 0 · สินค้าไม่นับสต๊อก = ไม่จำกัด */
create or replace function pos_sellable_qty(p_branch uuid, p_product uuid) returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when pos_sale_block_reason(p_product, p_branch) is not null then 0
    when not coalesce((select is_active from products where id = p_product), false) then 0
    when not coalesce((select is_stocked from products where id = p_product), true) then 1000000000
    else coalesce((select greatest(qty_on_hand + qty_otwo - qty_reserved - qty_reserved_order - qty_quarantine - qty_held, 0)
                   from stock_levels where branch_id = p_branch and product_id = p_product), 0) end
$$;

create or replace function pos_stock_hold_create(p_actor uuid, p_branch uuid, p_product uuid, p_qty numeric, p_reason text, p_expires timestamptz)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare st stock_levels; avail numeric; h pos_stock_holds;
begin
  perform pos_assert_actor_active(p_actor);
  if p_qty is null or p_qty <= 0 or p_qty <> round(p_qty, 3) then raise exception 'hold_invalid_qty'; end if;
  if p_expires is not null and p_expires <= now() then raise exception 'hold_invalid_expiry'; end if;
  perform pg_advisory_xact_lock(hashtextextended('checkout:'||p_branch::text, 0));   -- ล็อกเดียวกับการจองตอนขาย
  perform pos_expire_stock_holds(p_branch);
  select * into st from stock_levels where branch_id = p_branch and product_id = p_product for update;
  avail := coalesce(st.qty_on_hand + st.qty_otwo - st.qty_reserved - st.qty_reserved_order - st.qty_quarantine - st.qty_held, 0)
    - coalesce((select sum((i->>'qty')::numeric) from pos_checkout_holds ch, lateral jsonb_array_elements(ch.quote->'items') i
        where ch.branch_id = p_branch and ch.status = 'active' and (ch.expires_at > now() or jsonb_array_length(ch.recorded_payments) > 0)
          and (i->>'product_id')::uuid = p_product), 0);
  if p_qty > avail then raise exception 'hold_exceeds_available: %', greatest(avail, 0); end if;
  insert into pos_stock_holds(branch_id, product_id, qty, reason, expires_at, created_by)
  values (p_branch, p_product, p_qty, btrim(p_reason), p_expires, p_actor) returning * into h;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, after_data)
  values ('stock_hold_create', p_actor, p_branch, 'pos_stock_holds', h.id, to_jsonb(h));
  return to_jsonb(h);
end $$;

create or replace function pos_stock_hold_release(p_actor uuid, p_id uuid, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h pos_stock_holds;
begin
  perform pos_assert_actor_active(p_actor);
  update pos_stock_holds set status = 'released', released_by = p_actor, released_at = now(), release_note = nullif(btrim(coalesce(p_note,'')),'')
  where id = p_id and status = 'active' returning * into h;
  if not found then raise exception 'hold_not_active'; end if;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, after_data)
  values ('stock_hold_release', p_actor, h.branch_id, 'pos_stock_holds', h.id, to_jsonb(h));
  return to_jsonb(h);
end $$;

-- ── ฟังก์ชันที่แก้ (เขียนทั้งตัว — ติดตั้งใหม่ได้ผลเท่ากับฐานจริง) ──────────────
-- pos_reserve_checkout_inventory (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_reserve_checkout_inventory(p_id uuid, p_actor uuid, p_branch uuid, p_quote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h pos_checkout_holds; line record; st stock_levels; sn text; sr serials; held numeric;
begin
 perform pos_assert_actor_active(p_actor);
 perform pg_advisory_xact_lock(hashtextextended('checkout:'||p_branch::text,0));
 perform pos_expire_stock_holds(p_branch);
 select * into h from pos_checkout_holds where id=p_id for update;
 if found then
   if h.actor_id<>p_actor or h.branch_id<>p_branch or h.quote<>p_quote then raise exception 'checkout_conflict'; end if;
   if h.status<>'active' then raise exception 'checkout_not_active'; end if;
 end if;
 if jsonb_typeof(p_quote->'items')<>'array' or jsonb_array_length(p_quote->'items')=0 then raise exception 'empty_checkout'; end if;
 for line in select (x->>'product_id')::uuid product_id,sum((x->>'qty')::numeric) qty
   from jsonb_array_elements(p_quote->'items') x group by 1 order by 1
 loop
   if line.qty<=0 then raise exception 'invalid_quantity'; end if;
   if pos_sale_block_reason(line.product_id,p_branch) is not null then raise exception 'product_sale_blocked: %',(select sku from products where id=line.product_id); end if;
   if (select is_stocked from products where id=line.product_id) then
     select * into st from stock_levels where branch_id=p_branch and product_id=line.product_id for update;
     if not found then raise exception 'stock_not_initialized'; end if;
     select coalesce(sum((i->>'qty')::numeric),0) into held from pos_checkout_holds ch,
       lateral jsonb_array_elements(ch.quote->'items') i
       where ch.branch_id=p_branch and ch.id<>p_id and ch.status='active' and (ch.expires_at>now() or jsonb_array_length(ch.recorded_payments)>0)
       and (i->>'product_id')::uuid=line.product_id;
     if st.qty_on_hand+st.qty_otwo-st.qty_reserved-st.qty_reserved_order-st.qty_quarantine-st.qty_held-held<line.qty then raise exception 'insufficient_available_stock'; end if;
   end if;
 end loop;
 for sn in select upper(trim(s.value)) from jsonb_array_elements(p_quote->'items') i,
   lateral jsonb_array_elements_text(coalesce(i->'serials','[]'::jsonb)) s order by 1
 loop
   -- Stock reservation and SN ownership are both checked under the branch lock.
   select * into sr from serials where upper(trim(serial_no))=sn for update;
   if not found or sr.branch_id is distinct from p_branch or sr.status<>'in_stock' then raise exception 'serial_not_available: %',sn; end if;
   if (select count(*) from serials where upper(trim(serial_no))=sn)<>1 then raise exception 'ambiguous_serial: %',sn; end if;
   if not exists(select 1 from jsonb_array_elements(p_quote->'items') i where (i->>'product_id')::uuid=sr.product_id and (i->'serials') ? sn) then raise exception 'serial_product_mismatch'; end if;
   if exists(select 1 from pos_checkout_holds ch, lateral jsonb_array_elements(ch.quote->'items') i
      where ch.id<>p_id and ch.status='active' and (ch.expires_at>now() or jsonb_array_length(ch.recorded_payments)>0) and (i->'serials') ? sn) then raise exception 'serial_reserved'; end if;
 end loop;
 insert into pos_checkout_holds(id,branch_id,actor_id,quote) values(p_id,p_branch,p_actor,p_quote)
 on conflict(id) do update set expires_at=now()+interval '15 minutes';
 return jsonb_build_object('id',p_id,'expires_at',(select expires_at from pos_checkout_holds where id=p_id));
end $function$;

-- pos_create_deferred_sale (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_create_deferred_sale(p_id uuid, p_actor uuid, p_branch uuid, p_draft jsonb, p_occurred timestamp with time zone, p_delivered boolean, p_reason text, p_issues jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare d pos_deferred_sales;ln record;item jsonb;reserved jsonb:='[]';v_issues jsonb:=p_issues;st stock_levels;sn text;
begin
 perform pos_assert_actor_active(p_actor);perform pg_advisory_xact_lock(hashtextextended('checkout:'||p_branch::text,0));
 select * into d from pos_deferred_sales where id=p_id for update;
 if found then if d.created_by<>p_actor or d.branch_id<>p_branch or d.draft<>p_draft or d.occurred_at<>p_occurred or d.reason<>p_reason or d.delivered<>p_delivered then raise exception 'deferred_conflict';end if;return to_jsonb(d);end if;
 if length(trim(p_reason))<3 or p_occurred is null or not isfinite(p_occurred)or p_occurred>now()+interval '5 minutes'or p_occurred<'2000-01-01'::timestamptz or p_delivered is null then raise exception 'invalid_deferred_reason_date';end if;
 if jsonb_typeof(p_draft->'items')<>'array'or jsonb_array_length(p_draft->'items')not between 1 and 200 or(p_draft->>'grand_total')::numeric<=0 then raise exception 'invalid_deferred_draft';end if;
 insert into pos_deferred_sales(id,branch_id,created_by,draft,agreed_total,occurred_at,delivered,reason,issues)values(p_id,p_branch,p_actor,p_draft,(p_draft->>'grand_total')::numeric,p_occurred,p_delivered,p_reason,v_issues);
 for ln in select (i->>'product_id')::uuid product_id,sum((i->>'qty')::numeric)qty from jsonb_array_elements(p_draft->'items')i group by 1 order by 1 loop
  if ln.qty<=0 then raise exception 'invalid_quantity';end if;
  if(select is_stocked from products where id=ln.product_id)then
   select * into st from stock_levels where branch_id=p_branch and product_id=ln.product_id for update;
   if not found then
    -- Unknown opening balance stays flagged; only a zero balance and a reservation are created.
    insert into stock_levels(branch_id,product_id,qty_on_hand,opening_pending)values(p_branch,ln.product_id,0,true)returning * into st;
    v_issues:=v_issues||jsonb_build_array(jsonb_build_object('product_id',ln.product_id,'code','stock_uninitialized'));
   elsif st.opening_pending then v_issues:=v_issues||jsonb_build_array(jsonb_build_object('product_id',ln.product_id,'code','stock_uninitialized'));end if;
   if st.qty_on_hand+st.qty_otwo-st.qty_reserved-st.qty_reserved_order-st.qty_quarantine-st.qty_held<ln.qty or pos_sale_block_reason(ln.product_id,p_branch) is not null then v_issues:=v_issues||jsonb_build_array(jsonb_build_object('product_id',ln.product_id,'code','stock_short'));end if;
   update stock_levels set updated_at=now(),qty_reserved_order=qty_reserved_order+ln.qty where branch_id=p_branch and product_id=ln.product_id;
   reserved:=reserved||jsonb_build_array(jsonb_build_object('product_id',ln.product_id,'qty',ln.qty));
  end if;
 end loop;
 for item in select value from jsonb_array_elements(p_draft->'items')loop
  for sn in select upper(trim(value))from jsonb_array_elements_text(coalesce(item->'serials','[]'))loop
   if exists(select 1 from serials where upper(trim(serial_no))=sn and(branch_id is distinct from p_branch or product_id is distinct from (item->>'product_id')::uuid or status<>'in_stock'))then raise exception 'serial_not_available';end if;
   if exists(select 1 from pos_checkout_holds h,lateral jsonb_array_elements(h.quote->'items')i where h.status='active'and(h.expires_at>now()or jsonb_array_length(h.recorded_payments)>0)and i->'serials'?sn)then raise exception 'serial_reserved';end if;
   insert into pos_deferred_serial_claims(serial_key,sale_id,product_id)values(sn,p_id,(item->>'product_id')::uuid);
  end loop;
 end loop;
 update pos_deferred_sales set reserved_items=reserved,issues=v_issues where id=p_id returning * into d;
 insert into pos_deferred_audit(sale_id,actor_id,action,detail)values(p_id,p_actor,'created',jsonb_build_object('occurred_at',p_occurred,'total',d.agreed_total,'issues',v_issues));return to_jsonb(d);
end$function$;

-- pos_effective_prices (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_effective_prices(p_branch uuid, p_ids uuid[] DEFAULT NULL::uuid[], p_at timestamp with time zone DEFAULT now())
 RETURNS TABLE(product_id uuid, list_price numeric, price numeric, rule_id uuid, rule_name text, price_type text, ends_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, lp.v, coalesce(r.v, lp.v), r.id, r.name, r.price_type, r.ends_at
  from products p
  cross join lateral (select coalesce((select s.price from price_list_schedules s where s.product_id = p.id and s.status = 'pending' and s.effective_at <= p_at order by s.effective_at desc limit 1), p.price) v) lp
  left join lateral (
    select x.id, x.name, x.price_type, x.ends_at, pos_price_rule_value(x.mode, x.value, lp.v, x.rounding) as v
    from pos_price_rules x
    where x.status = 'active' and x.starts_at <= p_at and x.ends_at > p_at and pos_in_time_window(x.days_of_week, x.time_from, x.time_to, p_at)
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
$function$;

-- pos_save_price_rule (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_save_price_rule(p_actor uuid, p_rule jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r pos_price_rules; v_id uuid := nullif(p_rule->>'id','')::uuid; v_scope text := p_rule->>'scope'; v_ids uuid[]; v_before jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  perform set_config('pos.actor', p_actor::text, true);
  v_ids := coalesce(array(select (x)::uuid from jsonb_array_elements_text(coalesce(p_rule->'product_ids','[]')) x), '{}');
  if v_scope = 'sku' and (cardinality(v_ids) = 0 or cardinality(v_ids) > 2000) then raise exception 'price_rule_products_required'; end if;
  if v_scope = 'sku' and exists (select 1 from unnest(v_ids) i where not exists (select 1 from products where id = i)) then raise exception 'price_rule_product_not_found'; end if;
  if v_id is not null then
    select * into r from pos_price_rules where id = v_id for update;
    if not found then raise exception 'price_rule_not_found'; end if;
    if r.version <> coalesce((p_rule->>'version')::int, -1) then raise exception 'price_rule_version_conflict'; end if;
    v_before := to_jsonb(r);
    update pos_price_rules set
      name = btrim(p_rule->>'name'), price_type = coalesce(p_rule->>'price_type','monthly'), scope = v_scope,
      brand_id = nullif(p_rule->>'brand_id','')::uuid, category_id = nullif(p_rule->>'category_id','')::uuid, product_ids = case when v_scope = 'sku' then v_ids else '{}' end,
      mode = p_rule->>'mode', value = (p_rule->>'value')::numeric, rounding = coalesce(p_rule->>'rounding','baht'),
      branch_ids = coalesce(array(select (x)::uuid from jsonb_array_elements_text(coalesce(p_rule->'branch_ids','[]')) x), '{}'),
      starts_at = (p_rule->>'starts_at')::timestamptz, ends_at = (p_rule->>'ends_at')::timestamptz,
      status = coalesce(p_rule->>'status', r.status), note = nullif(btrim(coalesce(p_rule->>'note','')),''),
      updated_by = p_actor, updated_at = now(), version = version + 1
    where id = v_id returning * into r;
  else
    insert into pos_price_rules(name, price_type, scope, brand_id, category_id, product_ids, mode, value, rounding, branch_ids, starts_at, ends_at, note, created_by, updated_by)
    values (btrim(p_rule->>'name'), coalesce(p_rule->>'price_type','monthly'), v_scope, nullif(p_rule->>'brand_id','')::uuid, nullif(p_rule->>'category_id','')::uuid,
      case when v_scope = 'sku' then v_ids else '{}' end, p_rule->>'mode', (p_rule->>'value')::numeric, coalesce(p_rule->>'rounding','baht'),
      coalesce(array(select (x)::uuid from jsonb_array_elements_text(coalesce(p_rule->'branch_ids','[]')) x), '{}'),
      (p_rule->>'starts_at')::timestamptz, (p_rule->>'ends_at')::timestamptz, nullif(btrim(coalesce(p_rule->>'note','')),''), p_actor, p_actor)
    returning * into r;
  end if;
  if exists (select 1 from jsonb_array_elements_text(coalesce(p_rule->'days_of_week','[]')) d where d !~ '^[0-6]$') then raise exception 'price_rule_invalid_days'; end if;
  update pos_price_rules set
    days_of_week = coalesce(array(select distinct (d)::int from jsonb_array_elements_text(coalesce(p_rule->'days_of_week','[]')) d order by 1), '{}'),
    time_from = nullif(p_rule->>'time_from','')::time, time_to = nullif(p_rule->>'time_to','')::time
  where id = r.id returning * into r;
  insert into audit_logs(action, actor_id, ref_table, ref_id, ref_no, before_data, after_data)
  values (case when v_id is null then 'price_rule_create' else 'price_rule_update' end, p_actor, 'pos_price_rules', r.id, r.name, v_before, to_jsonb(r));
  return to_jsonb(r);
end $function$;

-- pos_apply_line_campaigns (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_apply_line_campaigns(p_id uuid, p_branch uuid, p_quote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  it jsonb; items jsonb := '[]'; lc jsonb := '[]'; ids jsonb := '[]'; c campaigns; v_code text;
  d numeric; base numeric; qty numeric; gross numeric; total_d numeric := 0; total numeric;
  customer uuid := nullif(p_quote->>'customer_id','')::uuid; today date := (now() at time zone 'Asia/Bangkok')::date; idx int := -1;
begin
  if not exists (select 1 from jsonb_array_elements(coalesce(p_quote->'items','[]')) i where nullif(trim(i->>'line_campaign_code'),'') is not null) then
    return p_quote;
  end if;
  perform 1 from campaigns where upper(campaigns.code) in (
    select upper(trim(i->>'line_campaign_code')) from jsonb_array_elements(p_quote->'items') i where nullif(trim(i->>'line_campaign_code'),'') is not null
  ) order by id for update;
  for it in select value from jsonb_array_elements(p_quote->'items') loop
    idx := idx + 1;
    v_code := nullif(upper(trim(it->>'line_campaign_code')),'');
    if v_code is null then items := items || jsonb_build_array(it); continue; end if;
    select * into c from campaigns where upper(campaigns.code) = v_code order by id limit 1;
    if not found then raise exception 'line_campaign_not_found'; end if;
    if not c.active or c.archived_at is not null or c.promo_type <> 'discount'
       or (c.starts_at is not null and today < c.starts_at) or (c.ends_at is not null and today > c.ends_at) or not pos_in_time_window(c.days_of_week, c.time_from, c.time_to)
       or (cardinality(c.branch_ids) > 0 and not p_branch = any(c.branch_ids))
       or (cardinality(c.channels) > 0 and not (p_quote->>'channel') = any(c.channels)) then
      raise exception 'line_campaign_not_applicable';
    end if;
    if c.eligible_scope = 'all'
       or not exists (select 1 from campaign_products cp where cp.campaign_id = c.id and cp.role = 'eligible' and cp.product_id = (it->>'product_id')::uuid)
       or (cardinality(c.brand_ids) > 0 and not exists (select 1 from products p where p.id = (it->>'product_id')::uuid and p.brand_id = any(c.brand_ids))) then
      raise exception 'line_campaign_product_mismatch';
    end if;
    qty := (it->>'qty')::numeric; gross := (it->>'unit_price')::numeric * qty;
    if gross < c.min_spend or qty < coalesce(c.eligible_min_qty, 1) then raise exception 'line_campaign_minimum_not_met'; end if;
    if c.target_segment <> 'all' and (customer is null or customer_segment(customer) <> c.target_segment) then raise exception 'coupon_customer_segment'; end if;
    if not (ids ? c.id::text) then
      perform pos_check_campaign_quota(c.id, p_id, customer);
      ids := ids || jsonb_build_array(c.id::text);
    end if;
    base := (it->>'line_total')::numeric;
    d := case when c.discount_type = 'percent' then round(base * c.discount_value / 100, 2) else least(c.discount_value * qty, base) end;
    if c.max_discount is not null then d := least(d, c.max_discount); end if;
    d := round(greatest(0, least(d, base)), 2);
    it := it || jsonb_build_object(
      'manual_discount', (it->>'discount_amount')::numeric,
      'discount_amount', round((it->>'discount_amount')::numeric + d, 2),
      'line_total', round(base - d, 2),
      'vat_amount', round((base - d) - (base - d) / 1.07, 2),
      'gross_profit', round((base - d) / 1.07 - (it->>'cost_total')::numeric, 2),
      'campaign_id', c.id, 'campaign_code', c.code, 'campaign_discount', d);
    items := items || jsonb_build_array(it);
    lc := lc || jsonb_build_array(jsonb_build_object('campaign_id', c.id, 'code', c.code, 'name', c.name, 'sku', it->>'sku', 'product_id', it->>'product_id', 'line', idx, 'discount', d));
    total_d := total_d + d;
  end loop;
  total := round((p_quote->>'grand_total')::numeric - total_d, 2);
  if total <= 0 then raise exception 'promotion_requires_positive_payable'; end if;
  return p_quote || jsonb_build_object('items', items, 'discount_total', round((p_quote->>'discount_total')::numeric + total_d, 2),
    'grand_total', total, 'vat_amount', round(total - total / 1.07, 2), 'line_campaigns', lc, 'line_campaign_ids', ids);
end $function$;

-- pos_validate_coupon (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_validate_coupon(p_code text, p_customer_id uuid, p_subtotal numeric)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c campaigns%rowtype; v_used int; v_used_c int; v_disc numeric; v_seg text;
begin
  select * into c from campaigns where upper(code) = upper(btrim(p_code)) and active limit 1;
  if not found then return json_build_object('valid', false, 'reason', 'ไม่พบคูปองนี้'); end if;
  if c.starts_at is not null and current_date < c.starts_at then return json_build_object('valid', false, 'reason', 'คูปองยังไม่เริ่ม'); end if;
  if c.ends_at is not null and current_date > c.ends_at then return json_build_object('valid', false, 'reason', 'คูปองหมดอายุแล้ว'); end if;
  if not pos_in_time_window(c.days_of_week, c.time_from, c.time_to) then return json_build_object('valid', false, 'reason', 'คูปองใช้ได้เฉพาะวัน/เวลาที่กำหนด'); end if;
  if coalesce(p_subtotal,0) < c.min_spend then return json_build_object('valid', false, 'reason', 'ยอดซื้อขั้นต่ำ ' || c.min_spend::int || ' บาท'); end if;
  if c.usage_limit is not null then
    select count(*) into v_used from coupon_redemptions where campaign_id = c.id;
    if v_used >= c.usage_limit then return json_build_object('valid', false, 'reason', 'คูปองถูกใช้ครบจำนวนแล้ว'); end if;
  end if;
  if p_customer_id is not null and c.per_customer_limit is not null then
    select count(*) into v_used_c from coupon_redemptions where campaign_id = c.id and customer_id = p_customer_id;
    if v_used_c >= c.per_customer_limit then return json_build_object('valid', false, 'reason', 'คุณใช้คูปองนี้ครบแล้ว'); end if;
  end if;
  if c.target_segment <> 'all' then
    if p_customer_id is null then return json_build_object('valid', false, 'reason', 'คูปองนี้สำหรับสมาชิกเฉพาะกลุ่ม'); end if;
    v_seg := customer_segment(p_customer_id);
    if v_seg <> c.target_segment then return json_build_object('valid', false, 'reason', 'คูปองนี้ไม่ตรงกับกลุ่มลูกค้า'); end if;
  end if;
  if c.discount_type = 'percent' then
    v_disc := round(coalesce(p_subtotal,0) * c.discount_value / 100.0, 2);
    if c.max_discount is not null then v_disc := least(v_disc, c.max_discount); end if;
  else v_disc := c.discount_value; end if;
  v_disc := least(v_disc, coalesce(p_subtotal,0));
  return json_build_object('valid', true, 'discount', v_disc, 'campaign_id', c.id, 'name', c.name);
end; $function$;

-- pos_active_gift_campaigns (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_active_gift_campaigns(p_branch_id uuid, p_channel text)
 RETURNS SETOF json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  select to_json(x) from (
    select
      c.id, c.name, c.brand_ids, c.eligible_scope, c.eligible_min_qty,
      c.eligible_across_sku, c.min_spend, c.gift_mode, c.gift_per_qty, c.gift_cap,
      coalesce((select json_agg(cp.sku) from campaign_products cp
                where cp.campaign_id = c.id and cp.role = 'eligible'), '[]'::json) as eligible_skus,
      coalesce((select json_agg(json_build_object('sku', cp.sku, 'gift_qty', cp.gift_qty)) from campaign_products cp
                where cp.campaign_id = c.id and cp.role = 'gift'), '[]'::json) as gift_skus
    from campaigns c
    where c.active and c.is_automatic and c.promo_type = 'gift'
      and (c.starts_at is null or current_date >= c.starts_at)
      and (c.ends_at is null or current_date <= c.ends_at) and pos_in_time_window(c.days_of_week, c.time_from, c.time_to)
      and (array_length(c.branch_ids, 1) is null or p_branch_id = any(c.branch_ids))
      and (array_length(c.channels, 1) is null or p_channel = any(c.channels))
    order by c.created_at
  ) x;
$function$;

-- pos_promoted_quote (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_promoted_quote(p_id uuid, p_branch uuid, p_quote jsonb, p_coupon text, p_points integer, p_gifts jsonb, p_preview boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c campaigns;customer uuid;today date:=(now()at time zone 'Asia/Bangkok')::date;
 eligible numeric;eligible_net numeric;qty numeric;coupon_discount numeric:=0;total numeric;campaign_ids jsonb:='[]';gift_specs jsonb:='[]';gift_items jsonb:='[]';
 sets int;ref record;gift jsonb;pr products;expected int;serials jsonb;wallet int;global_points int;held numeric;brand uuid;discount numeric;request jsonb;idx bigint;used jsonb:='[]';opt jsonb;chosen jsonb:='[]';skipped jsonb:='[]';
begin
 if p_points is null or p_points<0 then raise exception 'invalid_points';end if;
 if jsonb_typeof(p_gifts)<>'array'then raise exception 'invalid_gift_lines';end if;
 customer:=nullif(p_quote->>'customer_id','')::uuid;
 if customer is not null and not exists(select 1 from customers where id=customer)then raise exception 'customer_not_synced';end if;
 -- Lock every applicable campaign in a deterministic order across branches.
 perform 1 from campaigns where (id in(select id from campaigns where upper(code)=upper(trim(coalesce(p_coupon,''))))or(active and is_automatic and promo_type='gift'))order by id for update;
 for c in select * from campaigns where (upper(code)=upper(trim(coalesce(p_coupon,'')))and nullif(trim(p_coupon),'')is not null)or(active and is_automatic and promo_type='gift')order by id loop
  if not c.active or c.archived_at is not null or(c.starts_at is not null and today<c.starts_at)or(c.ends_at is not null and today>c.ends_at)or not pos_in_time_window(c.days_of_week,c.time_from,c.time_to)or(cardinality(c.branch_ids)>0 and not p_branch=any(c.branch_ids))or(cardinality(c.channels)>0 and not(p_quote->>'channel')=any(c.channels))then
   if upper(c.code)=upper(trim(coalesce(p_coupon,'')))then raise exception 'coupon_not_applicable';end if;continue;
  end if;
  select coalesce(sum(gross),0),coalesce(sum(net),0),case when c.eligible_across_sku then coalesce(sum(n),0)else coalesce(max(n),0)end into eligible,eligible_net,qty from(
   select(i->>'product_id')::uuid id,sum((i->>'unit_price')::numeric*(i->>'qty')::numeric)gross,sum((i->>'line_total')::numeric)net,sum((i->>'qty')::numeric)n
   from jsonb_array_elements(p_quote->'items')i join products p on p.id=(i->>'product_id')::uuid
   where(cardinality(c.brand_ids)=0 or p.brand_id=any(c.brand_ids))and(c.eligible_scope='all'or exists(select 1 from campaign_products cp where cp.campaign_id=c.id and cp.role='eligible'and cp.product_id=p.id))group by 1)x;
  if eligible<c.min_spend or qty<coalesce(c.eligible_min_qty,1)or qty<=0 then
   if upper(c.code)=upper(trim(coalesce(p_coupon,'')))then raise exception 'coupon_minimum_not_met';end if;continue;
  end if;
  if c.target_segment<>'all'and(customer is null or customer_segment(customer)<>c.target_segment)then
   if upper(c.code)=upper(trim(coalesce(p_coupon,'')))then raise exception 'coupon_customer_segment';end if;continue;
  end if;
  begin
   perform pos_check_campaign_quota(c.id,p_id,customer);
  exception when raise_exception then
   if c.promo_type='gift'and c.is_automatic and sqlerrm in('campaign_usage_limit','campaign_customer_limit','campaign_customer_required')then continue;end if;
   raise;
  end;
  if c.promo_type='gift'and c.is_automatic then
   sets:=case when c.gift_mode='per_item'then floor(qty/greatest(c.gift_per_qty,1))::int else 1 end;if c.gift_cap is not null then sets:=least(sets,c.gift_cap);end if;
   if sets<=0 then continue;end if;
   -- ของแถม = "ช่อง": แถวที่ไม่มีกลุ่ม = ช่องละตัว (แถมแน่นอน) · แถวกลุ่มเดียวกัน = เลือก 1 ตัว (เรียงตามลำดับสำรอง)
   for ref in select coalesce(gift_group,'#'||product_id::text) g,jsonb_agg(jsonb_build_object('product_id',product_id,'qty',sets*gift_qty)order by gift_priority,sku)opts
     from campaign_products where campaign_id=c.id and role='gift' group by 1 order by 1 loop
    gift_specs:=gift_specs||jsonb_build_array(jsonb_build_object('campaign_id',c.id,'group',ref.g,'options',ref.opts,'allow_skip',coalesce(c.gift_allow_skip,false)));
   end loop;
   campaign_ids:=campaign_ids||jsonb_build_array(c.id::text);
  elsif c.promo_type='discount'and upper(c.code)=upper(trim(coalesce(p_coupon,'')))then
   -- Apply to the eligible share of the net bill after employee discounts.
   eligible:=round(eligible_net*(p_quote->>'grand_total')::numeric/nullif((select sum((i->>'line_total')::numeric)from jsonb_array_elements(p_quote->'items')i),0),2);
   coupon_discount:=case when c.discount_type='percent'then round(eligible*c.discount_value/100,2)else least(c.discount_value,eligible)end;
   if c.max_discount is not null then coupon_discount:=least(coupon_discount,c.max_discount);end if;
   if coupon_discount<0 or coupon_discount::text in('NaN','Infinity')then raise exception 'invalid_coupon_discount';end if;
   campaign_ids:=campaign_ids||jsonb_build_array(c.id::text);
  end if;
 end loop;
 if nullif(trim(p_coupon),'')is not null and not exists(select 1 from campaigns where upper(code)=upper(trim(p_coupon))and promo_type='discount'and campaign_ids?id::text)then raise exception 'coupon_not_found';end if;
 for gift in select value from jsonb_array_elements(gift_specs)loop
  -- บรรทัดของแถมจากเครื่อง 1 บรรทัดต่อช่อง ต้องเป็นตัวเลือกในช่องนั้น
  select x.value,x.ord into request,idx from jsonb_array_elements(p_gifts)with ordinality x(value,ord)
   where x.value->>'gift_campaign_id'=gift->>'campaign_id'and x.value->>'gift_source'='campaign'and not(used?x.ord::text)
     and exists(select 1 from jsonb_array_elements(gift->'options')o where o->>'product_id'=x.value->>'product_id')
   order by x.ord limit 1;
  if not found then
   -- ไม่มีของแถมในช่องนี้: ยอมได้เฉพาะแคมเปญที่อนุญาต และทุกตัวเลือกขายไม่ได้จริง (หมด/ระงับ/ปิด)
   if (gift->>'allow_skip')::boolean and not exists(select 1 from jsonb_array_elements(gift->'options')o where pos_sellable_qty(p_branch,(o->>'product_id')::uuid)>=(o->>'qty')::numeric)then
    skipped:=skipped||jsonb_build_array(gift);continue;
   end if;
   -- มีบรรทัดของแถมอ้างแคมเปญนี้แต่ไม่ใช่ตัวเลือกที่ถูกต้อง (เช่น ของแถมเพิ่มเอง) = ไม่ตรงสิทธิ์ · ไม่มีเลย = สิทธิ์เปลี่ยน ให้โหลดใหม่
   if exists(select 1 from jsonb_array_elements(p_gifts)x where x->>'gift_campaign_id'=gift->>'campaign_id'and not exists(select 1 from jsonb_array_elements(gift_specs)sp,jsonb_array_elements(sp->'options')op where sp->>'campaign_id'=gift->>'campaign_id'and op->>'product_id'=x->>'product_id'and x->>'gift_source'='campaign'))then raise exception 'campaign_gift_mismatch';end if;
   raise exception 'campaign_gifts_changed_reload';
  end if;
  used:=used||jsonb_build_array(idx::text);
  select o.value into opt from jsonb_array_elements(gift->'options')o where o.value->>'product_id'=request->>'product_id' limit 1;
  select * into pr from products where id=(request->>'product_id')::uuid for share;
  if not found or not pr.is_active or pr.kind='bundle'or pr.vat_rate<>7 or pos_sale_block_reason(pr.id,p_branch) is not null then raise exception 'gift_product_not_ready';end if;
  if (request->>'qty')::numeric<>(opt->>'qty')::int or(request->>'unit_price')::numeric<>0 then raise exception 'campaign_gift_mismatch';end if;
  serials:=coalesce(request->'serials','[]');
  if not p_preview and ((pr.track_serial and jsonb_array_length(serials)<>(opt->>'qty')::int)or(not pr.track_serial and jsonb_array_length(serials)<>0))then raise exception 'gift_serial_count_mismatch';end if;
  gift_items:=gift_items||jsonb_build_array(jsonb_build_object('product_id',pr.id,'sku',pr.sku,'name',pr.name_th,'kind','goods','qty',(opt->>'qty')::int,'unit_price',0,'list_price',pr.price,'discount_amount',0,'discount_percent',0,'line_total',0,'unit_cost',pr.cost,'cost_total',pr.cost*(opt->>'qty')::int,'gross_profit',-pr.cost*(opt->>'qty')::int,'serials',serials,'is_gift',true,'gift_source','campaign','gift_campaign_id',gift->>'campaign_id'));
  chosen:=chosen||jsonb_build_array(jsonb_build_object('campaign_id',gift->>'campaign_id','product_id',pr.id,'qty',(opt->>'qty')::int,'group',gift->>'group'));
 end loop;
 if jsonb_array_length(used)<>jsonb_array_length(p_gifts)then raise exception 'campaign_gift_mismatch';end if;
 select count(*)-count(distinct upper(trim(sn)))into held from jsonb_array_elements((p_quote->'items')||gift_items)i,lateral jsonb_array_elements_text(coalesce(i->'serials','[]'))sn;
 if held<>0 then raise exception 'duplicate_serial_in_checkout';end if;
 total:=(p_quote->>'grand_total')::numeric-coupon_discount-p_points;
 if total<=0 then raise exception 'promotion_requires_positive_payable';end if;
 if p_points>0 then
  if customer is null then raise exception 'points_customer_required';end if;
  perform pg_advisory_xact_lock(hashtextextended('points:'||customer::text,0));
  select points into global_points from customers where id=customer for update;
  select brand_id into brand from branches where id=p_branch;
  if brand is not null then select points into wallet from brand_wallets where customer_id=customer and brand_id=brand for update;else wallet:=global_points;end if;
  select coalesce(sum((h.quote->>'redeem_points')::numeric),0)into held from pos_checkout_holds h where h.id<>p_id and h.status='active'and(h.expires_at>now()or jsonb_array_length(h.recorded_payments)>0)and(h.quote->>'customer_id')::uuid=customer;
  if p_points>greatest(coalesce(global_points,0)-held,0)then raise exception 'insufficient_available_points';end if;
  if brand is not null then select coalesce(sum((h.quote->>'redeem_points')::numeric),0)into held from pos_checkout_holds h join branches b on b.id=h.branch_id where b.brand_id=brand and h.id<>p_id and h.status='active'and(h.expires_at>now()or jsonb_array_length(h.recorded_payments)>0)and(h.quote->>'customer_id')::uuid=customer;end if;
  if p_points>greatest(coalesce(wallet,0)-held,0)then raise exception 'insufficient_brand_points';end if;
 end if;
 return p_quote||jsonb_build_object('items',(p_quote->'items')||gift_items,'grand_total',total,'vat_amount',round(total-total/1.07,2),'discount_total',(p_quote->>'discount_total')::numeric+coupon_discount+p_points,'discount_percent',round(((p_quote->>'discount_total')::numeric+coupon_discount+p_points)/nullif((p_quote->>'subtotal')::numeric,0)*100,2),'coupon_code',nullif(upper(trim(p_coupon)),''),'coupon_discount',coupon_discount,'redeem_points',p_points,'promotion_campaign_ids',campaign_ids,'promotion_request',jsonb_build_object('base',p_quote,'coupon',coalesce(upper(trim(p_coupon)),''),'points',p_points,'gifts',p_gifts),'promo_snapshot',jsonb_build_object('coupon',jsonb_build_object('code',p_coupon,'discount',coupon_discount,'campaign_id',(select id from campaigns where upper(code)=upper(trim(p_coupon))limit 1)),'redeem_points',p_points,'gifts',chosen,'gifts_skipped',skipped));
end $function$;

-- pos_save_campaign (ทั้งตัว ตามที่ใช้จริงหลังแก้)
CREATE OR REPLACE FUNCTION public.pos_save_campaign(p_id uuid, p_actor uuid, p_expected_version integer, p_row jsonb, p_refs jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c campaigns; previous campaigns; pr products; ref jsonb; product_ids uuid[]; existing_count integer;
begin
 perform pos_assert_admin_actor(p_actor,'admin.permission_manage');
 if not exists(select 1 from employees where id=p_actor and data_scope='company')then raise exception 'company_scope_required';end if;
 if p_id is not null then select * into previous from campaigns where id=p_id for update;if not found then raise exception 'campaign_not_found';end if;if previous.version<>p_expected_version then raise exception 'campaign_version_conflict';end if;if previous.archived_at is not null then raise exception 'campaign_archived';end if;end if;
 if jsonb_typeof(p_refs)<>'array'or jsonb_array_length(p_refs)>400 then raise exception 'invalid_campaign_products';end if;
 if nullif(trim(p_row->>'name'),'')is null then raise exception 'campaign_name_required';end if;
 if (p_row->>'discount_type')not in('amount','percent')or(p_row->>'promo_type')not in('discount','gift')or(p_row->>'eligible_scope')not in('all','selected')then raise exception 'invalid_campaign_type';end if;
 if (p_row->>'min_spend')::numeric<0 or (p_row->>'discount_value')::numeric<0 or ((p_row->>'discount_type')='percent'and(p_row->>'discount_value')::numeric>100)then raise exception 'invalid_campaign_discount';end if;
 if (p_row->>'starts_at')::date>(p_row->>'ends_at')::date then raise exception 'invalid_campaign_dates';end if;
 if exists(select 1 from jsonb_array_elements(p_refs) x group by x->>'role',x->>'product_id' having count(*)>1)then raise exception 'duplicate_campaign_product';end if;
 if exists(select 1 from jsonb_array_elements_text(coalesce(p_row->'days_of_week','[]'))d where d!~'^[0-6]$')then raise exception 'invalid_campaign_days';end if;
 if exists(select 1 from jsonb_array_elements(p_refs)x where length(coalesce(x->>'gift_group',''))>40)then raise exception 'invalid_gift_group';end if;
 -- Stable lock order prevents concurrent product edits/deactivation while activation is validated.
 perform 1 from products where id in(select(x->>'product_id')::uuid from jsonb_array_elements(p_refs)x)order by id for share;
 for ref in select value from jsonb_array_elements(p_refs) loop
  select * into pr from products where id=(ref->>'product_id')::uuid;
  if not found or pr.sku<>ref->>'sku' or ref->>'role' not in('eligible','gift')then raise exception 'campaign_product_mismatch';end if;
  if (p_row->>'active')::boolean and not pr.is_active then raise exception 'campaign_product_inactive';end if;
  if (ref->>'gift_qty')::integer<1 then raise exception 'invalid_gift_quantity';end if;
 end loop;
 if p_row->>'eligible_scope'='selected'and not exists(select 1 from jsonb_array_elements(p_refs)x where x->>'role'='eligible')then raise exception 'eligible_products_required';end if;
 if p_row->>'promo_type'='gift'and not exists(select 1 from jsonb_array_elements(p_refs)x where x->>'role'='gift')then raise exception 'gift_products_required';end if;
 c:=jsonb_populate_record(null::campaigns,p_row);
 c.days_of_week:=coalesce(c.days_of_week,'{}');c.gift_allow_skip:=coalesce(c.gift_allow_skip,false);
 c.id:=coalesce(p_id,gen_random_uuid());c.created_by:=coalesce(previous.created_by,p_actor);c.created_at:=coalesce(previous.created_at,now());c.updated_at:=now();c.version:=coalesce(previous.version,0)+1;
 if p_id is null then insert into campaigns select c.*;else
 update campaigns set name=c.name,description=c.description,code=c.code,discount_type=c.discount_type,discount_value=c.discount_value,max_discount=c.max_discount,min_spend=c.min_spend,target_segment=c.target_segment,starts_at=c.starts_at,ends_at=c.ends_at,usage_limit=c.usage_limit,per_customer_limit=c.per_customer_limit,active=c.active,brand_ids=coalesce(c.brand_ids,'{}'),branch_ids=coalesce(c.branch_ids,'{}'),channels=coalesce(c.channels,'{}'),is_automatic=coalesce(c.is_automatic,false),promo_type=c.promo_type,eligible_scope=c.eligible_scope,eligible_min_qty=c.eligible_min_qty,eligible_across_sku=coalesce(c.eligible_across_sku,true),gift_mode=c.gift_mode,gift_per_qty=c.gift_per_qty,gift_cap=c.gift_cap,cover_url=c.cover_url,days_of_week=coalesce(c.days_of_week,'{}'),time_from=c.time_from,time_to=c.time_to,gift_allow_skip=coalesce(c.gift_allow_skip,false),version=c.version,updated_at=c.updated_at where id=p_id;
 end if;
 delete from campaign_products where campaign_id=c.id;
 insert into campaign_products(campaign_id,product_id,sku,name,role,gift_qty,gift_group,gift_priority)select c.id,(x->>'product_id')::uuid,x->>'sku',(select name_th from products where id=(x->>'product_id')::uuid),x->>'role',(x->>'gift_qty')::integer,
   case when x->>'role'='gift' then nullif(btrim(coalesce(x->>'gift_group','')),'') end,coalesce((x->>'gift_priority')::integer,0) from jsonb_array_elements(p_refs)x;
 insert into audit_logs(action,actor_id,ref_table,ref_id,ref_no,after_data)values('campaign_save',p_actor,'campaigns',c.id,c.name,jsonb_build_object('version',c.version,'active',c.active));
 return jsonb_build_object('id',c.id,'version',c.version);
end $function$;

-- รายการแคมเปญของแถมที่หน้าร้านใช้: ช่วงเวลา + ข้อมูลกลุ่ม/ลำดับ/ข้ามได้
create or replace function pos_available_gift_campaigns(p_branch uuid, p_customer uuid, p_channel text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare c campaigns;result jsonb:='[]';today date:=(now()at time zone 'Asia/Bangkok')::date;
begin
 for c in select * from campaigns where active and archived_at is null and is_automatic and promo_type='gift'
 and(starts_at is null or starts_at<=today)and(ends_at is null or ends_at>=today)and pos_in_time_window(days_of_week,time_from,time_to)
 and(cardinality(branch_ids)=0 or p_branch=any(branch_ids))and(cardinality(channels)=0 or p_channel=any(channels))order by id loop
  if c.target_segment<>'all'and(p_customer is null or customer_segment(p_customer)<>c.target_segment)then continue;end if;
  begin
   perform pos_check_campaign_quota(c.id,'00000000-0000-4000-8000-000000000000'::uuid,p_customer);
  exception when raise_exception then
   if sqlerrm in('campaign_usage_limit','campaign_customer_limit','campaign_customer_required')then continue;end if;raise;
  end;
  result:=result||jsonb_build_array(jsonb_build_object('id',c.id,'name',c.name,'brand_ids',c.brand_ids,'eligible_scope',c.eligible_scope,'eligible_min_qty',c.eligible_min_qty,'eligible_across_sku',c.eligible_across_sku,'min_spend',c.min_spend,'gift_mode',c.gift_mode,'gift_per_qty',c.gift_per_qty,'gift_cap',c.gift_cap,
  'gift_allow_skip',c.gift_allow_skip,'time_to',c.time_to,
  'eligible_skus',coalesce((select jsonb_agg(sku)from campaign_products where campaign_id=c.id and role='eligible'),'[]'),
  'gift_skus',coalesce((select jsonb_agg(jsonb_build_object('sku',sku,'product_id',product_id,'gift_qty',gift_qty,'group',gift_group,'priority',gift_priority,
     'blocked',pos_sale_block_reason(product_id,p_branch) is not null,'sellable',pos_sellable_qty(p_branch,product_id))order by gift_priority,sku)from campaign_products where campaign_id=c.id and role='gift'),'[]')));
 end loop;
 return result;
end $$;
