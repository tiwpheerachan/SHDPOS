-- 0112: สิทธิ์รายแบรนด์ (คน × แบรนด์ × ฟีเจอร์) — บังคับที่ฐานข้อมูล
--   employees.brand_access (ดู web/src/lib/sso/access.ts) · share_links.access = สิทธิ์ของผู้แชร์ ณ ตอนสร้างลิงก์ (ลิงก์สดใช้ค่านี้)
--   acl_ok(acl, brand, branch): null = ไม่จำกัด · {"pairs":[{"b":uuid,"r":"all"|[uuid]}],"nb":"all"|"none"|[uuid]}
--   ยอด Lark (compact/daily) · CRM (facts/overview/drill/insights) · รายชื่อลูกค้า (acl) รับ p_acl แล้วกรองทุกแถว
alter table employees add column if not exists brand_access jsonb not null default '{}'::jsonb;
alter table share_links add column if not exists access jsonb;

create or replace function acl_ok(p_acl jsonb, p_brand uuid, p_branch uuid) returns boolean
language sql immutable parallel safe as $$
  select p_acl is null or (
    case when p_brand is null then
      case when jsonb_typeof(p_acl->'nb') = 'array' then p_branch is not null and (p_acl->'nb') ? p_branch::text
           else coalesce(p_acl->>'nb', 'none') = 'all' end
    else exists (select 1 from jsonb_array_elements(coalesce(p_acl->'pairs', '[]'::jsonb)) e
                 where e->>'b' = p_brand::text
                   and (e->>'r' = 'all' or (jsonb_typeof(e->'r') = 'array' and p_branch is not null and (e->'r') ? p_branch::text)))
    end)
$$;

drop function if exists legacy_sales_compact(date, date, uuid[]);
CREATE OR REPLACE FUNCTION public.legacy_sales_compact(p_from date, p_to date, p_branches uuid[] DEFAULT NULL::uuid[], p_acl jsonb DEFAULT NULL::jsonb)
 RETURNS json
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with n as (select * from (select * from legacy_lines_norm(p_from, p_to, p_branches) x0 where acl_ok(p_acl, x0.brand_id, x0.branch_id))),
  sk as (select sku_key, min(sku_name) nm, min(product_id::text) pid, min(brand_id::text) bid, row_number() over (order by sku_key) - 1 i from n group by sku_key),
  py as (select pay, row_number() over (order by pay) - 1 i from (select distinct coalesce(pay, '') pay from n) x),
  pe as (select n.person_key, coalesce(m.sample_name, min(n.person_name)) nm, m.employee_id::text eid, row_number() over (order by n.person_key) - 1 i
         from n left join dv_salesperson_map m on m.name_key = n.person_key where n.person_key is not null group by n.person_key, m.sample_name, m.employee_id),
  st as (select sale_type, row_number() over (order by sale_type) - 1 i from (select distinct sale_type from n where sale_type is not null) x),
  li as (
    select n.*, sk.i si, py.i pi, coalesce(pe.i, -1) pei, coalesce(st.i, -1) sti
    from n join sk using (sku_key) join py on py.pay = coalesce(n.pay, '')
    left join pe on pe.person_key = n.person_key left join st on st.sale_type = n.sale_type
  ),
  bl as (
    select coalesce(branch_id::text, 'lark:' || coalesce(place_key, 'unknown')) br, sale_date, bill_no, ret, bool_or(ev) ev, place_key,
           json_agg(json_build_array(si, qty, unit_price, discount, amount, pi, pei, sti) order by line_id) items,
           min(order_source) osrc, min(edc_bank) edc, min(payment_bank) pbank,
           min(customer_id::text) cid, min(customer_name) cname, min(customer_phone) cphone
    from li group by coalesce(branch_id::text, 'lark:' || coalesce(place_key, 'unknown')), place_key, sale_date, bill_no, ret
  )
  select json_build_object(
    'skus', coalesce((select json_agg(json_build_array(sku_key, nm, pid, bid) order by i) from sk), '[]'),
    'pays', coalesce((select json_agg(pay order by i) from py), '[]'),
    'persons', coalesce((select json_agg(json_build_array(person_key, nm, eid) order by i) from pe), '[]'),
    'stypes', coalesce((select json_agg(sale_type order by i) from st), '[]'),
    'places', coalesce((select json_object_agg(place_key, json_build_array(nm, ev)) from (select place_key, min(place_name) nm, bool_or(ev) ev from n where branch_id is null and place_key is not null group by place_key) p), '{}'),
    'bills', coalesce((select json_agg(json_build_array(br, sale_date, bill_no, case when ret then 1 else 0 end, case when ev then 1 else 0 end, items, coalesce(place_key, 'unknown'), osrc, edc, pbank, cid, cname, cphone) order by sale_date desc, bill_no) from bl), '[]')
  )
