-- 0144 · ตารางนับสต๊อกตามรอบ (หัวหน้าตั้ง → ขึ้นในงานของฉันของทุกคนในสาขา → ใครรับก็ได้)
--   pos_count_plans   ตารางนับ: สาขา · แบบนับ (กล่อง / SN / ให้พนักงานเลือก) · ขอบเขต · ความถี่ (ทุก N วัน / ทุก N สัปดาห์ตามวัน / ทุก N เดือนตามวันที่)
--                     · เวลาเริ่ม + ช่วงเวลาที่ต้องเสร็จ · ต้องถ่ายรูปหลักฐานไหม
--   pos_count_runs    รอบนับแต่ละครั้ง (สร้างล่วงหน้าแบบ idempotent) · หัวหน้าเลื่อน/ขยายเวลา/ยกเลิกได้ทุกเมื่อ (เก็บประวัติ)
--                     · พนักงานกดเริ่ม = ผู้รับผิดชอบ → เปิดรอบนับ (pos_count_sessions) ด้วยค่าจากตาราง
--   pos_count_photos  รูปหลักฐาน (รายรอบ / รายสินค้า) เก็บใน Storage ส่วนตัว bucket count-evidence
--   นับแบบกล่อง (count_kind='qty'): นับจำนวนทุกสินค้าโดยไม่ต้องสแกน SN (1 กล่อง = 1 ชิ้น)
--     → สินค้ามี SN: เห็นผลต่างแต่ "ไม่ปรับยอด" ตอนอนุมัติ (ต้องนับแบบ SN เพื่อระบุว่าเครื่องไหนหาย/เกิน)
--   นับแบบ SN (count_kind='sn'): เหมือนเดิม — สินค้ามี SN สแกนทีละเครื่อง · สินค้าอื่นกรอกจำนวน

-- ── รอบนับ: แบบนับ + ผูกกับรอบตามตาราง ─────────────────────────
alter table pos_count_sessions add column if not exists count_kind text not null default 'sn';
do $$ begin
  alter table pos_count_sessions add constraint pos_count_sessions_kind_chk check (count_kind in ('qty','sn'));
exception when duplicate_object then null; end $$;
alter table pos_count_sessions add column if not exists run_id uuid;
alter table pos_count_lines add column if not exists sn_product boolean not null default false;
update pos_count_lines set sn_product = true where track_serial and not sn_product;

-- ── ตารางนับ ─────────────────────────────────────────────────
create table if not exists pos_count_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  branch_ids uuid[] not null check (cardinality(branch_ids) between 1 and 500),
  count_kind text not null default 'choose' check (count_kind in ('qty','sn','choose')),
  scope_type text not null default 'full' check (scope_type in ('full','category','brand','products')),
  scope jsonb not null default '{}',
  mode text not null default 'cutoff' check (mode in ('freeze','cutoff')),
  blind boolean not null default true,
  thr jsonb not null default '{}',
  -- freq: daily | weekly | monthly · every: ทุกกี่วัน/สัปดาห์/เดือน · weekdays: 0=อา..6=ส · monthdays: 1..31, 0 = วันสุดท้ายของเดือน
  freq text not null default 'weekly' check (freq in ('daily','weekly','monthly')),
  every int not null default 1 check (every between 1 and 52),
  weekdays int[] not null default '{}',
  monthdays int[] not null default '{}',
  start_date date not null default (now() at time zone 'Asia/Bangkok')::date,
  end_date date,
  start_time time not null default '20:00',
  window_min int not null default 120 check (window_min between 15 and 10080),
  require_photo boolean not null default false,
  active boolean not null default true,
  note text,
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  updated_by uuid references employees(id),
  updated_at timestamptz not null default now(),
  version int not null default 1
);

create table if not exists pos_count_runs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references pos_count_plans(id) on delete cascade,
  branch_id uuid not null references branches(id),
  run_date date not null,
  starts_at timestamptz not null,
  due_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','in_progress','cancelled')),
  claimed_by uuid references employees(id),
  claimed_at timestamptz,
  session_id uuid references pos_count_sessions(id),
  cancel_reason text,
  history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, branch_id, run_date)
);
create index if not exists pos_count_runs_branch on pos_count_runs(branch_id, starts_at desc);
create index if not exists pos_count_runs_session on pos_count_runs(session_id);

