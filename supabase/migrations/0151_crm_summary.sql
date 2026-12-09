-- 0151 สรุปบิล Lark สำหรับ CRM — หน้าลูกค้า/ภาพรวม CRM/วิเคราะห์ CRM เร็วขึ้น (ภาพรวม ~3.5 วิ → ~0.3 วิ)
--   เดิม crm_build_facts / pos_crm_insights / pos_crm_overview อ่าน legacy_sales_lines ทั้งตาราง (~124k บรรทัด, 178 MB) แล้วรวมเป็นบิลทุกครั้ง
--   ตารางสรุป (ข้อมูลอนุพันธ์ล้วน — ไม่แก้ข้อมูลธุรกิจ):
--     legacy_crm_bills : 1 แถวต่อ (บิล, แบรนด์, สาขา) — ละเอียดพอให้ตัวกรอง สาขา/แบรนด์/ACL (acl_ok ราย แบรนด์×สาขา) ได้ผลเท่าเดิม
--                        (min ของ min, sum ของ sum, distinct แบรนด์ → ตัวเลขเหมือนเดิมทุกตัว, numeric ไม่มีปัดเศษ)
--     legacy_crm_bk    : 1 แถวต่อบิล (ไม่กรอง) — ใช้ตรงเมื่อไม่มีตัวกรองเลย (เจ้าของ/ผู้ดูแลสูงสุด)
--     legacy_crm_cust  : 1 แถวต่อลูกค้า (บิล/ยอด/วันแรก/วันล่าสุด จาก Lark ไม่กรอง) — ภาพรวม CRM ไม่ต้องรวมบิลใหม่
--   ดูแลอัตโนมัติด้วย trigger ระดับคำสั่ง (transition tables) บน legacy_sales_lines: insert/update/delete → คำนวณใหม่เฉพาะ "วันที่" ที่โดน
--     ครอบคลุมทุกทางที่แก้ข้อมูล: ดึง Dataverse (upsert/ลบ), ผูกลูกค้า (legacy_link_customers), จับคู่สาขา, FK set null ฯลฯ
--     update ที่ไม่แตะคอลัมน์ที่ใช้ (เช่น synced_at, price_quality) ไม่ทำให้คำนวณใหม่
--   ซ่อม/สร้างใหม่ได้: select legacy_crm_bills_refresh(from, to) · call legacy_crm_bills_backfill() (ทีละเดือน commit ทีละก้อน)
--   ฟังก์ชัน CRM เขียนใหม่ทั้งตัว ผลลัพธ์/ลายเซ็น/ตัวกรอง ACL เหมือนเดิม

create table if not exists public.legacy_crm_bills (
  bk        text not null,          -- คีย์บิลแบบเดียวกับเดิม: place_key | sale_date | coalesce(order_no, line_id)
  d         date not null,          -- sale_date
  brand_id  uuid,
  branch_id uuid,
  cid       uuid,                   -- min(customer_id::text) ของบรรทัดในกลุ่ม
  place     text,                   -- min(place_name)
  sp        text,                   -- min(nullif(btrim(salesperson_name), ''))
  amt       numeric not null,       -- sum(case event → abs(amount) else amount)
  multi     boolean not null default false  -- บิลนี้มีมากกว่า 1 แถว (หลายแบรนด์/สาขา) → ต้องรวมซ้ำ; แถวเดียว = ค่าของบิลอยู่แล้ว
);
alter table public.legacy_crm_bills add column if not exists multi boolean not null default false;
create unique index if not exists legacy_crm_bills_key on public.legacy_crm_bills (bk, brand_id, branch_id) nulls not distinct;
create index if not exists legacy_crm_bills_d on public.legacy_crm_bills (d);
create index if not exists legacy_crm_bills_branch on public.legacy_crm_bills (branch_id);
create index if not exists legacy_crm_bills_brand on public.legacy_crm_bills (brand_id);
alter table public.legacy_crm_bills enable row level security;   -- ไม่มี policy: อ่านผ่านฟังก์ชัน security definer เท่านั้น
revoke all on table public.legacy_crm_bills from public, anon, authenticated;

create table if not exists public.legacy_crm_bk (
  bk        text primary key,
  d         date not null,
  cid       uuid,
  branch_id uuid,
  place     text,
  sp        text,
  amt       numeric not null,
  brands    uuid[] not null
);
create index if not exists legacy_crm_bk_d on public.legacy_crm_bk (d);
create index if not exists legacy_crm_bk_cid on public.legacy_crm_bk (cid) where cid is not null;
alter table public.legacy_crm_bk enable row level security;
revoke all on table public.legacy_crm_bk from public, anon, authenticated;