$function$;
revoke all on function legacy_sales_compact(date, date, uuid[], jsonb) from public, anon, authenticated;
grant execute on function legacy_sales_compact(date, date, uuid[], jsonb) to service_role;

drop function if exists legacy_sales_daily(date, date, uuid[]);
CREATE OR REPLACE FUNCTION public.legacy_sales_daily(p_from date, p_to date, p_branches uuid[] DEFAULT NULL::uuid[], p_acl jsonb DEFAULT NULL::jsonb)
 RETURNS json
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select coalesce(json_agg(json_build_array(br, sale_date, ev, bills, amt)), '[]') from (
    select coalesce(branch_id::text, 'lark:' || coalesce(place_key, 'unknown')) br, sale_date, case when ev then 1 else 0 end ev,
           count(distinct place_key || '|' || bill_no) bills, sum(amount) amt
    from (select * from legacy_lines_norm(p_from, p_to, p_branches) x0 where acl_ok(p_acl, x0.brand_id, x0.branch_id)) where not ret group by 1, 2, 3) d
$function$;
revoke all on function legacy_sales_daily(date, date, uuid[], jsonb) from public, anon, authenticated;
grant execute on function legacy_sales_daily(date, date, uuid[], jsonb) to service_role;

drop function if exists crm_build_facts(uuid[], uuid, uuid);
CREATE OR REPLACE FUNCTION public.crm_build_facts(p_branches uuid[], p_branch uuid, p_brand uuid, p_acl jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  drop table if exists _crm_b, _crm_f;
  create temp table _crm_b on commit drop as
    select coalesce(l.place_key, '') || '|' || l.sale_date || '|' || coalesce(l.order_no, l.line_id) bk, min(l.sale_date) d,
           min(l.customer_id::text)::uuid cid, min(l.branch_id::text)::uuid branch_id, min(l.place_name) place,
           min(nullif(btrim(l.salesperson_name), '')) sp, sum(case when l.channel = 'event' then abs(l.amount) else l.amount end) amt,
           array_remove(array_agg(distinct l.brand_id), null) brands, 'lark'::text src
    from legacy_sales_lines l
    where not (l.channel <> 'event' and l.status = 'returned')
      and (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand) and acl_ok(p_acl, l.brand_id, l.branch_id)
    group by 1;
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
  analyze _crm_b; analyze _crm_f;
end $function$;
revoke all on function crm_build_facts(uuid[], uuid, uuid, jsonb) from public, anon, authenticated;

drop function if exists pos_crm_overview(uuid[], uuid, uuid, integer);
CREATE OR REPLACE FUNCTION public.pos_crm_overview(p_branches uuid[] DEFAULT NULL::uuid[], p_branch uuid DEFAULT NULL::uuid, p_brand uuid DEFAULT NULL::uuid, p_days integer DEFAULT 30, p_acl jsonb DEFAULT NULL::jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare out json; n int := greatest(7, least(coalesce(p_days, 30), 730)); c0 date := current_date - n; p0 date := current_date - 2 * n;
begin
  perform crm_build_facts(p_branches, p_branch, p_brand, p_acl);
  select json_build_object(
    'days', n,
    'total', case when p_branches is null and p_branch is null and p_brand is null and p_acl is null then (select count(*) from customers) else (select count(*) from _crm_f) end,
    'buyers', (select count(*) from _crm_f), 'repeat', (select count(*) from _crm_f where bills >= 2),
    'spend', (select coalesce(sum(spend), 0) from _crm_f), 'avg_orders', (select coalesce(avg(bills), 0) from _crm_f),
    'top20_share', (select case when sum(spend) > 0 then sum(spend) filter (where rk <= greatest(1, ceil(cnt * 0.2))) / sum(spend) end
                    from (select spend, row_number() over (order by spend desc) rk, count(*) over () cnt from _crm_f) z),
    'points', (select coalesce(sum(c.points), 0) from customers c join _crm_f f on f.cid = c.id),
    'credit', (select coalesce(sum(c.store_credit), 0) from customers c join _crm_f f on f.cid = c.id),
    'segments', (select json_object_agg(seg4, k) from (select seg4, count(*) k from _crm_f group by 1) z),
    'recency', (select json_agg(coalesce(k, 0) order by g) from generate_series(0, 4) g left join (select rec_band, count(*) k from _crm_f group by 1) z on z.rec_band = g),
    'spend_bands', (select json_agg(json_build_object('n', coalesce(k, 0), 'sum', coalesce(s, 0)) order by g) from generate_series(0, 4) g
                    left join (select spend_band, count(*) k, sum(spend) s from _crm_f group by 1) z on z.spend_band = g),
    'top', (select coalesce(json_agg(x), '[]') from (select cid id, name, bills orders, round(spend) spend, rec recency, seg4 segment from _crm_f order by spend desc limit 8) x),
    'at_risk', (select coalesce(json_agg(x), '[]') from (select cid id, name, bills orders, round(spend) spend, rec recency, seg4 segment from _crm_f where bills >= 2 and rec between 60 and 180 order by spend desc limit 6) x),
    'period', (select json_build_object(
        'cur', json_build_object('new', (select count(*) from _crm_f where first_d > c0),
                                 'active', count(distinct cid) filter (where d > c0 and cid is not null),
                                 'returning', count(distinct cid) filter (where d > c0 and cid is not null and fd <= c0),
                                 'spend', coalesce(sum(amt) filter (where d > c0 and cid is not null), 0),
                                 'bills', count(*) filter (where d > c0), 'linked', count(*) filter (where d > c0 and cid is not null)),
        'prev', json_build_object('new', (select count(*) from _crm_f where first_d > p0 and first_d <= c0),
                                 'active', count(distinct cid) filter (where d > p0 and d <= c0 and cid is not null),
                                 'returning', count(distinct cid) filter (where d > p0 and d <= c0 and cid is not null and fd <= p0),
                                 'spend', coalesce(sum(amt) filter (where d > p0 and d <= c0 and cid is not null), 0),
                                 'bills', count(*) filter (where d > p0 and d <= c0), 'linked', count(*) filter (where d > p0 and d <= c0 and cid is not null)))
       from (select b.d, b.cid, b.amt, f.first_d fd from _crm_b b left join _crm_f f on f.cid = b.cid where b.d > p0) z),
    'fresh', json_build_object('lark', (select max(d) from _crm_b where src = 'lark'), 'pos', (select max(d) from _crm_b where src = 'pos'))
  ) into out;
  return out;
end $function$;
revoke all on function pos_crm_overview(uuid[], uuid, uuid, integer, jsonb) from public, anon, authenticated;

drop function if exists pos_crm_drill(uuid[], uuid, uuid, jsonb, text, integer);
CREATE OR REPLACE FUNCTION public.pos_crm_drill(p_branches uuid[] DEFAULT NULL::uuid[], p_branch uuid DEFAULT NULL::uuid, p_brand uuid DEFAULT NULL::uuid, p_f jsonb DEFAULT '{}'::jsonb, p_by text DEFAULT 'seg4'::text, p_limit integer DEFAULT 200, p_acl jsonb DEFAULT NULL::jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare out json; g json; v_f jsonb := coalesce(p_f, '{}');
begin
  perform crm_build_facts(p_branches, p_branch, p_brand, p_acl);
  drop table if exists _crm_s;
  create temp table _crm_s on commit drop as
    select x.* from _crm_f x
    where (v_f->>'seg4' is null or x.seg4 = v_f->>'seg4')
      and (v_f->>'rfm' is null or x.rfm = v_f->>'rfm')
      and (v_f->>'rec_band' is null or x.rec_band = (v_f->>'rec_band')::int)
      and (v_f->>'spend_band' is null or x.spend_band = (v_f->>'spend_band')::int)
      and (v_f->>'bills_band' is null or x.bills_band = v_f->>'bills_band')
      and (v_f->>'cohort' is null or x.cohort = v_f->>'cohort')
      and (v_f->>'corp' is null or x.corp = (v_f->>'corp')::boolean)
      and (v_f->>'source' is null or x.source = v_f->>'source')
      and (v_f->>'new_days' is null or x.first_d > current_date - (v_f->>'new_days')::int)
      and (v_f->>'active_days' is null or x.last_d > current_date - (v_f->>'active_days')::int)
      and (v_f->>'returning_days' is null or (x.last_d > current_date - (v_f->>'returning_days')::int and x.first_d <= current_date - (v_f->>'returning_days')::int))
      and (v_f->>'at_risk' is null or (x.bills >= 2 and x.rec between 60 and 180))
      and (v_f->>'repeat' is null or x.bills >= 2)
      and (v_f->>'gap_band' is null or x.gap_band = (v_f->>'gap_band')::int)
      and (v_f->'brand' is null or x.brands @> array(select jsonb_array_elements_text(v_f->'brand'))::uuid[])
      and (v_f->'branch' is null or x.branches @> array(select jsonb_array_elements_text(v_f->'branch'))::uuid[])
      and (v_f->>'month' is null or exists (select 1 from _crm_b b where b.cid = x.cid and to_char(b.d, 'YYYY-MM') = v_f->>'month'))
      and (v_f->>'staff' is null or exists (select 1 from _crm_b b where b.cid = x.cid and b.sp = v_f->>'staff'));

  if p_by in ('seg4', 'rfm', 'rec_band', 'spend_band', 'bills_band', 'cohort', 'corp', 'source') then
    execute format('select coalesce(json_agg(z order by z.spend desc), ''[]'') from (select %1$I::text k, %1$I::text label, count(*) n, round(sum(spend)) spend, sum(bills) bills from _crm_s group by 1) z', p_by) into g;
  elsif p_by = 'brand' then
    select coalesce(json_agg(z order by z.spend desc), '[]') into g from (
      select br::text k, coalesce(bd.name, '—') label, count(distinct b.cid) n, round(sum(b.amt)) spend, count(*) bills
      from _crm_b b join _crm_s s on s.cid = b.cid, unnest(b.brands) br left join brands bd on bd.id = br group by 1, 2 limit 40) z;
  elsif p_by = 'branch' then
    select coalesce(json_agg(z order by z.spend desc), '[]') into g from (
      select b.branch_id::text k, coalesce(br.name_th, br.name, min(b.place), '—') label, count(distinct b.cid) n, round(sum(b.amt)) spend, count(*) bills
      from _crm_b b join _crm_s s on s.cid = b.cid left join branches br on br.id = b.branch_id group by b.branch_id, br.name_th, br.name order by 4 desc limit 40) z;
  elsif p_by = 'month' then
    select coalesce(json_agg(z order by z.k), '[]') into g from (
      select to_char(b.d, 'YYYY-MM') k, to_char(b.d, 'YYYY-MM') label, count(distinct b.cid) n, round(sum(b.amt)) spend, count(*) bills
      from _crm_b b join _crm_s s on s.cid = b.cid where b.d >= (date_trunc('month', current_date) - interval '23 months')::date group by 1) z;
  elsif p_by = 'staff' then
    select coalesce(json_agg(z order by z.spend desc), '[]') into g from (
      select b.sp k, b.sp label, count(distinct b.cid) n, round(sum(b.amt)) spend, count(*) bills
      from _crm_b b join _crm_s s on s.cid = b.cid where b.sp is not null group by 1 order by 4 desc limit 40) z;
  else
    raise exception 'bad dimension %', p_by;
  end if;

  select json_build_object(
    'all', (select count(*) from _crm_f), 'n', count(*), 'spend', coalesce(round(sum(spend)), 0), 'bills', coalesce(sum(bills), 0),
    'repeat', count(*) filter (where bills >= 2), 'corp', count(*) filter (where corp),
    'avg_rec', round(avg(rec)), 'active90', count(*) filter (where rec <= 90),
    'groups', g,
    'people', (select coalesce(json_agg(x), '[]') from (
        select cid id, name, phone, round(spend) spend, bills, rec, seg4, rfm, first_d from _crm_s order by spend desc limit greatest(1, least(coalesce(p_limit, 200), 5000))) x)
  ) into out from _crm_s;
  return out;
end $function$;
revoke all on function pos_crm_drill(uuid[], uuid, uuid, jsonb, text, integer, jsonb) from public, anon, authenticated;

drop function if exists pos_crm_insights(uuid[], uuid, uuid);
CREATE OR REPLACE FUNCTION public.pos_crm_insights(p_branches uuid[] DEFAULT NULL::uuid[], p_branch uuid DEFAULT NULL::uuid, p_brand uuid DEFAULT NULL::uuid, p_acl jsonb DEFAULT NULL::jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare out json;
begin
  -- คำนวณเป็นขั้น ๆ ด้วยตารางชั่วคราว (เขียนเป็นคำสั่งเดียวแล้วตัววางแผนคิดช้ามาก)
  drop table if exists _b, _cb, _cs, _seg, _cbr, _topb, _coh, _pm, _ret, _ord;
  create temp table _b on commit drop as
    select coalesce(l.place_key, '') || '|' || l.sale_date || '|' || coalesce(l.order_no, l.line_id) bk, min(l.sale_date) d,
           min(l.customer_id::text)::uuid cid,
           min(l.branch_id::text)::uuid branch_id, min(l.place_name) place, min(nullif(btrim(l.salesperson_name), '')) sp,
           sum(case when l.channel = 'event' then abs(l.amount) else l.amount end) amt, array_remove(array_agg(distinct l.brand_id), null) brands
    from legacy_sales_lines l
    where not (l.channel <> 'event' and l.status = 'returned')
      and (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand) and acl_ok(p_acl, l.brand_id, l.branch_id)
    group by 1;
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
revoke all on function pos_crm_insights(uuid[], uuid, uuid, jsonb) from public, anon, authenticated;

drop function if exists pos_crm_segment_members(text, uuid[], integer); -- ไม่ใช้แล้ว (หน้าต่างเจาะข้อมูลแทน)

create or replace function pos_customer_page_acl(p_q text, p_acl jsonb, p_seg text default null, p_recency text default null,
  p_sort text default 'spend', p_offset int default 0, p_limit int default 100)
returns json language plpgsql volatile security definer set search_path = public as $$
declare out json;
begin
  perform crm_build_facts(null, null, null, p_acl);
  with s as (
    select c.id, c.name, c.phone, c.email, c.member_code, coalesce(c.points, 0)::numeric points, coalesce(c.store_credit, 0)::numeric store_credit, c.tier, c.source,
           f.bills orders, f.spend, (f.last_d::text || 'T12:00:00+07:00')::timestamptz last_at, f.brands brand_ids, f.rec recency, f.seg4 segment
    from _crm_f f join customers c on c.id = f.cid
    where p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%' or c.member_code ilike '%' || p_q || '%' or c.email ilike '%' || p_q || '%'
  ), f as (
    select * from s
    where (p_seg is null or p_seg = 'all' or s.segment = p_seg)
      and (p_recency is null or p_recency = 'all' or (p_recency = '30' and s.recency <= 30) or (p_recency = '90' and s.recency <= 90)
           or (p_recency = 'stale' and s.recency > 180) or (p_recency = 'never' and s.recency is null))
  ), pg as (
    select f.*, (select coalesce(array_agg(b.name order by b.name), '{}') from brands b where b.id = any(f.brand_ids)) brand_names from f
    order by case when p_sort = 'name' then f.name end asc, case when p_sort = 'recent' then coalesce(f.recency, 1000000) end asc,
             case when p_sort = 'orders' then f.orders end desc, case when p_sort = 'points' then f.points end desc, f.spend desc, f.id
    offset greatest(0, coalesce(p_offset, 0)) limit greatest(1, least(coalesce(p_limit, 100), 100000))
  )
  select json_build_object('total', (select count(*) from f), 'all', (select count(*) from s),
    'segments', (select json_object_agg(segment, n) from (select segment, count(*) n from s group by 1) x),
    'rows', coalesce((select json_agg(pg) from pg), '[]'::json)) into out;
  return out;
end $$;
revoke all on function pos_customer_page_acl(text, jsonb, text, text, text, int, int) from public, anon, authenticated;
