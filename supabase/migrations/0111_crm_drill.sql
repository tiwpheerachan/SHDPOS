-- 0111: ภาพรวมลูกค้า + เจาะข้อมูลลูกค้าหลายชั้น (ใช้ฐานคำนวณเดียวกับ pos_crm_insights)
--   crm_build_facts   → ตารางชั่วคราว _crm_b (บิล) + _crm_f (ลูกค้า 1 แถว: ยอด/บิล/ซื้อครั้งแรก-ล่าสุด/กลุ่ม/ช่วง/แบรนด์/สาขา)
--   pos_crm_overview  → แท็บภาพรวม: KPI + เทียบช่วงก่อนหน้า (N วัน) + กลุ่ม + ช่วงซื้อล่าสุด + ระดับยอด + ยอดสูง/เริ่มห่าง + วันที่ข้อมูลล่าสุด
--   pos_crm_drill     → ตัวกรองหลายชั้น (jsonb) + แยกตามมิติถัดไป + รายชื่อ
create or replace function crm_build_facts(p_branches uuid[], p_branch uuid, p_brand uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  drop table if exists _crm_b, _crm_f;
  create temp table _crm_b on commit drop as
    select coalesce(l.place_key, '') || '|' || l.sale_date || '|' || coalesce(l.order_no, l.line_id) bk, min(l.sale_date) d,
           min(l.customer_id::text)::uuid cid, min(l.branch_id::text)::uuid branch_id, min(l.place_name) place,
           min(nullif(btrim(l.salesperson_name), '')) sp, sum(case when l.channel = 'event' then abs(l.amount) else l.amount end) amt,
           array_remove(array_agg(distinct l.brand_id), null) brands, 'lark'::text src
    from legacy_sales_lines l
    where not (l.channel <> 'event' and l.status = 'returned')
      and (p_branches is null or l.branch_id = any(p_branches)) and (p_branch is null or l.branch_id = p_branch) and (p_brand is null or l.brand_id = p_brand)
    group by 1;
  insert into _crm_b
    select o.id::text, (o.created_at at time zone 'Asia/Bangkok')::date, o.customer_id, o.branch_id, null, null, o.grand_total,
           array(select distinct p.brand_id from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id is not null), 'pos'
    from orders o
    where o.status not in ('voided', 'draft', 'refunded')
      and (p_branches is null or o.branch_id = any(p_branches)) and (p_branch is null or o.branch_id = p_branch)
      and (p_brand is null or exists (select 1 from order_items i join products p on p.id = i.product_id where i.order_id = o.id and p.brand_id = p_brand));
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
end $$;
revoke all on function crm_build_facts(uuid[], uuid, uuid) from public, anon, authenticated;

-- ── แท็บภาพรวม ──
create or replace function pos_crm_overview(p_branches uuid[] default null, p_branch uuid default null, p_brand uuid default null, p_days int default 30)
returns json language plpgsql volatile security definer set search_path = public as $$
declare out json; n int := greatest(7, least(coalesce(p_days, 30), 730)); c0 date := current_date - n; p0 date := current_date - 2 * n;
begin
  perform crm_build_facts(p_branches, p_branch, p_brand);
  select json_build_object(
    'days', n,
    'total', case when p_branches is null and p_branch is null and p_brand is null then (select count(*) from customers) else (select count(*) from _crm_f) end,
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
end $$;
revoke all on function pos_crm_overview(uuid[], uuid, uuid, int) from public, anon, authenticated;

-- ── เจาะข้อมูล ──
--   p_f: {"seg4","rfm","rec_band","spend_band","bills_band","cohort","corp","source","month","staff","brand":[uuid…],"branch":[uuid…],"new_days","active_days","returning_days","at_risk","repeat"}
--   p_by: seg4 | rfm | rec_band | spend_band | bills_band | cohort | corp | source | brand | branch | month | staff
create or replace function pos_crm_drill(p_branches uuid[] default null, p_branch uuid default null, p_brand uuid default null,
                                         p_f jsonb default '{}', p_by text default 'seg4', p_limit int default 200)
returns json language plpgsql volatile security definer set search_path = public as $$
declare out json; g json; v_f jsonb := coalesce(p_f, '{}');
begin
  perform crm_build_facts(p_branches, p_branch, p_brand);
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
end $$;
revoke all on function pos_crm_drill(uuid[], uuid, uuid, jsonb, text, int) from public, anon, authenticated;