create table if not exists pos_count_photos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references pos_count_sessions(id) on delete cascade,
  product_id uuid references products(id),
  path text not null,
  mime text,
  note text,
  taken_by uuid references employees(id),
  taken_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists pos_count_photos_session on pos_count_photos(session_id) where deleted_at is null;

alter table pos_count_plans enable row level security;
alter table pos_count_runs enable row level security;
alter table pos_count_photos enable row level security;
revoke all on pos_count_plans, pos_count_runs, pos_count_photos from anon, authenticated;

insert into storage.buckets (id, name, public) values ('count-evidence', 'count-evidence', false) on conflict (id) do nothing;

-- ── สร้างรอบนับล่วงหน้าตามตาราง (เรียกซ้ำได้ ไม่สร้างซ้ำ) ─────────────
create or replace function public.pos_count_generate(p_from date, p_to date)
returns int language plpgsql security definer set search_path=public,pg_temp as $$
declare pl pos_count_plans; d date; b uuid; ok boolean; n int := 0; k int; last_dom int; st timestamptz;
begin
  if p_to < p_from or p_to - p_from > 62 then raise exception 'count_generate_range'; end if;
  for pl in select * from pos_count_plans where active loop
    d := greatest(p_from, pl.start_date);
    while d <= least(p_to, coalesce(pl.end_date, p_to)) loop
      ok := false;
      if pl.freq = 'daily' then
        ok := ((d - pl.start_date) % pl.every) = 0;
      elsif pl.freq = 'weekly' then
        ok := extract(dow from d)::int = any(pl.weekdays)
          and (((d - extract(dow from d)::int) - (pl.start_date - extract(dow from pl.start_date)::int)) / 7) % pl.every = 0;
      else
        last_dom := extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int;
        ok := (extract(day from d)::int = any(pl.monthdays) or (0 = any(pl.monthdays) and extract(day from d)::int = last_dom))
          and ((extract(year from d)::int * 12 + extract(month from d)::int) - (extract(year from pl.start_date)::int * 12 + extract(month from pl.start_date)::int)) % pl.every = 0;
      end if;
      if ok then
        st := (d + pl.start_time) at time zone 'Asia/Bangkok';
        foreach b in array pl.branch_ids loop
          insert into pos_count_runs(plan_id, branch_id, run_date, starts_at, due_at)
          values (pl.id, b, d, st, st + make_interval(mins => pl.window_min))
          on conflict (plan_id, branch_id, run_date) do nothing;
          get diagnostics k = row_count; n := n + k;
        end loop;
      end if;
      d := d + 1;
    end loop;
  end loop;
  return n;
end $$;

