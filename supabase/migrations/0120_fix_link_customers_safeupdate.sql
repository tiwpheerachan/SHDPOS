-- 0120 แก้ legacy_link_customers: UPDATE ตารางชั่วคราวไม่มี WHERE → ถูก pg_safeupdate บล็อกเมื่อเรียกผ่าน API
--   อาการ: ตัวดึงยอด Lark ล้มที่ขั้นผูกลูกค้าตั้งแต่ 30 พ.ย. 2569 (ยอดขายยังเข้า แต่บิลใหม่ไม่ผูกลูกค้า)
CREATE OR REPLACE FUNCTION public.legacy_link_customers(p_from date, p_to date)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
    end
  where true; -- pg_safeupdate (PostgREST) ไม่ยอม UPDATE ที่ไม่มี WHERE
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
end $function$;

-- กันไว้: ลบทั้งตารางก็ต้องมี WHERE เมื่อถูกเรียกผ่าน API
CREATE OR REPLACE FUNCTION public.legacy_detect_shared_phones()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r record; reps text[]; nm text; hit boolean; n int := 0;
begin
  delete from legacy_shared_phones where true;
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
end $function$;
