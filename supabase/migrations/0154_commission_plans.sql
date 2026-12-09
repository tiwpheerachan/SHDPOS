-- 0154 · แผนค่าคอมมิชชัน (ตั้งผ่าน "ชีตงาน" แม่แบบล็อก commission) — เป้า + ขั้น + เงื่อนไข + ส่วนแบ่งรายบทบาท/รายคน + ผู้รับผิดชอบ
--   pos_commission_plans        : 1 แถว = 1 รุ่นของแผน (code + version) · รุ่นปัจจุบัน is_current · รุ่นเก่าเก็บไว้ทั้งหมด (ย้อนได้ = สร้างรุ่นใหม่จากรุ่นเก่า)
--       lines  = [{key,name,scope,brand_id,category_id,product_ids,branch_ids,metric,target,credit,tier_on,pay,tiers:[{min,rate}],min_price,no_discount,deduct_returns,channel,new_cust,note}]
--       splits = [{line|null, role, person:{k,n}|null, share:pool_pct|sales_pct|fixed, value, stake, note}]
--   pos_commission_apply_batches: การนำชีตไปใช้ 1 ครั้ง (รุ่นเดิม → รุ่นใหม่ ของแต่ละแผน) · ย้อนทั้งชุดได้
--   pos_commission_facts()      : ยอดขายที่เข้าเงื่อนไขของแต่ละรายการ (POS + ยอด Lark ก่อนสาขาเปิด POS) — ตัวคิดค่าคอมอยู่ฝั่งเซิร์ฟเวอร์ (lib/commission/engine)
--       กติกาเดียวกับ 0082/0083: บิลขายแล้ว/คืนบางส่วน · หักชิ้นที่คืน · เฉลี่ยส่วนลดท้ายบิล · ไม่นับของแถม · คนได้ยอด = พนักงานขายของบรรทัด > ของบิล > แคชเชียร์
--       รายการในแผนเดียวกัน (กลุ่ม g) 1 บรรทัดสินค้าเข้าได้รายการเดียว — เจาะจงสุดชนะ (SKU > หมวด > แบรนด์) · ต่างแผนนับซ้อนได้ (ตัวตรวจในชีตเตือน)
--   กฎเดิม 0082 (pos_commission_rules / pos_commission_report) ยังทำงานเหมือนเดิมทุกตัว — หน้าดูแสดงคู่กัน
--   เขียน/อ่านผ่านเซิร์ฟเวอร์ (service role) เท่านั้น

create table if not exists pos_commission_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$'),
  version integer not null check (version >= 1),
  is_current boolean not null default true,
  brand_id uuid references brands(id),
  name text not null check (length(btrim(name)) between 2 and 160),
  period_type text not null check (period_type in ('monthly', 'quarterly', 'custom')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'closed', 'cancelled')),
  owner_key text,
  owner_name text not null check (length(btrim(owner_name)) >= 1),
  approvers jsonb not null default '[]' check (jsonb_typeof(approvers) = 'array'),
  branch_ids uuid[] not null default '{}',
  include_legacy boolean not null default true,
  lines jsonb not null check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) between 1 and 200),
  splits jsonb not null default '[]' check (jsonb_typeof(splits) = 'array' and jsonb_array_length(splits) <= 500),
  note text,
  content_hash text not null,
  source_sheet_id uuid references app_sheets(id) on delete set null,
  source_sheet_version integer,
  batch_id uuid,
  change_reason text,
  created_by uuid references employees(id),
  created_by_key text,
  created_by_name text,
  created_at timestamptz not null default now(),
  superseded_at timestamptz,
  unique (code, version),
  check (ends_at > starts_at)
);
create unique index if not exists pos_commission_plans_current_uq on pos_commission_plans (upper(code)) where is_current;
create index if not exists pos_commission_plans_brand_idx on pos_commission_plans (brand_id, starts_at desc) where is_current;
alter table pos_commission_plans enable row level security;
revoke all on pos_commission_plans from anon, authenticated;

