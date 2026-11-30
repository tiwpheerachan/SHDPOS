-- 0108: จับคู่ลูกค้า Lark ให้แม่นขึ้น
--   1) เบอร์: เติม 0 ให้มือถือ 9 หลัก · เบอร์ 2 ชุดพิมพ์ติดกัน → ใช้ชุดแรก · ตัดเบอร์หลอก (0000000000 ฯลฯ)
--   2) เบอร์ใช้ร่วม (พนักงาน/ร้านกรอกเบอร์เดียวให้ลูกค้าหลายคน): ถ้าเบอร์เดียวมีชื่อที่ "ต่างกันจริง" ≥ 3 กลุ่ม
--      (ชื่อสะกดคล้าย/ชื่อเล่น/ซ้อนกัน ถือเป็นคนเดียวกัน — วัดด้วย trigram + levenshtein) → แยกลูกค้าตามชื่อ ไม่รวมเป็นคนเดียว
--   3) บรรทัดที่มีแต่ชื่อ: ผูกให้เมื่อชื่อ (ตัดคำนำหน้า/ช่องว่าง) ตรงกับลูกค้าคนเดียวที่เคยซื้อร้านเดียวกัน (ไม่เดา)
--   4) บันทึกวิธีจับคู่ต่อบรรทัด (phone/email/name) ไว้ตรวจสอบ · ลูกค้ามี legacy_key เป็นตัวตนคงที่
--   สร้างลูกค้า Lark ใหม่ทั้งหมดตามกติกาใหม่ (ตรวจแล้ว: ไม่มีตารางอื่นอ้างถึงลูกค้า Lark นอกจากบรรทัดยอดขาย)
create extension if not exists pg_trgm with schema extensions;
create extension if not exists fuzzystrmatch with schema extensions;

alter table customers add column if not exists legacy_key text;
create unique index if not exists customers_legacy_key_uq on customers (legacy_key) where legacy_key is not null;
alter table legacy_sales_lines add column if not exists customer_match text;

create or replace function pos_phone_norm(p text) returns text language sql immutable as $$
  select case when n is null or n ~ '^(\d)\1+$' or n in ('0123456789', '1234567890', '0812345678', '0899999999') then null else n end
  from (select case
      when d is null then null
      when length(d) = 11 and d like '66%' then '0' || substr(d, 3)
      when length(d) = 9 and substr(d, 1, 1) in ('6', '8', '9') then '0' || d
      when length(d) >= 18 and d ~ '^0[689]' then substr(d, 1, 10)
      when length(d) >= 17 and d ~ '^0[1-57]' then substr(d, 1, 9)
      when length(d) < 9 then null
      else d end n
    from (select nullif(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '') d) x) y
$$;
reindex index customers_phone_norm_idx;

-- ชื่อสำหรับเทียบ: ตัวพิมพ์เล็ก · ตัดคำนำหน้า (คุณ/นาย/นาง/นางสาว/ดร./k./mr. ฯลฯ) · ตัดช่องว่าง/จุด/ขีด/วงเล็บ/ตัวเลข
create or replace function pos_name_key(p text) returns text language sql immutable as $$
  select nullif(regexp_replace(
           regexp_replace(lower(btrim(coalesce(p, ''))), '^(คุณ|คุน|k\.|k |khun|นาย|นางสาว|น\.ส\.|นส\.|นาง|ดร\.|mr\.?|mrs\.?|ms\.?|miss)\s*', ''),
           '[\s\.\-_,()\[\]/0-9]+', '', 'g'), '')
$$;

-- ชื่อสองชื่อเป็นคนเดียวกันไหม (สะกดต่าง/ชื่อเล่น/ชื่อหนึ่งอยู่ในอีกชื่อ)
create or replace function pos_name_similar(a text, b text) returns boolean language sql immutable set search_path = public, extensions as $$
  select a = b
      or (char_length(a) >= 3 and char_length(b) >= 3 and (position(a in b) > 0 or position(b in a) > 0))
      or similarity(a, b) >= 0.4
      or (greatest(char_length(a), char_length(b)) between 1 and 255 and 1 - levenshtein(left(a, 255), left(b, 255))::numeric / greatest(char_length(a), char_length(b)) >= 0.7)
$$;