-- ── เปิดรอบนับ (เพิ่มแบบนับ p_kind) — แทนตัวเดิม 9 อาร์กิวเมนต์ ────────
drop function if exists public.pos_count_open(uuid,uuid,text,jsonb,text,boolean,jsonb,text,uuid[]);
create or replace function public.pos_count_open(p_actor uuid, p_branch uuid, p_scope_type text, p_scope jsonb, p_mode text,
  p_blind boolean, p_thr jsonb, p_note text, p_assignees uuid[], p_kind text default 'sn', p_run uuid default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; n int; pids uuid[]; clash text;
begin
  perform pos_assert_actor_active(p_actor);
  if p_mode not in ('freeze','cutoff') then raise exception 'count_invalid_mode'; end if;
  if p_scope_type not in ('full','opening','category','brand','products') then raise exception 'count_invalid_scope'; end if;
  if coalesce(p_kind,'sn') not in ('qty','sn') then raise exception 'count_invalid_kind'; end if;
  perform pg_advisory_xact_lock(hashtextextended('checkout:'||p_branch::text,0));

  select array_agg(p.id order by p.sku) into pids from products p
   where p.is_stocked
     -- สินค้าปิดขายแล้วแต่ยังมีของในสาขา ต้องนับด้วย (ของยังอยู่จริง)
     and (p.is_active or p_scope_type='opening'
          or exists(select 1 from stock_levels sl0 where sl0.branch_id=p_branch and sl0.product_id=p.id and sl0.qty_on_hand<>0)
          or exists(select 1 from serials sr0 where sr0.branch_id=p_branch and sr0.product_id=p.id and sr0.status in ('in_stock','reserved')))
     and (p_scope_type not in ('category') or p.category_id = nullif(p_scope->>'category_id','')::uuid)
     and (p_scope_type not in ('brand') or p.brand_id = nullif(p_scope->>'brand_id','')::uuid)
     and (p_scope_type <> 'products' or p.id in (select (x)::uuid from jsonb_array_elements_text(coalesce(p_scope->'product_ids','[]'::jsonb)) x))
     -- นับทั้งร้าน = สินค้าที่สาขานี้เคยมีสต๊อก/SN (นับเปิดระบบ = ทุกสินค้า)
     and (p_scope_type <> 'full' or exists(select 1 from stock_levels sl where sl.branch_id=p_branch and sl.product_id=p.id)
          or exists(select 1 from serials sr where sr.branch_id=p_branch and sr.product_id=p.id and sr.status in ('in_stock','reserved')));
  n := coalesce(array_length(pids,1),0);
  if n = 0 then raise exception 'count_empty_scope'; end if;
  if n > 5000 then raise exception 'count_scope_too_large'; end if;

  select s2.count_no into clash from pos_count_sessions s2 join pos_count_lines l on l.session_id=s2.id
   where s2.branch_id=p_branch and s2.status in ('counting','recount','review') and l.product_id = any(pids) limit 1;
  if clash is not null then raise exception 'count_overlap: %', clash; end if;

  if p_mode='freeze' and exists(select 1 from pos_checkout_holds h, lateral jsonb_array_elements(h.quote->'items') i
     where h.branch_id=p_branch and h.status='active' and (h.expires_at>now() or jsonb_array_length(h.recorded_payments)>0)
       and (i->>'product_id')::uuid = any(pids)) then
    raise exception 'count_has_active_checkout';
  end if;

  insert into pos_count_sessions(count_no, branch_id, scope_type, scope, zone, mode, blind, thr_qty, thr_pct, thr_value, recount_other, ow_linked, assignees, note, created_by, count_kind, run_id)
  values (next_document_no('SC', 'stock_count:'||to_char(now() at time zone 'Asia/Bangkok','YYMMDD')), p_branch, p_scope_type, coalesce(p_scope,'{}'),
    nullif(trim(coalesce(p_scope->>'zone','')),''), p_mode, coalesce(p_blind,true),
    greatest(coalesce((p_thr->>'qty')::numeric,0),0), greatest(coalesce((p_thr->>'pct')::numeric,0),0), greatest(coalesce((p_thr->>'value')::numeric,0),0),
    coalesce((p_thr->>'recount_other')::boolean, true),
    exists(select 1 from pos_warehouse_links w where w.branch_id=p_branch), coalesce(p_assignees,'{}'), nullif(trim(coalesce(p_note,'')),''), p_actor,
    coalesce(p_kind,'sn'), p_run)
  returning * into s;

  -- นับแบบกล่อง: ทุกบรรทัดกรอกจำนวน (track_serial=false) · sn_product จำไว้ว่าเป็นสินค้ามี SN
  insert into pos_count_lines(session_id, product_id, sku, name, track_serial, sn_product, unit_cost, snapshot_qty, expected_sns)
  select s.id, p.id, p.sku, p.name_th, p.track_serial and s.count_kind='sn', p.track_serial, coalesce(p.cost,0),
    coalesce((select qty_on_hand from stock_levels sl where sl.branch_id=p_branch and sl.product_id=p.id),0),
    case when p.track_serial and s.count_kind='sn' then coalesce((select array_agg(upper(trim(sr.serial_no)) order by sr.serial_no) from serials sr
      where sr.branch_id=p_branch and sr.product_id=p.id and sr.status in ('in_stock','reserved')),'{}') else '{}' end
  from products p where p.id = any(pids);

  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, after_data)
  values ('stock_count', p_actor, p_branch, 'pos_count_sessions', s.id, s.count_no,
    jsonb_build_object('event','open','scope_type',p_scope_type,'scope',p_scope,'mode',p_mode,'kind',s.count_kind,'run',p_run,'lines',n));
  return jsonb_build_object('id', s.id, 'count_no', s.count_no, 'lines', n, 'ow_linked', s.ow_linked, 'kind', s.count_kind);
