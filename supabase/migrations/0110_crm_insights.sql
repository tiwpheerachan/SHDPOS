-- 0110: วิเคราะห์ CRM จากบิลทั้งหมด (POS + Lark) — แท็บ "วิเคราะห์ CRM" หน้าลูกค้า
--   RFM 7 กลุ่ม (พร้อมสิ่งที่ควรทำ) · กลุ่มลูกค้าตามเดือนที่ซื้อครั้งแรก (cohort) · ระยะเวลาถึงการซื้อครั้งที่ 2
--   ลูกค้าซื้อข้ามแบรนด์ · ลูกค้าใหม่รายเดือน · นิติบุคคล vs บุคคล · อัตราเก็บข้อมูลลูกค้ารายสาขา/พนักงาน (90 วัน)
--   รายชื่อพร้อมใช้งาน: ลูกค้ามูลค่าสูงที่หายไป (win-back) · ซื้อครั้งเดียวที่ควรชวนซื้อครั้งที่ 2 · ลูกค้านิติบุคคลยอดสูง
--   ตัวกรอง: สาขาที่ผู้ใช้เห็นได้ · สาขา · แบรนด์ (คิดจากบิลที่ตรงตัวกรอง)
create or replace function pos_crm_insights(p_branches uuid[] default null, p_branch uuid default null, p_brand uuid default null)
returns json language plpgsql volatile security definer set search_path = public as $$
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
      and (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand)
    group by 1;
  insert into _b
    select o.id::text, (o.created_at at time zone 'Asia/Bangkok')::date, o.customer_id, o.branch_id, null, null, o.grand_total,
           array(select distinct p.brand_id from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id is not null)
    from orders o
    where o.status not in ('voided', 'draft', 'refunded')
      and (p_branches is null or o.branch_id = any(p_branches)) and (p_branch is null or o.branch_id = p_branch)
      and (p_brand is null or exists (select 1 from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id = p_brand));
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
end $$;
revoke all on function pos_crm_insights(uuid[], uuid, uuid) from public, anon, authenticated;

-- รายชื่อลูกค้าตามกลุ่ม RFM (ปุ่ม "ดูรายชื่อ/สร้างงานติดตาม" จากการ์ดกลุ่ม) — กติกาเดียวกับ pos_crm_insights
create or replace function pos_crm_segment_members(p_segment text, p_branches uuid[] default null, p_limit int default 500)
returns json language sql stable security definer set search_path = public as $$
with lb as (
  select * from (
    select coalesce(l.place_key, '') || '|' || l.sale_date || '|' || coalesce(l.order_no, l.line_id) bk,
           min(l.customer_id::text)::uuid cid, min(l.sale_date) d,
           sum(case when l.channel = 'event' then abs(l.amount) else l.amount end) amt, min(l.branch_id::text)::uuid branch_id
    from legacy_sales_lines l
    where not (l.channel <> 'event' and l.status = 'returned') and (p_branches is null or l.branch_id = any(p_branches))
    group by 1) z where cid is not null
), pb as (
  select o.id::text bk, o.customer_id cid, (o.created_at at time zone 'Asia/Bangkok')::date d, o.grand_total amt, o.branch_id from orders o
  where o.customer_id is not null and o.status not in ('voided', 'draft', 'refunded') and (p_branches is null or o.branch_id = any(p_branches))
), cs as (
  select cid, count(*) bills, sum(amt) spend, current_date - max(d) rec, (array_agg(branch_id order by d desc) filter (where branch_id is not null))[1] last_branch
  from (select * from lb union all select * from pb) x group by cid
), seg as (
  select cs.*, case
      when rec <= 90 and bills >= 2 then 'champions' when rec <= 90 then 'new_recent'
      when rec <= 365 and bills >= 2 then 'need_care' when bills = 1 and spend >= 20000 then 'big_once'
      when rec <= 365 then 'dormant' when bills >= 2 then 'cant_lose' else 'lost' end segment
  from cs
)
select json_build_object('total', (select count(*) from seg where segment = p_segment),
  'rows', coalesce((select json_agg(x) from (
     select s.cid id, c.name, c.phone, round(s.spend) spend, s.bills, s.rec, s.last_branch branch_id
     from seg s join customers c on c.id = s.cid where s.segment = p_segment order by s.spend desc limit greatest(1, least(p_limit, 5000))) x), '[]'))
$$;
revoke all on function pos_crm_segment_members(text, uuid[], int) from public, anon, authenticated;