create table if not exists public.legacy_crm_cust (
  cid     uuid primary key,
  bills   int not null,
  spend   numeric not null,
  first_d date not null,
  last_d  date not null
);
alter table public.legacy_crm_cust enable row level security;
revoke all on table public.legacy_crm_cust from public, anon, authenticated;

-- คำนวณใหม่เฉพาะวันที่ระบุ (บิลหนึ่งอยู่วันเดียวเสมอ เพราะ sale_date อยู่ในคีย์บิล)
--   กันชนกันเอง: วันละ advisory lock (เรียงวันที่) + global แบบ shared; ถ้าเกิน 64 วัน ใช้ global exclusive ตัวเดียว
create or replace function public.legacy_crm_bills_refresh_dates(p_dates date[]) returns int
language plpgsql security definer set search_path = public as $$
declare k int := hashtext('legacy_crm_bills'); v_d date; n int; v_cids uuid[];
begin
  if p_dates is null or cardinality(p_dates) = 0 then return 0; end if;
  if cardinality(p_dates) > 64 then
    perform pg_advisory_xact_lock(k, 0);
  else
    perform pg_advisory_xact_lock_shared(k, 0);
    for v_d in select distinct x from unnest(p_dates) x where x is not null order by 1 loop
      perform pg_advisory_xact_lock(k, (v_d - date '2000-01-01') + 1);
    end loop;
  end if;
  -- ลูกค้าที่มีบิลในวันเหล่านี้ (ก่อนคำนวณใหม่) — ต้องคำนวณยอดรายคนใหม่ด้วย
  select array_agg(distinct cid) into v_cids from legacy_crm_bk where d = any(p_dates) and cid is not null;

  delete from legacy_crm_bills where d = any(p_dates);
  insert into legacy_crm_bills (bk, d, brand_id, branch_id, cid, place, sp, amt, multi)
    select g.*, count(*) over (partition by g.bk) > 1 from (
      select coalesce(l.place_key, '') || '|' || to_char(l.sale_date, 'YYYY-MM-DD') || '|' || coalesce(l.order_no, l.line_id) bk,
             l.sale_date, l.brand_id, l.branch_id, min(l.customer_id::text)::uuid, min(l.place_name),
             min(nullif(btrim(l.salesperson_name), '')), sum(case when l.channel = 'event' then abs(l.amount) else l.amount end)
      from legacy_sales_lines l
      where l.sale_date = any(p_dates) and not (l.channel <> 'event' and l.status = 'returned')
      group by 1, 2, 3, 4) g;
  get diagnostics n = row_count;

  delete from legacy_crm_bk where d = any(p_dates);
  insert into legacy_crm_bk (bk, d, cid, branch_id, place, sp, amt, brands)
    select l.bk, min(l.d), min(l.cid::text)::uuid, min(l.branch_id::text)::uuid, min(l.place), min(l.sp), sum(l.amt),
           array_remove(array_agg(distinct l.brand_id), null)
    from legacy_crm_bills l where l.d = any(p_dates) group by l.bk;

  select array_agg(distinct c) into v_cids from (
    select unnest(coalesce(v_cids, '{}')) c union select cid from legacy_crm_bk where d = any(p_dates) and cid is not null) z;
  if v_cids is not null then
    delete from legacy_crm_cust where cid = any(v_cids);
    insert into legacy_crm_cust (cid, bills, spend, first_d, last_d)
      select cid, count(*)::int, sum(amt), min(d), max(d) from legacy_crm_bk where cid = any(v_cids) group by cid;
  end if;
  return n;
end $$;
revoke all on function public.legacy_crm_bills_refresh_dates(date[]) from public, anon, authenticated;
grant execute on function public.legacy_crm_bills_refresh_dates(date[]) to service_role;

create or replace function public.legacy_crm_bills_refresh(p_from date, p_to date) returns int
language sql security definer set search_path = public as $$
  select legacy_crm_bills_refresh_dates(array(select g::date from generate_series(p_from, p_to, interval '1 day') g));
$$;
revoke all on function public.legacy_crm_bills_refresh(date, date) from public, anon, authenticated;
grant execute on function public.legacy_crm_bills_refresh(date, date) to service_role;