create table if not exists pos_commission_apply_batches (
  id uuid primary key default gen_random_uuid(),
  sheet_id uuid references app_sheets(id) on delete set null,
  sheet_version integer,
  actor_id uuid references employees(id),
  by_key text,
  by_name text,
  reason text,
  at timestamptz not null default now(),
  items jsonb not null default '[]',          -- [{code, id, name, from_version, to_version}]
  reverted_at timestamptz,
  reverted_by_key text,
  reverted_by_name text,
  revert_result jsonb
);
alter table pos_commission_apply_batches enable row level security;
revoke all on pos_commission_apply_batches from anon, authenticated;

-- ชีตงาน: app_sheet_apply_log.template รับ 'commission' แล้วตั้งแต่ 0153_sheet_apply_server (ไม่แก้ CHECK ซ้ำที่นี่)

-- ลายนิ้วมือเนื้อหาแผน (ไม่รวมรุ่น/ผู้บันทึก) — เท่าเดิม = ไม่สร้างรุ่นใหม่
create or replace function pos_commission_plan_hash(p jsonb) returns text language sql immutable as $$
  select md5(jsonb_build_object(
    'name', btrim(coalesce(p->>'name', '')), 'brand_id', nullif(p->>'brand_id', ''), 'period_type', p->>'period_type',
    'starts_at', (p->>'starts_at')::timestamptz, 'ends_at', (p->>'ends_at')::timestamptz, 'status', coalesce(p->>'status', 'draft'),
    'owner_key', nullif(p->>'owner_key', ''), 'owner_name', btrim(coalesce(p->>'owner_name', '')), 'approvers', coalesce(p->'approvers', '[]'),
    'branch_ids', coalesce(p->'branch_ids', '[]'), 'include_legacy', coalesce((p->>'include_legacy')::boolean, true),
    'lines', coalesce(p->'lines', '[]'), 'splits', coalesce(p->'splits', '[]'), 'note', nullif(btrim(coalesce(p->>'note', '')), '')
  )::text)
$$;

-- สร้างรุ่นใหม่ของแผน (ภายใน) — ปิดรุ่นปัจจุบัน + audit
create or replace function pos_commission_put_version(p jsonb, p_actor uuid, p_actor_key text, p_actor_name text, p_batch uuid, p_sheet uuid, p_sheet_version integer, p_reason text, p_action text)
returns pos_commission_plans language plpgsql security definer set search_path = public, pg_temp as $$
declare cur pos_commission_plans; had boolean; r pos_commission_plans;
begin
  select * into cur from pos_commission_plans where upper(code) = upper(p->>'code') and is_current for update;
  had := found;
  if had then update pos_commission_plans set is_current = false, superseded_at = now() where id = cur.id; end if;
  insert into pos_commission_plans(code, version, brand_id, name, period_type, starts_at, ends_at, status, owner_key, owner_name, approvers, branch_ids, include_legacy,
    lines, splits, note, content_hash, source_sheet_id, source_sheet_version, batch_id, change_reason, created_by, created_by_key, created_by_name)
  values (case when had then cur.code else btrim(p->>'code') end, case when had then cur.version + 1 else 1 end, nullif(p->>'brand_id', '')::uuid, btrim(p->>'name'), p->>'period_type',
    (p->>'starts_at')::timestamptz, (p->>'ends_at')::timestamptz, coalesce(p->>'status', 'draft'), nullif(p->>'owner_key', ''), btrim(coalesce(p->>'owner_name', '')),
    coalesce(p->'approvers', '[]'), coalesce(array(select x::uuid from jsonb_array_elements_text(coalesce(p->'branch_ids', '[]')) x), '{}'), coalesce((p->>'include_legacy')::boolean, true),
    p->'lines', coalesce(p->'splits', '[]'), nullif(btrim(coalesce(p->>'note', '')), ''), pos_commission_plan_hash(p), p_sheet, p_sheet_version, p_batch, nullif(btrim(coalesce(p_reason, '')), ''),
    p_actor, p_actor_key, p_actor_name)
  returning * into r;
  insert into audit_logs(action, actor_id, actor_code, actor_name, ref_table, ref_id, ref_no, before_data, after_data)
  values (p_action, p_actor, p_actor_key, p_actor_name, 'pos_commission_plans', r.id, r.code || ' v' || r.version, case when had then to_jsonb(cur) end, to_jsonb(r));
  return r;
end $$;

