-- 0109: จับคู่ลูกค้าเข้มขึ้น (จากการตรวจผลรอบ 0108)
--   • เบอร์ต้องเป็นเบอร์ไทยจริง (ขึ้นต้น 0, 9–10 หลัก) — เดิมรับบาร์โค้ดสินค้า 13 หลักที่พิมพ์ลงช่องเบอร์เป็นลูกค้า
--   • ช่องเบอร์ว่างแต่มีเบอร์อยู่ในช่องชื่อ (เช่น "วรัญญา 0898966195") → ใช้เบอร์นั้น
--   • ชื่อกลาง ๆ (ลูกค้า / walk-in / ไม่ระบุ / ทั่วไป / guest / customer ฯลฯ) ไม่ใช้จับคู่และไม่ใช้แยกเบอร์ใช้ร่วม
create or replace function pos_phone_norm(p text) returns text language sql immutable as $$
  select case when n is null or n !~ '^0\d{8,9}$' or n ~ '^0(\d)\1+$' or n in ('0123456789', '0812345678', '0899999999', '0999999999') then null else n end
  from (select case
      when d is null then null
      when length(d) = 11 and d like '66%' then '0' || substr(d, 3)
      when length(d) = 9 and substr(d, 1, 1) in ('6', '8', '9') then '0' || d
      when length(d) >= 18 and d ~ '^0[689]' then substr(d, 1, 10)
      when length(d) >= 17 and d ~ '^0[1-57]' then substr(d, 1, 9)
      else d end n
    from (select nullif(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '') d) x) y
$$;
reindex index customers_phone_norm_idx;

create or replace function pos_name_key(p text) returns text language sql immutable as $$
  select case when k is null or k ~ '^(ลูกค้า|walk.?in|walkin|customer|guest|ไม่ระบุ|ไม่มี|ทั่วไป|test|xxx|na$|n/a|none|unknown|ผู้ชาย|ผู้หญิง|หน้าร้าน)' or char_length(k) < 2 then null else k end
  from (select nullif(regexp_replace(
           regexp_replace(lower(btrim(coalesce(p, ''))), '^(คุณ|คุน|k\.|k |khun|นาย|นางสาว|น\.ส\.|นส\.|นาง|ดร\.|mr\.?|mrs\.?|ms\.?|miss)\s*', ''),
           '[\s\.\-_,()\[\]/0-9]+', '', 'g'), '') k) x
$$;

-- เบอร์ของบรรทัด: ช่องเบอร์ก่อน ไม่มีแล้วค่อยหาในช่องชื่อ
create or replace function legacy_line_phone(p_phone text, p_name text) returns text language sql immutable as $$
  select coalesce(pos_phone_norm(p_phone), pos_phone_norm(substring(regexp_replace(coalesce(p_name, ''), '[\s\-]', '', 'g') from '0[0-9]{8,9}')))
$$;

create or replace function legacy_detect_shared_phones() returns int language plpgsql security definer set search_path = public, extensions as $$
declare r record; reps text[]; nm text; hit boolean; n int := 0;
begin
  delete from legacy_shared_phones;
  for r in
    select ph, array_agg(nk order by cnt desc) nks from (
      select legacy_line_phone(customer_phone, customer_name) ph, pos_name_key(customer_name) nk, count(*) cnt
      from legacy_sales_lines where legacy_line_phone(customer_phone, customer_name) is not null and pos_name_key(customer_name) is not null group by 1, 2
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


-- สร้าง/ผูกลูกค้าของบรรทัดในช่วงวันที่ (ทำซ้ำได้ ไม่สร้างซ้ำ)
create or replace function legacy_link_customers(p_from date, p_to date) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_new int := 0; v_linked int := 0; v_name int := 0;
begin
  drop table if exists _lc;
  create temp table _lc on commit drop as
    select l.line_id, l.sale_date, l.branch_id, l.place_key,
           legacy_line_phone(l.customer_phone, l.customer_name) ph, nullif(lower(btrim(l.customer_email)), '') em,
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


-- ── สร้างลูกค้า Lark ใหม่ตามกติกาเข้ม ──
update legacy_sales_lines set customer_id = null, customer_match = null where customer_id is not null;
delete from customers c where c.source = 'lark'
  and not exists (select 1 from orders o where o.customer_id = c.id) and not exists (select 1 from brand_wallets w where w.customer_id = c.id)
  and not exists (select 1 from loyalty_ledger l where l.customer_id = c.id) and not exists (select 1 from customer_tasks t where t.customer_id = c.id)
  and not exists (select 1 from coupon_redemptions r where r.customer_id = c.id) and not exists (select 1 from quotations q where q.customer_id = c.id)
  and not exists (select 1 from serials s where s.customer_id = c.id) and not exists (select 1 from pos_campaign_uses u where u.customer_id = c.id);
select legacy_detect_shared_phones();
select legacy_link_customers('2024-01-01', current_date);
refresh materialized view legacy_customer_agg;