-- เบอร์ใช้ร่วม: กลุ่มชื่อที่ต่างกันจริง ≥ 3 → reps = ชื่อตัวแทนของแต่ละคน
create table if not exists legacy_shared_phones (ph text primary key, people int not null, names int not null, reps text[] not null, updated_at timestamptz not null default now());
alter table legacy_shared_phones enable row level security;

create or replace function legacy_detect_shared_phones() returns int language plpgsql security definer set search_path = public, extensions as $$
declare r record; reps text[]; nm text; hit boolean; n int := 0;
begin
  delete from legacy_shared_phones;
  for r in
    select ph, array_agg(nk order by cnt desc) nks from (
      select pos_phone_norm(customer_phone) ph, pos_name_key(customer_name) nk, count(*) cnt
      from legacy_sales_lines where pos_phone_norm(customer_phone) is not null and pos_name_key(customer_name) is not null group by 1, 2
    ) x group by ph having count(*) >= 3
  loop
    reps := '{}';
    foreach nm in array r.nks loop
      hit := false;
      for i in 1 .. coalesce(array_length(reps, 1), 0) loop
        if pos_name_similar(nm, reps[i]) then hit := true; exit; end if;
      end loop;
      if not hit then reps := reps || nm; end if;
    end loop;
    if array_length(reps, 1) >= 3 then
      insert into legacy_shared_phones (ph, people, names, reps) values (r.ph, array_length(reps, 1), array_length(r.nks, 1), reps);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- ชื่อตัวแทนในเบอร์ใช้ร่วม (คนที่ชื่อคล้ายที่สุด) — ไม่พบ = ชื่อนั้นเอง
create or replace function legacy_shared_rep(p_ph text, p_nk text) returns text language plpgsql stable set search_path = public, extensions as $$
declare reps text[]; x text;
begin
  select s.reps into reps from legacy_shared_phones s where s.ph = p_ph;
  if reps is null then return p_nk; end if;
  foreach x in array reps loop if pos_name_similar(p_nk, x) then return x; end if; end loop;
  return p_nk;
end $$;