-- นำชีตไปใช้: p_plans = [{code, expect_version?, name, brand_id, ...}] — แผนที่เนื้อหาเท่าเดิมข้าม · รุ่นในชีตไม่ตรงรุ่นปัจจุบัน = ชนกัน (มีคนนำไปใช้ก่อน)
create or replace function pos_commission_apply(p_actor uuid, p_actor_key text, p_actor_name text, p_sheet uuid, p_sheet_version integer, p_plans jsonb, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare p jsonb; cur pos_commission_plans; had boolean; r pos_commission_plans; b uuid := gen_random_uuid(); items jsonb := '[]'; same jsonb := '[]';
begin
  if p_actor is not null then perform pos_assert_actor_active(p_actor); end if;
  if jsonb_typeof(p_plans) <> 'array' or jsonb_array_length(p_plans) = 0 then raise exception 'commission_plans_empty'; end if;
  if (select count(distinct upper(x->>'code')) from jsonb_array_elements(p_plans) x) <> jsonb_array_length(p_plans) then raise exception 'commission_plan_duplicate_code'; end if;
  for p in select value from jsonb_array_elements(p_plans) loop
    if coalesce(p->>'owner_name', '') = '' then raise exception 'commission_owner_required:%', p->>'code'; end if;
    select * into cur from pos_commission_plans where upper(code) = upper(p->>'code') and is_current for update;
    had := found;
    if (p ? 'expect_version') and nullif(p->>'expect_version', '') is not null and (p->>'expect_version')::int <> coalesce(case when had then cur.version end, 0) then
      raise exception 'commission_version_conflict:%', p->>'code';
    end if;
    if had and cur.content_hash = pos_commission_plan_hash(p) then same := same || to_jsonb(cur.code); continue; end if;
    r := pos_commission_put_version(p, p_actor, p_actor_key, p_actor_name, b, p_sheet, p_sheet_version, p_reason, 'commission_plan_apply');
    items := items || jsonb_build_object('code', r.code, 'id', r.id, 'name', r.name, 'from_version', case when had then cur.version end, 'to_version', r.version);
  end loop;
  if jsonb_array_length(items) = 0 then return jsonb_build_object('batch_id', null, 'items', items, 'unchanged', same); end if;
  insert into pos_commission_apply_batches(id, sheet_id, sheet_version, actor_id, by_key, by_name, reason, items) values (b, p_sheet, p_sheet_version, p_actor, p_actor_key, p_actor_name, nullif(btrim(coalesce(p_reason, '')), ''), items);
  return jsonb_build_object('batch_id', b, 'items', items, 'unchanged', same);
end $$;

-- ย้อนแผนเป็นรุ่นเก่า (= สร้างรุ่นใหม่ที่เนื้อหาเท่ารุ่นนั้น) · p_status = เปลี่ยนสถานะอย่างเดียว (ปิดแผน/ยกเลิก) จากรุ่นปัจจุบัน
create or replace function pos_commission_restore(p_code text, p_version integer, p_expect integer, p_status text, p_actor uuid, p_actor_key text, p_actor_name text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cur pos_commission_plans; src pos_commission_plans; j jsonb; r pos_commission_plans;
begin
  if p_actor is not null then perform pos_assert_actor_active(p_actor); end if;
  select * into cur from pos_commission_plans where upper(code) = upper(p_code) and is_current for update;
  if not found then raise exception 'commission_plan_not_found'; end if;
  if p_expect is not null and p_expect <> cur.version then raise exception 'commission_version_conflict:%', cur.code; end if;
  if p_version is null then src := cur; else
    select * into src from pos_commission_plans where code = cur.code and version = p_version;
    if not found then raise exception 'commission_plan_not_found'; end if;
  end if;
  if p_status is not null and p_status not in ('draft', 'active', 'closed', 'cancelled') then raise exception 'commission_invalid_status'; end if;
  j := to_jsonb(src) || jsonb_build_object('branch_ids', to_jsonb(src.branch_ids), 'status', coalesce(p_status, src.status));
  if pos_commission_plan_hash(j) = cur.content_hash then return jsonb_build_object('code', cur.code, 'version', cur.version, 'unchanged', true); end if;
  r := pos_commission_put_version(j, p_actor, p_actor_key, p_actor_name, null, src.source_sheet_id, src.source_sheet_version,
         coalesce(p_reason, case when p_version is not null then 'ย้อนเป็นรุ่น ' || p_version else 'เปลี่ยนสถานะเป็น ' || p_status end),
         case when p_version is not null then 'commission_plan_restore' else 'commission_plan_status' end);
  return jsonb_build_object('code', r.code, 'version', r.version, 'from_version', cur.version);
end $$;

-- ย้อนการนำชีตไปใช้ทั้งชุด — แผนที่ถูกแก้ต่อหลังชุดนี้ข้าม (ชนกัน) · แผนใหม่ในชุด = ยกเลิก
create or replace function pos_commission_revert_batch(p_batch uuid, p_actor uuid, p_actor_key text, p_actor_name text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare bt pos_commission_apply_batches; it jsonb; cur pos_commission_plans; done jsonb := '[]'; skipped jsonb := '[]'; res jsonb;
begin
  if p_actor is not null then perform pos_assert_actor_active(p_actor); end if;
  select * into bt from pos_commission_apply_batches where id = p_batch for update;
  if not found then raise exception 'commission_batch_not_found'; end if;
  if bt.reverted_at is not null then raise exception 'commission_batch_reverted'; end if;
  for it in select value from jsonb_array_elements(bt.items) loop
    select * into cur from pos_commission_plans where code = it->>'code' and is_current;
    if not found or cur.version <> (it->>'to_version')::int then skipped := skipped || jsonb_build_object('code', it->>'code', 'reason', 'changed_after'); continue; end if;
    if it->>'from_version' is null then
      res := pos_commission_restore(cur.code, null, cur.version, 'cancelled', p_actor, p_actor_key, p_actor_name, 'ย้อนการนำชีตไปใช้ (แผนใหม่ → ยกเลิก)');
    else
      res := pos_commission_restore(cur.code, (it->>'from_version')::int, cur.version, null, p_actor, p_actor_key, p_actor_name, 'ย้อนการนำชีตไปใช้');
    end if;
    done := done || res;
  end loop;
  update pos_commission_apply_batches set reverted_at = now(), reverted_by_key = p_actor_key, reverted_by_name = p_actor_name, revert_result = jsonb_build_object('done', done, 'skipped', skipped) where id = p_batch;
  return jsonb_build_object('done', done, 'skipped', skipped);
end $$;

-- ยอดที่เข้าเงื่อนไขของแต่ละรายการ (ไม่เขียนอะไร) — p_lines = [{k, g, prio, ord, f, t, scope, brand_id, category_id, product_ids, branch_ids,
--   min_price, no_discount, deduct_returns, channel, new_cust, legacy}] · คืน { rows:[[k, seller, branch, units, sales, bills, margin, legacy_sales, name]], bb:[[k, branch, bills]], bl:[[k, bills]] }
--   seller = 'e:<employee_id>' | 'n:<ชื่อคนขายในระบบเดิม>' | '?' · margin = ยอดก่อน VAT − ทุน (null เมื่อไม่รู้ทุน)
create or replace function pos_commission_facts(p_lines jsonb, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with ln as (
    select x.k, coalesce(x.g, x.k) g, coalesce(x.prio, 2) prio, coalesce(x.ord, 0) ord,
      greatest(coalesce(x.f, p_from), p_from) f, least(coalesce(x.t, p_to), p_to) t, x.scope, x.brand_id, x.category_id,
      coalesce(x.product_ids, '{}') product_ids, coalesce(x.branch_ids, '{}') branch_ids, x.min_price,
      coalesce(x.no_discount, false) no_discount, coalesce(x.deduct_returns, true) deduct_returns, coalesce(nullif(x.channel, ''), 'all') channel,
      coalesce(x.new_cust, false) new_cust, coalesce(x.legacy, false) legacy
    from jsonb_to_recordset(coalesce(p_lines, '[]')) x(k text, g text, prio int, ord int, f timestamptz, t timestamptz, scope text, brand_id uuid, category_id uuid,
      product_ids uuid[], branch_ids uuid[], min_price numeric, no_discount boolean, deduct_returns boolean, channel text, new_cust boolean, legacy boolean)
  ), ord as (
    select o.id, o.branch_id, o.grand_total, o.channel::text channel, o.customer_id, coalesce(o.sale_occurred_at, o.created_at) at, o.salesperson_id, o.cashier_id,
      nullif((select sum(i.line_total) from order_items i where i.order_id = o.id and not coalesce(i.is_gift, false)), 0) lines_total
    from orders o
    where o.status in ('completed', 'partially_refunded') and coalesce(o.sale_occurred_at, o.created_at) >= p_from and coalesce(o.sale_occurred_at, o.created_at) < p_to
      and exists (select 1 from ln)
  ), pos as (
    select 'p:' || i.id::text item, ord.id::text bill, ord.branch_id, ord.at, ord.channel, coalesce(i.salesperson_id, ord.salesperson_id, ord.cashier_id) emp,
      null::text lk, null::text lname, i.product_id, p.category_id, p.brand_id, i.qty, coalesce(i.returned_qty, 0) rq,
      i.line_total * coalesce(ord.grand_total / ord.lines_total, 1) net_full,
      (i.discount_amount > 0 or i.discount_percent > 0 or (ord.lines_total is not null and ord.grand_total < ord.lines_total - 0.005)) disc,
      i.unit_cost cost_unit, false is_legacy,
      case when ord.customer_id is null then false else not exists (
        select 1 from orders o2 where o2.customer_id = ord.customer_id and o2.status in ('completed', 'partially_refunded') and o2.id <> ord.id
          and coalesce(o2.sale_occurred_at, o2.created_at) < ord.at) end newc
    from ord join order_items i on i.order_id = ord.id left join products p on p.id = i.product_id
    where not coalesce(i.is_gift, false) and i.qty > 0
  ), leg as (
    select 'l:' || n.line_id item, coalesce(n.branch_id::text, 'lark:' || coalesce(n.place_key, '?')) || '|' || n.sale_date || '|' || n.bill_no bill, n.branch_id,
      (n.sale_date::timestamp + interval '12 hours') at time zone 'Asia/Bangkok' at, case when n.ev then 'event' else 'offline' end channel,
      m.employee_id emp, n.person_key lk, n.person_name lname, n.product_id, p.category_id, coalesce(n.brand_id, p.brand_id, b.brand_id) brand_id,
      case when n.ret then -abs(n.qty) else n.qty end qty, 0::numeric rq, case when n.ret then -abs(n.amount) else n.amount end net_full,
      coalesce(n.discount, 0) > 0 disc, p.cost cost_unit, true is_legacy, false newc
    from legacy_lines_norm((p_from at time zone 'Asia/Bangkok')::date, ((p_to at time zone 'Asia/Bangkok') - interval '1 second')::date, null) n
      left join dv_salesperson_map m on m.name_key = n.person_key
      left join products p on p.id = n.product_id left join branches b on b.id = n.branch_id
    where exists (select 1 from ln where ln.legacy) and coalesce(n.qty, 0) <> 0
  ), it as (select * from pos union all select * from leg),
  m as (
    select distinct on (it.item, ln.g) ln.k, ln.deduct_returns, it.*
    from it join ln on it.at >= ln.f and it.at < ln.t
      and (cardinality(ln.branch_ids) = 0 or it.branch_id = any (ln.branch_ids))
      and (ln.legacy or not it.is_legacy)
      and ((ln.scope = 'sku' and it.product_id = any (ln.product_ids))
        or (ln.scope = 'category' and it.category_id = ln.category_id and (ln.brand_id is null or it.brand_id = ln.brand_id))
        or (ln.scope = 'brand' and it.brand_id = ln.brand_id))
      and (ln.channel = 'all' or it.channel = ln.channel or (ln.channel = 'online' and it.channel like 'online%'))
      and (not ln.no_discount or not it.disc)
      and (not ln.new_cust or it.newc)
      and (ln.min_price is null or (it.qty <> 0 and it.net_full / it.qty >= ln.min_price))
    where it.emp is not null or it.is_legacy
    order by it.item, ln.g, ln.prio, ln.ord
  ), v as (
    select m.k, m.bill, m.branch_id, m.is_legacy, case when m.emp is not null then 'e:' || m.emp::text when m.lk is not null then 'n:' || m.lk else '?' end seller, m.lname,
      q.qe qty, case when m.qty <> 0 then m.net_full * q.qe / m.qty else 0 end net, m.cost_unit
    from m cross join lateral (select case
      when m.is_legacy then (case when m.qty < 0 and not m.deduct_returns then 0 else m.qty end)
      when m.deduct_returns then greatest(m.qty - m.rq, 0) else m.qty end qe) q
    where q.qe <> 0
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_array(k, seller, branch_id, units, sales, bills, margin, lsales, nm)) from (
      select k, seller, branch_id, sum(qty) units, round(sum(net), 6) sales, count(distinct bill) filter (where qty > 0) bills,
        case when bool_and(cost_unit is not null) then round(sum(net / 1.07 - cost_unit * qty), 2) end margin,
        round(coalesce(sum(net) filter (where is_legacy), 0), 2) lsales, min(lname) nm
      from v group by k, seller, branch_id) a), '[]'),
    'bb', coalesce((select jsonb_agg(jsonb_build_array(k, branch_id, n)) from (select k, branch_id, count(distinct bill) filter (where qty > 0) n from v group by k, branch_id) a), '[]'),
    'bl', coalesce((select jsonb_agg(jsonb_build_array(k, n)) from (select k, count(distinct bill) filter (where qty > 0) n from v group by k) a), '[]')
  )
$$;

revoke all on function pos_commission_plan_hash(jsonb), pos_commission_put_version(jsonb, uuid, text, text, uuid, uuid, integer, text, text),
  pos_commission_apply(uuid, text, text, uuid, integer, jsonb, text), pos_commission_restore(text, integer, integer, text, uuid, text, text, text),
  pos_commission_revert_batch(uuid, uuid, text, text), pos_commission_facts(jsonb, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function pos_commission_plan_hash(jsonb), pos_commission_apply(uuid, text, text, uuid, integer, jsonb, text),
  pos_commission_restore(text, integer, integer, text, uuid, text, text, text), pos_commission_revert_batch(uuid, uuid, text, text),
  pos_commission_facts(jsonb, timestamptz, timestamptz) to service_role;

-- ที่มาของราคาล่าสุดต่อแบรนด์ (ป้าย "ข้อมูลล่าสุดจาก" ในหน้าตั้งราคา) — เหตุการณ์ราคาล่าสุดที่แตะสินค้า/กฎของแบรนด์ + ชุดนำเข้า + ชีตต้นทาง (ถ้านำไปใช้จากชีต)
--   ver = ลำดับชุดของแบรนด์นั้น (ชุดที่ n) · อ่านอย่างเดียว · service role เท่านั้น
create or replace function pos_price_provenance(p_brands uuid[])
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with ev as (
    select e.*, coalesce(r.brand_id, (select p.brand_id from products p where p.id = any (e.product_ids) and p.brand_id = any (p_brands) limit 1)) brand_id
    from pos_price_events e left join pos_price_rules r on r.id = e.rule_id
  ), evb as (select * from ev where brand_id = any (p_brands)),
  last as (select distinct on (brand_id) * from evb order by brand_id, at desc)
  select coalesce(jsonb_agg(jsonb_build_object(
    'brand_id', l.brand_id, 'at', l.at, 'kind', l.kind, 'batch_id', l.batch_id,
    'actor_name', (select coalesce(nullif(btrim(coalesce(m.nickname, '')), ''), btrim(coalesce(m.first_name, '') || ' ' || coalesce(m.last_name, ''))) from employees m where m.id = l.actor_id),
    'batch', (select jsonb_build_object('title', b.title, 'file_name', b.file_name, 'kind', b.kind, 'status', b.status, 'created_at', b.created_at) from pos_price_batches b where b.id = l.batch_id),
    'sheet', (select jsonb_build_object('sheet_id', a.sheet_id, 'sheet_version', a.sheet_version, 'by_name', a.by_name, 'title', s.title) from app_sheet_apply_log a left join app_sheets s on s.id = a.sheet_id where a.template = 'price' and a.batch_id = l.batch_id limit 1),
    'ver', (select count(distinct x.batch_id) from evb x where x.brand_id = l.brand_id and x.batch_id is not null and x.at <= l.at)
  )), '[]') from last l
$$;
revoke all on function pos_price_provenance(uuid[]) from public, anon, authenticated;
grant execute on function pos_price_provenance(uuid[]) to service_role;