end $$;

-- ── อนุมัติ: นับแบบกล่องไม่ปรับยอดสินค้ามี SN (แสดงผลต่างอย่างเดียว) ─────
create or replace function public.pos_count_approve(p_actor uuid, p_session uuid, p_note text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s pos_count_sessions; l pos_count_lines; cur numeric; delta numeric; sn text; sid uuid;
  plus numeric := 0; minus numeric := 0; vplus numeric := 0; vminus numeric := 0; adj int := 0; extras int := 0; sn_unposted int := 0; res jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  select * into s from pos_count_sessions where id=p_session for update;
  if not found then raise exception 'count_not_found'; end if;
  if s.status='approved' then return jsonb_build_object('duplicate', true, 'result', s.result); end if;
  if s.status <> 'review' then raise exception 'count_wrong_status: %', s.status; end if;
  if exists(select 1 from pos_count_lines where session_id=p_session and (count1_by=p_actor or count2_by=p_actor)) then
    raise exception 'approver_must_differ_from_counter';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('checkout:'||s.branch_id::text,0));

  for l in select * from pos_count_lines where session_id=p_session and not skipped order by sku loop
    if l.variance > 0 then plus := plus + l.variance; vplus := vplus + l.variance_value; elsif l.variance < 0 then minus := minus - l.variance; vminus := vminus - l.variance_value; end if;
    extras := extras + cardinality(coalesce(l.extra_sns,'{}'));
    if s.ow_linked then continue; end if;   -- สาขาผูก OW: รายงานผลต่างอย่างเดียว
    if s.count_kind = 'qty' and l.sn_product then
      -- นับแบบกล่องของสินค้ามี SN: ไม่รู้ว่าเครื่องไหนหาย/เกิน → ไม่ปรับยอด ให้นับแบบ SN ต่อ
      if coalesce(l.variance,0) <> 0 then sn_unposted := sn_unposted + 1; end if;
      update stock_levels set last_counted_at=now() where branch_id=s.branch_id and product_id=l.product_id;
      continue;
    end if;
    if l.track_serial then
      -- SN หาย → สถานะ missing + ตัดออกทีละชิ้น · SN เกิน → ไม่เพิ่มสต๊อกเอง (ต้องตรวจที่มา)
      delta := 0;
      foreach sn in array coalesce(l.missing_sns,'{}') loop
        select id into sid from serials where upper(trim(serial_no))=sn and branch_id=s.branch_id and product_id=l.product_id and status in ('in_stock','reserved') for update;
        if sid is null then continue; end if;
        update serials set status='missing', note=concat_ws(' · ', nullif(note,''), 'ไม่พบตอนนับ '||s.count_no), updated_at=now() where id=sid;
        perform apply_stock_movement(s.branch_id, l.product_id, 'count_adjust', -1, 'pos_count_sessions', s.id, s.count_no, p_actor, sid, l.unit_cost, 'นับไม่พบ SN '||sn);
        delta := delta - 1;
      end loop;
      -- ส่วนขาดที่ไม่มี SN ให้ระบุ (ยอดระบบเกินจำนวน SN ที่รู้จัก) → ตัดเป็นจำนวน
      if l.variance < delta then
        select coalesce(qty_on_hand,0) into cur from stock_levels where branch_id=s.branch_id and product_id=l.product_id for update;
        if coalesce(cur,0) + (l.variance - delta) < 0 then raise exception 'count_negative_result: %', l.sku; end if;
        perform apply_stock_movement(s.branch_id, l.product_id, 'count_adjust', l.variance - delta, 'pos_count_sessions', s.id, s.count_no, p_actor, null, l.unit_cost,
          'ผลนับ '||s.count_no||' ส่วนขาดที่ไม่มี SN ระบุ');
        delta := l.variance;
      end if;
    else
      delta := l.variance;
      if delta <> 0 then
        select coalesce(qty_on_hand,0) into cur from stock_levels where branch_id=s.branch_id and product_id=l.product_id for update;
        if coalesce(cur,0) + delta < 0 then raise exception 'count_negative_result: %', l.sku; end if;
        perform apply_stock_movement(s.branch_id, l.product_id, 'count_adjust', delta, 'pos_count_sessions', s.id, s.count_no, p_actor, null, l.unit_cost,
          'ผลนับ '||s.count_no||' (นับ '||l.final_qty||' / ระบบ '||l.final_sys||')');
      end if;
    end if;
    if delta <> 0 then adj := adj + 1; end if;
    update pos_count_lines set posted_delta=delta where session_id=p_session and product_id=l.product_id;
    update stock_levels set last_counted_at=now() where branch_id=s.branch_id and product_id=l.product_id;
  end loop;

  res := jsonb_build_object('adjusted_lines', adj, 'qty_plus', plus, 'qty_minus', minus, 'value_plus', vplus, 'value_minus', vminus,
    'extra_sns', extras, 'posted', not s.ow_linked, 'sn_lines_unposted', sn_unposted, 'kind', s.count_kind, 'note', nullif(trim(coalesce(p_note,'')),''));
  update pos_count_sessions set status='approved', posted = not s.ow_linked, approved_by=p_actor, approved_at=now(), result=res, version=version+1 where id=p_session;
  insert into audit_logs(action, actor_id, branch_id, ref_table, ref_id, ref_no, amount, after_data)
  values ('stock_count', p_actor, s.branch_id, 'pos_count_sessions', s.id, s.count_no, vplus - vminus, jsonb_build_object('event','approved') || res);
  return jsonb_build_object('approved', true, 'result', res);