-- สร้างใหม่ทั้งตาราง ทีละเดือน + commit ทีละก้อน (ไม่ถือ lock นาน) — เรียกนอก transaction: call legacy_crm_bills_backfill();
--   (procedure ที่ commit ได้ต้องไม่เป็น security definer / ไม่มี SET → ใช้ชื่อเต็ม public.*)
create or replace procedure public.legacy_crm_bills_backfill()
language plpgsql as $$
declare m date; lo date; hi date;
begin
  select min(sale_date), max(sale_date) into lo, hi from public.legacy_sales_lines;
  if lo is null then delete from public.legacy_crm_bills; delete from public.legacy_crm_bk; delete from public.legacy_crm_cust; commit; return; end if;
  delete from public.legacy_crm_bills where d < lo or d > hi;
  delete from public.legacy_crm_bk where d < lo or d > hi;
  delete from public.legacy_crm_cust c where not exists (select 1 from public.legacy_crm_bk b where b.cid = c.cid);
  commit;
  m := date_trunc('month', lo)::date;
  while m <= hi loop
    perform public.legacy_crm_bills_refresh(m, (m + interval '1 month - 1 day')::date);
    commit;
    m := (m + interval '1 month')::date;
  end loop;
end $$;
revoke all on procedure public.legacy_crm_bills_backfill() from public, anon, authenticated;

-- trigger ระดับคำสั่ง: หาวันที่ที่ได้รับผล แล้วคำนวณใหม่เฉพาะวันนั้น
create or replace function public.legacy_crm_bills_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_dates date[];
begin
  if tg_op = 'INSERT' then
    select array_agg(distinct n.sale_date) into v_dates from new_rows n;
  elsif tg_op = 'DELETE' then
    select array_agg(distinct o.sale_date) into v_dates from old_rows o;
  else
    select array_agg(distinct x) into v_dates from (
      select unnest(array[o.sale_date, n.sale_date]) x
      from old_rows o full join new_rows n on n.line_id = o.line_id
      where o.line_id is null or n.line_id is null
         or (o.sale_date, o.place_key, o.order_no, o.channel, o.status, o.amount, o.customer_id, o.branch_id, o.brand_id, o.place_name, o.salesperson_name)
            is distinct from
            (n.sale_date, n.place_key, n.order_no, n.channel, n.status, n.amount, n.customer_id, n.branch_id, n.brand_id, n.place_name, n.salesperson_name)) z
    where x is not null;
  end if;
  if v_dates is not null then perform legacy_crm_bills_refresh_dates(v_dates); end if;
  return null;
end $$;
revoke all on function public.legacy_crm_bills_trg() from public, anon, authenticated;

drop trigger if exists legacy_crm_bills_ins on public.legacy_sales_lines;
drop trigger if exists legacy_crm_bills_upd on public.legacy_sales_lines;
drop trigger if exists legacy_crm_bills_del on public.legacy_sales_lines;
create trigger legacy_crm_bills_ins after insert on public.legacy_sales_lines
  referencing new table as new_rows for each statement execute function public.legacy_crm_bills_trg();
create trigger legacy_crm_bills_upd after update on public.legacy_sales_lines
  referencing old table as old_rows new table as new_rows for each statement execute function public.legacy_crm_bills_trg();
create trigger legacy_crm_bills_del after delete on public.legacy_sales_lines
  referencing old table as old_rows for each statement execute function public.legacy_crm_bills_trg();

-- เติมข้อมูลครั้งแรก (ทีละเดือน; trigger ทำงานแล้วจึงไม่พลาดบรรทัดที่เข้ามาระหว่างนี้)
call public.legacy_crm_bills_backfill();
analyze public.legacy_crm_bills; analyze public.legacy_crm_bk; analyze public.legacy_crm_cust;

