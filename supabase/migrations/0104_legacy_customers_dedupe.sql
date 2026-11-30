-- 0104: แก้ลูกค้าซ้ำจากการนำเข้า Lark — เดิมจัดกลุ่มลูกค้าใหม่ด้วย (เบอร์, อีเมล) ทำให้เบอร์เดียวกันที่บางบิลมีอีเมล/บางบิลไม่มี กลายเป็นหลายคน
--   1) แก้ฟังก์ชัน: 1 เบอร์ = 1 ลูกค้า (อีเมลเป็นคีย์เฉพาะเมื่อไม่มีเบอร์)
--   2) รวมลูกค้าที่เบอร์ซ้ำกัน (เบอร์ปกติแล้ว) เข้าคนที่สร้างก่อน · ย้ายทุกตารางที่อ้างถึง · เก็บอีเมลที่มี
create or replace function legacy_link_customers(p_from date, p_to date) returns json
language plpgsql security definer set search_path = public as $$
declare v_new int := 0; v_linked int := 0;
begin
  -- 1) คีย์ลูกค้าต่อบรรทัด (เรียกซ้ำใน transaction เดียวได้)
  drop table if exists _lc;
  create temp table _lc on commit drop as
    select l.line_id, l.sale_date, l.branch_id,
           pos_phone_norm(l.customer_phone) ph,
           nullif(lower(btrim(l.customer_email)), '') em,
           nullif(btrim(l.customer_name), '') nm, l.customer_phone raw_phone, l.customer_email raw_email
    from legacy_sales_lines l
    where l.sale_date between p_from and p_to and (l.customer_phone is not null or l.customer_email is not null);

  -- 2) ลูกค้าใหม่ (ยังไม่มีเบอร์/อีเมลนี้ในระบบ) — ชื่อล่าสุดที่พิมพ์ · สาขาแรกที่ซื้อ
  with keys as (
    select coalesce(ph, 'em:' || em) k, (array_agg(ph) filter (where ph is not null))[1] ph, case when bool_or(ph is not null) then null else max(em) end em,
           (array_agg(nm order by sale_date desc) filter (where nm is not null))[1] nm,
           (array_agg(raw_phone order by sale_date desc) filter (where ph is not null))[1] phone,
           (array_agg(raw_email order by sale_date desc) filter (where em is not null))[1] email,
           (array_agg(branch_id order by sale_date) filter (where branch_id is not null))[1] first_branch
    from _lc where ph is not null or em is not null group by 1
  ), fresh as (
    select k.* from keys k
    where not exists (select 1 from customers c where (k.ph is not null and pos_phone_norm(c.phone) = k.ph) or (k.ph is null and k.em is not null and lower(c.email) = k.em))
  ), ins as (
    insert into customers (name, phone, email, source, first_branch_id, note)
    select coalesce(nm, 'ลูกค้า Lark'), case when ph is not null then ph end, email, 'lark', first_branch, 'นำเข้าจากระบบเดิม (Lark)' from fresh
    returning id
  ) select count(*) into v_new from ins;

  -- 3) ผูกบรรทัด → ลูกค้า (เบอร์ก่อน แล้วอีเมล) · เลือกลูกค้าที่สร้างก่อนถ้ามีซ้ำ
  with m as (
    select lc.line_id, coalesce(
      (select c.id from customers c where lc.ph is not null and pos_phone_norm(c.phone) = lc.ph order by c.created_at limit 1),
      (select c.id from customers c where lc.em is not null and lower(c.email) = lc.em order by c.created_at limit 1)) cid
    from _lc lc
  ), upd as (
    update legacy_sales_lines l set customer_id = m.cid from m
    where l.line_id = m.line_id and m.cid is not null and l.customer_id is distinct from m.cid
    returning 1
  ) select count(*) into v_linked from upd;

  drop table if exists _lc;
  return json_build_object('new_customers', v_new, 'linked_lines', v_linked);
end $$;

do $$
declare r record; v_keep uuid; v_merged int := 0;
begin
  for r in
    select pos_phone_norm(phone) ph, array_agg(id order by created_at, id) ids
    from customers where phone is not null and pos_phone_norm(phone) is not null
    group by 1 having count(*) > 1 and bool_and(source = 'lark')
  loop
    v_keep := r.ids[1];
    update customers k set email = coalesce(k.email, (select c.email from customers c where c.id = any(r.ids[2:]) and c.email is not null limit 1)) where k.id = v_keep;
    update legacy_sales_lines   set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update orders               set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update brand_wallets        set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update loyalty_ledger       set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update coupon_redemptions   set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update customer_tasks       set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update pos_campaign_uses    set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update quotations           set customer_id = v_keep where customer_id = any(r.ids[2:]);
    update serials              set customer_id = v_keep where customer_id = any(r.ids[2:]);
    delete from customers where id = any(r.ids[2:]);
    v_merged := v_merged + array_length(r.ids, 1) - 1;
  end loop;
  raise notice 'merged % duplicate customers', v_merged;
end $$;