end $$;

-- ── พนักงานกดเริ่มรอบตามตาราง → เป็นผู้รับผิดชอบ + เปิดรอบนับ (ถ้ามีคนเริ่มไปแล้ว คืนรอบเดิม) ─
create or replace function public.pos_count_run_start(p_actor uuid, p_run uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r pos_count_runs; pl pos_count_plans; ses record; kind text; res jsonb;
begin
  perform pos_assert_actor_active(p_actor);
  select * into r from pos_count_runs where id=p_run for update;
  if not found then raise exception 'count_run_not_found'; end if;
  if r.status = 'cancelled' then raise exception 'count_run_cancelled'; end if;
  if r.session_id is not null then
    select status into ses from pos_count_sessions where id=r.session_id;
    if ses.status <> 'cancelled' then
      return jsonb_build_object('session_id', r.session_id, 'existing', true, 'claimed_by', r.claimed_by);
    end if;
  end if;
  if now() < r.starts_at - interval '12 hours' then raise exception 'count_run_too_early'; end if;
  select * into pl from pos_count_plans where id=r.plan_id;
  kind := case when pl.count_kind = 'choose' then coalesce(p_kind,'') else pl.count_kind end;
  if kind not in ('qty','sn') then raise exception 'count_invalid_kind'; end if;
  res := pos_count_open(p_actor, r.branch_id, pl.scope_type, pl.scope, pl.mode, pl.blind, pl.thr,
    'ตามตารางนับ: '||pl.name, '{}'::uuid[], kind, r.id);
  update pos_count_runs set status='in_progress', claimed_by=p_actor, claimed_at=now(), session_id=(res->>'id')::uuid, updated_at=now(),
    history = history || jsonb_build_array(jsonb_build_object('at', now(), 'by', p_actor, 'event', 'start', 'kind', kind, 'session', res->>'count_no'))
   where id=p_run;
  return res || jsonb_build_object('session_id', res->>'id', 'existing', false);
end $$;

revoke all on function public.pos_count_generate(date,date), public.pos_count_run_start(uuid,uuid,text),
  public.pos_count_open(uuid,uuid,text,jsonb,text,boolean,jsonb,text,uuid[],text,uuid), public.pos_count_approve(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.pos_count_generate(date,date), public.pos_count_run_start(uuid,uuid,text),
  public.pos_count_open(uuid,uuid,text,jsonb,text,boolean,jsonb,text,uuid[],text,uuid), public.pos_count_approve(uuid,uuid,text) to service_role;