-- ===== ฟังก์ชัน CRM อ่านจากตารางสรุป (ทั้งตัว; ส่วน POS และผลลัพธ์เหมือนเดิม) =====
create or replace function public.crm_build_facts(p_branches uuid[], p_branch uuid, p_brand uuid, p_acl jsonb default null::jsonb)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  drop table if exists _crm_b, _crm_f;
  if p_branches is null and p_branch is null and p_brand is null and p_acl is null then
    -- ไม่มีตัวกรอง → ใช้บิลที่รวมไว้แล้ว
    create temp table _crm_b on commit drop as
      select bk, d, cid, branch_id, place, sp, amt, brands, 'lark'::text src from legacy_crm_bk;
  else
    create temp table _crm_b on commit drop as
      select l.bk, min(l.d) d, min(l.cid::text)::uuid cid, min(l.branch_id::text)::uuid branch_id, min(l.place) place,
             min(l.sp) sp, sum(l.amt) amt, array_remove(array_agg(distinct l.brand_id), null) brands, 'lark'::text src
      from legacy_crm_bills l
      where (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand)
        -- acl_ok ทีละแถวช้า (ฟังก์ชันมี subquery จึงไม่ถูก inline) → ตรวจครั้งเดียวต่อคู่ แบรนด์×สาขา ที่มีอยู่จริง แล้วจับคู่ (null → uuid ศูนย์); offset 0 กันตัววางแผนดัน acl_ok ลงไปทีละแถว
        and (p_acl is null or (coalesce(l.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(l.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)) in (
              select coalesce(z.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(z.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)
              from (select distinct brand_id, branch_id from legacy_crm_bills offset 0) z where acl_ok(p_acl, z.brand_id, z.branch_id)))
      group by l.bk;
  end if;
  insert into _crm_b
    select o.id::text, (o.created_at at time zone 'Asia/Bangkok')::date, o.customer_id, o.branch_id, null, null,
           case when p_acl is null then o.grand_total else (select coalesce(sum(i.line_total), 0) from order_items i left join products p on p.id = i.product_id where i.order_id = o.id and acl_ok(p_acl, p.brand_id, o.branch_id)) end,
           array(select distinct p.brand_id from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id is not null and acl_ok(p_acl, p.brand_id, o.branch_id)), 'pos'
    from orders o
    where o.status not in ('voided', 'draft', 'refunded')
      and (p_branches is null or o.branch_id = any(p_branches)) and (p_branch is null or o.branch_id = p_branch)
      and (p_brand is null or exists (select 1 from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id = p_brand))
      and (p_acl is null or exists (select 1 from order_items i left join products p on p.id = i.product_id where i.order_id = o.id and acl_ok(p_acl, p.brand_id, o.branch_id)));
  create index on _crm_b (cid);
  analyze _crm_b (cid, d);   -- สถิติก่อนสร้าง _crm_f → ตัววางแผนเลือก hash join (ไม่มีสถิติจะเดา 200 แถว แล้ววนทีละแถว)
  create temp table _crm_f on commit drop as
    with cs as (
      select cid, count(*)::int bills, sum(amt) spend, min(d) first_d, max(d) last_d, (current_date - max(d))::int rec,
             ((array_agg(d order by d, bk))[2] - min(d))::int gap2,
             array_remove(array_agg(distinct branch_id), null) branches
      from _crm_b where cid is not null group by cid
    ), cb as (select cid, array_agg(distinct br) brands from _crm_b, unnest(brands) br where cid is not null group by cid)
    select x.*,
      case when rec > 180 then 'lost' when spend >= 50000 or bills >= 5 then 'vip' when bills >= 2 then 'returning' else 'new' end seg4,
      case when r = 3 and f >= 2 then 'champions' when r = 3 and f = 1 then 'new_recent'
           when r = 2 and f >= 2 then 'need_care' when r <= 2 and f = 1 and m = 3 then 'big_once'
           when r = 2 and f = 1 then 'dormant' when r = 1 and f >= 2 then 'cant_lose' else 'lost' end rfm,
      case when rec <= 30 then 0 when rec <= 90 then 1 when rec <= 180 then 2 when rec <= 365 then 3 else 4 end rec_band,
      case when spend < 1000 then 0 when spend < 5000 then 1 when spend < 20000 then 2 when spend < 50000 then 3 else 4 end spend_band,
      case when bills = 1 then '1' when bills = 2 then '2' when bills <= 4 then '3-4' else '5+' end bills_band,
      to_char(first_d, 'YYYY-MM') cohort,
      case when gap2 is null then null when gap2 <= 30 then 0 when gap2 <= 90 then 1 when gap2 <= 180 then 2 when gap2 <= 365 then 3 else 4 end gap_band
    from (
      select cs.*, coalesce(cb.brands, '{}') brands, c.name, c.phone, coalesce(c.source, 'pos') source,
             c.name ~* '(บริษัท|บจก|หจก|ห้างหุ้นส่วน|จำกัด|co\.?,? ?ltd|company|limited|corporation)' corp,
             case when rec <= 90 then 3 when rec <= 365 then 2 else 1 end r,
             case when bills >= 3 then 3 when bills = 2 then 2 else 1 end f,
             case when spend >= 20000 then 3 when spend >= 5000 then 2 else 1 end m
      from cs join customers c on c.id = cs.cid left join cb on cb.cid = cs.cid) x;
  create index on _crm_f (cid);
  analyze _crm_f (cid);   -- สถิติเฉพาะคอลัมน์ที่ใช้ join (ทั้งตารางช้า ~0.7 วิ)
end $function$;
revoke all on function public.crm_build_facts(uuid[], uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.crm_build_facts(uuid[], uuid, uuid, jsonb) to service_role;

-- ภาพรวม CRM: คำนวณเฉพาะสิ่งที่หน้าภาพรวมใช้ (ไม่สร้าง facts เต็มแบบเจาะข้อมูล) — สูตร/ผลลัพธ์เหมือนเดิมทุกช่อง
--   ไม่มีตัวกรอง: ยอดรายลูกค้าจาก legacy_crm_cust + บิล POS สด, บิลช่วงเปรียบเทียบจาก legacy_crm_bk (เฉพาะ d > p0)
--   มีตัวกรอง/ACL: รวมบิลจาก legacy_crm_bills ตามตัวกรอง (เหมือน crm_build_facts) แต่เก็บเฉพาะคอลัมน์ที่ต้องใช้
create or replace function public.pos_crm_overview(p_branches uuid[] default null::uuid[], p_branch uuid default null::uuid, p_brand uuid default null::uuid, p_days integer default 30, p_acl jsonb default null::jsonb)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare out json; n int := greatest(7, least(coalesce(p_days, 30), 730)); c0 date := current_date - n; p0 date := current_date - 2 * n;
        v_all boolean := p_branches is null and p_branch is null and p_brand is null and p_acl is null; v_lark date;
begin
  drop table if exists _ov_b, _ov_f;
  -- บิล POS (เหมือน crm_build_facts)
  create temp table _ov_b on commit drop as
    select (o.created_at at time zone 'Asia/Bangkok')::date d, o.customer_id cid,
           case when p_acl is null then o.grand_total else (select coalesce(sum(i.line_total), 0) from order_items i left join products p on p.id = i.product_id where i.order_id = o.id and acl_ok(p_acl, p.brand_id, o.branch_id)) end amt,
           'pos'::text src
    from orders o
    where o.status not in ('voided', 'draft', 'refunded')
      and (p_branches is null or o.branch_id = any(p_branches)) and (p_branch is null or o.branch_id = p_branch)
      and (p_brand is null or exists (select 1 from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id = p_brand))
      and (p_acl is null or exists (select 1 from order_items i left join products p on p.id = i.product_id where i.order_id = o.id and acl_ok(p_acl, p.brand_id, o.branch_id)));
  if v_all then
    -- บิล Lark ช่วงเปรียบเทียบอ่านตรงจาก legacy_crm_bk ตอนสรุป (ไม่คัดลอกเข้าตารางชั่วคราว)
    select max(d) into v_lark from legacy_crm_bk;
  else
    -- บิลแถวเดียวไม่ต้องรวม (ค่าเท่ากับผลรวมของมันเอง) · บิลหลายแถวรวมตามแถวที่ผ่านตัวกรอง
    insert into _ov_b
      select l.d, l.cid, l.amt, 'lark'
      from legacy_crm_bills l
      where not l.multi and (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand)
        and (p_acl is null or (coalesce(l.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(l.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)) in (
              select coalesce(z.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(z.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)
              from (select distinct brand_id, branch_id from legacy_crm_bills offset 0) z where acl_ok(p_acl, z.brand_id, z.branch_id)))
      union all
      select min(l.d), min(l.cid::text)::uuid, sum(l.amt), 'lark'
      from legacy_crm_bills l
      where l.multi and (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand)
        and (p_acl is null or (coalesce(l.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(l.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)) in (
              select coalesce(z.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(z.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)
              from (select distinct brand_id, branch_id from legacy_crm_bills offset 0) z where acl_ok(p_acl, z.brand_id, z.branch_id)))
      group by l.bk;
    select max(d) into v_lark from _ov_b where src = 'lark';
  end if;
  analyze _ov_b (cid);
  -- ยอดรายลูกค้า (สูตรเดียวกับ _crm_f: bills/spend/first_d/rec/seg4/rec_band/spend_band)
  create temp table _ov_f on commit drop as
    with u as (
      select cid, bills, spend, first_d, last_d from legacy_crm_cust where v_all
      union all
      select cid, count(*)::int, sum(amt), min(d), max(d) from _ov_b where cid is not null and (not v_all or src = 'pos') group by cid
    ), cs as (select cid, sum(bills)::int bills, sum(spend) spend, min(first_d) first_d, (current_date - max(last_d))::int rec from u group by cid)
    select cs.*, c.name, c.points, c.store_credit,
      case when rec > 180 then 'lost' when spend >= 50000 or bills >= 5 then 'vip' when bills >= 2 then 'returning' else 'new' end seg4,
      case when rec <= 30 then 0 when rec <= 90 then 1 when rec <= 180 then 2 when rec <= 365 then 3 else 4 end rec_band,
      case when spend < 1000 then 0 when spend < 5000 then 1 when spend < 20000 then 2 when spend < 50000 then 3 else 4 end spend_band
    from cs join customers c on c.id = cs.cid;
  analyze _ov_f (cid);
  select json_build_object(
    'days', n,
    'total', case when v_all then (select count(*) from customers) else (select count(*) from _ov_f) end,
    'buyers', (select count(*) from _ov_f), 'repeat', (select count(*) from _ov_f where bills >= 2),
    'spend', (select coalesce(sum(spend), 0) from _ov_f), 'avg_orders', (select coalesce(avg(bills), 0) from _ov_f),
    'top20_share', (select case when sum(spend) > 0 then sum(spend) filter (where rk <= greatest(1, ceil(cnt * 0.2))) / sum(spend) end
                    from (select spend, row_number() over (order by spend desc) rk, count(*) over () cnt from _ov_f) z),
    'points', (select coalesce(sum(points), 0) from _ov_f),
    'credit', (select coalesce(sum(store_credit), 0) from _ov_f),
    'segments', (select json_object_agg(seg4, k) from (select seg4, count(*) k from _ov_f group by 1) z),
    'recency', (select json_agg(coalesce(k, 0) order by g) from generate_series(0, 4) g left join (select rec_band, count(*) k from _ov_f group by 1) z on z.rec_band = g),
    'spend_bands', (select json_agg(json_build_object('n', coalesce(k, 0), 'sum', coalesce(s, 0)) order by g) from generate_series(0, 4) g
                    left join (select spend_band, count(*) k, sum(spend) s from _ov_f group by 1) z on z.spend_band = g),
    'top', (select coalesce(json_agg(x), '[]') from (select cid id, name, bills orders, round(spend) spend, rec recency, seg4 segment from _ov_f order by spend desc limit 8) x),
    'at_risk', (select coalesce(json_agg(x), '[]') from (select cid id, name, bills orders, round(spend) spend, rec recency, seg4 segment from _ov_f where bills >= 2 and rec between 60 and 180 order by spend desc limit 6) x),
    'period', (select json_build_object(
        'cur', json_build_object('new', (select count(*) from _ov_f where first_d > c0),
                                 'active', count(distinct cid) filter (where d > c0 and cid is not null),
                                 'returning', count(distinct cid) filter (where d > c0 and cid is not null and fd <= c0),
                                 'spend', coalesce(sum(amt) filter (where d > c0 and cid is not null), 0),
                                 'bills', count(*) filter (where d > c0), 'linked', count(*) filter (where d > c0 and cid is not null)),
        'prev', json_build_object('new', (select count(*) from _ov_f where first_d > p0 and first_d <= c0),
                                 'active', count(distinct cid) filter (where d > p0 and d <= c0 and cid is not null),
                                 'returning', count(distinct cid) filter (where d > p0 and d <= c0 and cid is not null and fd <= p0),
                                 'spend', coalesce(sum(amt) filter (where d > p0 and d <= c0 and cid is not null), 0),
                                 'bills', count(*) filter (where d > p0 and d <= c0), 'linked', count(*) filter (where d > p0 and d <= c0 and cid is not null)))
       from (select b.d, b.cid, b.amt, f.first_d fd
             from (select d, cid, amt from _ov_b union all select d, cid, amt from legacy_crm_bk where v_all and d > p0) b
             left join _ov_f f on f.cid = b.cid where b.d > p0) z),
    'fresh', json_build_object('lark', v_lark, 'pos', (select max(d) from _ov_b where src = 'pos'))
  ) into out;
  return out;
end $function$;
revoke all on function public.pos_crm_overview(uuid[], uuid, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.pos_crm_overview(uuid[], uuid, uuid, integer, jsonb) to service_role;

create or replace function public.pos_crm_insights(p_branches uuid[] default null::uuid[], p_branch uuid default null::uuid, p_brand uuid default null::uuid, p_acl jsonb default null::jsonb)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare out json;
begin
  -- คำนวณเป็นขั้น ๆ ด้วยตารางชั่วคราว (เขียนเป็นคำสั่งเดียวแล้วตัววางแผนคิดช้ามาก)
  drop table if exists _b, _cb, _cs, _seg, _cbr, _topb, _coh, _pm, _ret, _ord;
  if p_branches is null and p_branch is null and p_brand is null and p_acl is null then
    create temp table _b on commit drop as select bk, d, cid, branch_id, place, sp, amt, brands from legacy_crm_bk;
  else
    create temp table _b on commit drop as
      select l.bk, min(l.d) d, min(l.cid::text)::uuid cid,
             min(l.branch_id::text)::uuid branch_id, min(l.place) place, min(l.sp) sp,
             sum(l.amt) amt, array_remove(array_agg(distinct l.brand_id), null) brands
      from legacy_crm_bills l
      where (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand)
        -- acl_ok ทีละแถวช้า (ฟังก์ชันมี subquery จึงไม่ถูก inline) → ตรวจครั้งเดียวต่อคู่ แบรนด์×สาขา ที่มีอยู่จริง แล้วจับคู่ (null → uuid ศูนย์); offset 0 กันตัววางแผนดัน acl_ok ลงไปทีละแถว
        and (p_acl is null or (coalesce(l.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(l.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)) in (
              select coalesce(z.brand_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(z.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)
              from (select distinct brand_id, branch_id from legacy_crm_bills offset 0) z where acl_ok(p_acl, z.brand_id, z.branch_id)))
      group by l.bk;
  end if;
  insert into _b
    select o.id::text, (o.created_at at time zone 'Asia/Bangkok')::date, o.customer_id, o.branch_id, null, null,
           case when p_acl is null then o.grand_total else (select coalesce(sum(i.line_total), 0) from order_items i left join products p on p.id = i.product_id where i.order_id = o.id and acl_ok(p_acl, p.brand_id, o.branch_id)) end,
           array(select distinct p.brand_id from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id is not null and acl_ok(p_acl, p.brand_id, o.branch_id))
    from orders o
    where o.status not in ('voided', 'draft', 'refunded')
      and (p_branches is null or o.branch_id = any(p_branches)) and (p_branch is null or o.branch_id = p_branch)
      and (p_brand is null or exists (select 1 from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id = p_brand))
      and (p_acl is null or exists (select 1 from order_items i left join products p on p.id = i.product_id where i.order_id = o.id and acl_ok(p_acl, p.brand_id, o.branch_id)));
  create temp table _cb on commit drop as select * from _b where cid is not null;
  create temp table _cs on commit drop as select cid, count(*) bills, sum(amt) spend, min(d) first_d, max(d) last_d, (current_date - max(d)) rec from _cb group by cid;
  create temp table _seg on commit drop as
    select x.*, case
        when r = 3 and f >= 2 then 'champions' when r = 3 and f = 1 then 'new_recent'
        when r = 2 and f >= 2 then 'need_care' when r <= 2 and f = 1 and m = 3 then 'big_once'
        when r = 2 and f = 1 then 'dormant' when r = 1 and f >= 2 then 'cant_lose' else 'lost' end segment
    from (
      select cs.*, c.name, c.phone,
             c.name ~* '(บริษัท|บจก|หจก|ห้างหุ้นส่วน|จำกัด|co\.?,? ?ltd|company|limited|corporation)' corp,
             case when rec <= 90 then 3 when rec <= 365 then 2 else 1 end r,
             case when bills >= 3 then 3 when bills = 2 then 2 else 1 end f,
             case when spend >= 20000 then 3 when spend >= 5000 then 2 else 1 end m
      from _cs cs join customers c on c.id = cs.cid) x;
  create temp table _cbr on commit drop as select distinct cid, br from _cb, unnest(_cb.brands) br;
  create temp table _topb on commit drop as select br, count(*) n from _cbr group by br order by count(*) desc limit 7;
  create temp table _coh on commit drop as select cid, date_trunc('month', first_d)::date cm from _cs where first_d >= (date_trunc('month', current_date) - interval '11 months')::date;
  create temp table _pm on commit drop as select distinct cid, date_trunc('month', d)::date m from _cb;
  create temp table _ret on commit drop as
    select coh.cm, kk, count(distinct coh.cid) n from _coh coh cross join generate_series(1, 6) kk
    join _pm pm on pm.cid = coh.cid and pm.m = (coh.cm + make_interval(months => kk))::date group by 1, 2;
  create temp table _ord on commit drop as select cid, d, row_number() over (partition by cid order by d, bk) n from _cb;

  select json_build_object(
    'kpi', json_build_object(
      'customers', (select count(*) from _cs), 'bills', (select count(*) from _b), 'linked_bills', (select count(*) from _cb),
      'capture_90d', (select case when count(*) > 0 then round(100.0 * count(cid) / count(*), 1) end from _b where d >= current_date - 90),
      'repeat', (select count(*) from _cs where bills >= 2), 'spend', (select coalesce(sum(spend), 0) from _cs),
      'corp', (select count(*) from _seg where corp), 'corp_spend', (select coalesce(sum(spend), 0) from _seg where corp),
      'multi_brand', (select count(*) from (select cid from _cbr group by cid having count(*) >= 2) x)),
    'rfm', (select coalesce(json_agg(x order by x.spend desc), '[]') from (
       select segment, count(*) n, round(sum(spend)) spend, round(avg(rec)) avg_rec, round(avg(bills)::numeric, 2) avg_bills, round(avg(spend)) avg_spend
       from _seg group by segment) x),
    'cohort', (select coalesce(json_agg(x order by x.m), '[]') from (
       select to_char(g.cm, 'YYYY-MM') m, g.size,
              (select json_agg(coalesce((select round(100.0 * r.n / g.size, 1) from _ret r where r.cm = g.cm and r.kk = k), 0) order by k) from generate_series(1, 6) k) ret
       from (select cm, count(*) size from _coh group by cm) g) x),
    'second', (select json_build_array(
       count(*) filter (where gap <= 30), count(*) filter (where gap > 30 and gap <= 90), count(*) filter (where gap > 90 and gap <= 180),
       count(*) filter (where gap > 180 and gap <= 365), count(*) filter (where gap > 365))
       from (select o2.d - o1.d gap from _ord o1 join _ord o2 on o2.cid = o1.cid and o1.n = 1 and o2.n = 2) z),
    'brands', (select coalesce(json_agg(json_build_object('id', t.br, 'name', bd.name, 'customers', t.n) order by t.n desc), '[]') from _topb t join brands bd on bd.id = t.br),
    'overlap', (select coalesce(json_agg(json_build_object('a', a, 'b', bb, 'n', n)), '[]') from (
       select x.br a, y.br bb, count(*) n from _cbr x join _cbr y on y.cid = x.cid and y.br <> x.br
       where x.br in (select br from _topb) and y.br in (select br from _topb) group by 1, 2) o),
    'new_monthly', (select coalesce(json_agg(x order by x.m), '[]') from (
       select to_char(date_trunc('month', s.first_d), 'YYYY-MM') m, count(*) n, count(*) filter (where s.corp) corp
       from _seg s where s.first_d >= (date_trunc('month', current_date) - interval '11 months')::date group by 1) x),
    'capture_branch', (select coalesce(json_agg(x order by x.bills desc), '[]') from (
       select coalesce(br.name_th, br.name, r.place, '—') label, count(*) bills, count(r.cid) linked, round(100.0 * count(r.cid) / count(*), 1) rate
       from _b r left join branches br on br.id = r.branch_id where r.d >= current_date - 90 group by 1 having count(*) >= 10 order by count(*) desc limit 30) x),
    'capture_staff', (select coalesce(json_agg(x order by x.bills desc), '[]') from (
       select r.sp label, count(*) bills, count(r.cid) linked, round(100.0 * count(r.cid) / count(*), 1) rate
       from _b r where r.d >= current_date - 90 and r.sp is not null group by 1 having count(*) >= 15 order by count(*) desc limit 25) x),
    'winback', (select coalesce(json_agg(x), '[]') from (
       select cid id, name, phone, round(spend) spend, bills, rec, corp from _seg where rec between 180 and 730 order by spend desc limit 15) x),
    'nudge2', (select coalesce(json_agg(x), '[]') from (
       select cid id, name, phone, round(spend) spend, bills, rec, corp from _seg where bills = 1 and rec between 30 and 120 order by spend desc limit 15) x),
    'corp_top', (select coalesce(json_agg(x), '[]') from (
       select cid id, name, phone, round(spend) spend, bills, rec from _seg where corp order by spend desc limit 10) x)
  ) into out;
  drop table if exists _b, _cb, _cs, _seg, _cbr, _topb, _coh, _pm, _ret, _ord;
  return out;
end $function$;
revoke all on function public.pos_crm_insights(uuid[], uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pos_crm_insights(uuid[], uuid, uuid, jsonb) to service_role;