-- สร้าง/ผูกลูกค้าของบรรทัดในช่วงวันที่ (ทำซ้ำได้ ไม่สร้างซ้ำ)
create or replace function legacy_link_customers(p_from date, p_to date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_new int := 0; v_linked int := 0; v_name int := 0;
begin
  drop table if exists _lc;
  create temp table _lc on commit drop as
    select l.line_id, l.sale_date, l.branch_id, l.place_key,
           pos_phone_norm(l.customer_phone) ph, nullif(lower(btrim(l.customer_email)), '') em,
           nullif(btrim(l.customer_name), '') nm, pos_name_key(l.customer_name) nk, l.customer_email raw_email,
           false shared, null::text k
    from legacy_sales_lines l
    where l.sale_date between p_from and p_to and (l.customer_phone is not null or l.customer_email is not null or l.customer_name is not null);
  update _lc set shared = true where ph in (select ph from legacy_shared_phones);
  update _lc set k = case
      when ph is not null and not shared then ph
      when ph is not null and shared and nk is not null then ph || '|' || legacy_shared_rep(ph, nk)
      when ph is null and em is not null then 'em:' || em
    end;
  create index on _lc (k);

  -- ลูกค้าใหม่: 1 คีย์ = 1 คน · เบอร์ปกติที่มีลูกค้าเดิม (เช่นจาก POS) อยู่แล้ว → ใช้คนเดิม ไม่สร้างใหม่
  with keys as (
    select k, (array_agg(ph) filter (where ph is not null))[1] ph, bool_or(shared) shared,
           (array_agg(nm order by sale_date desc) filter (where nm is not null))[1] nm,
           (array_agg(raw_email order by sale_date desc) filter (where em is not null))[1] email,
           (array_agg(branch_id order by sale_date) filter (where branch_id is not null))[1] first_branch
    from _lc where k is not null group by k
  ), fresh as (
    select * from keys
    where not exists (select 1 from customers c where c.legacy_key = keys.k)
      and (keys.shared or keys.ph is null or not exists (select 1 from customers c where pos_phone_norm(c.phone) = keys.ph))
      and (keys.ph is not null or not exists (select 1 from customers c where lower(c.email) = substr(keys.k, 4)))
  ), ins as (
    insert into customers (name, phone, email, source, first_branch_id, note, legacy_key)
    select coalesce(nm, 'ลูกค้า Lark'), ph, email, 'lark', first_branch,
           case when shared then 'นำเข้าจากระบบเดิม (Lark) · เบอร์นี้ใช้ร่วมหลายคน — แยกลูกค้าตามชื่อ' else 'นำเข้าจากระบบเดิม (Lark)' end, k
    from fresh
    returning id
  ) select count(*) into v_new from ins;

  -- ผูกบรรทัด → ลูกค้า (คีย์ → เบอร์ (ไม่ใช้กับเบอร์ใช้ร่วม) → อีเมล)
  with m as (
    select lc.line_id, coalesce(
      (select c.id from customers c where c.legacy_key = lc.k limit 1),
      case when not lc.shared and lc.ph is not null then (select c.id from customers c where pos_phone_norm(c.phone) = lc.ph order by c.created_at limit 1) end,
      case when lc.ph is null and lc.em is not null then (select c.id from customers c where lower(c.email) = lc.em order by c.created_at limit 1) end) cid,
      case when lc.ph is not null then 'phone' else 'email' end how
    from _lc lc where lc.k is not null
  ), upd as (
    update legacy_sales_lines l set customer_id = m.cid, customer_match = m.how from m
    where l.line_id = m.line_id and m.cid is not null and (l.customer_id is distinct from m.cid or l.customer_match is distinct from m.how)
    returning 1
  ) select count(*) into v_linked from upd;

  -- บรรทัดที่มีแต่ชื่อ: ผูกเมื่อชื่อตรงกับลูกค้า "คนเดียว" ที่เคยซื้อร้านเดียวกัน (ชื่อสั้นเกิน 6 ตัวอักษรไม่ผูก — กำกวม)
  with cand as (
    select lc.line_id, lc.nk, lc.place_key from _lc lc
    where lc.k is null and lc.ph is null and lc.em is null and lc.nk is not null and char_length(lc.nk) >= 6
  ), known as (
    select pos_name_key(c.name) nk, l.place_key, c.id
    from customers c join legacy_sales_lines l on l.customer_id = c.id and l.customer_match in ('phone', 'email')
    where c.source = 'lark' and pos_name_key(c.name) in (select nk from cand)
    group by 1, 2, 3
  ), uniq as (
    select nk, place_key, (array_agg(id))[1] id from known group by 1, 2 having count(distinct id) = 1
  ), upd as (
    update legacy_sales_lines l set customer_id = u.id, customer_match = 'name'
    from cand join uniq u on u.nk = cand.nk and u.place_key is not distinct from cand.place_key
    where l.line_id = cand.line_id and l.customer_id is distinct from u.id
    returning 1
  ) select count(*) into v_name from upd;

  drop table if exists _lc;
  return json_build_object('new_customers', v_new, 'linked_lines', v_linked, 'name_matched', v_name);
end $$;

revoke all on function legacy_detect_shared_phones() from public, anon, authenticated;
revoke all on function legacy_link_customers(date, date) from public, anon, authenticated;
grant execute on function legacy_detect_shared_phones() to service_role;
grant execute on function legacy_link_customers(date, date) to service_role;

-- ── สร้างลูกค้า Lark ใหม่ตามกติกาใหม่ ──
update legacy_sales_lines set customer_id = null, customer_match = null where customer_id is not null;
delete from customers c where c.source = 'lark'
  and not exists (select 1 from orders o where o.customer_id = c.id) and not exists (select 1 from brand_wallets w where w.customer_id = c.id)
  and not exists (select 1 from loyalty_ledger l where l.customer_id = c.id) and not exists (select 1 from customer_tasks t where t.customer_id = c.id)
  and not exists (select 1 from coupon_redemptions r where r.customer_id = c.id) and not exists (select 1 from quotations q where q.customer_id = c.id)
  and not exists (select 1 from serials s where s.customer_id = c.id) and not exists (select 1 from pos_campaign_uses u where u.customer_id = c.id);
select legacy_detect_shared_phones();
select legacy_link_customers('2024-01-01', current_date);
refresh materialized view legacy_customer_agg;
