-- 0183 · รายงานขายประจำวัน + เป้ายอดขายรายสาขา + กำหนดคนกรอก/คนดูของแบบฟอร์ม  (ต่อจาก 0181 · เพิ่มอย่างเดียว ของเดิมไม่เปลี่ยน)
--   pos_forms.layout   'daily_sales' = ส่งแล้วแสดงเป็นใบ DAILY SALES REPORT (ดู web/src/lib/daily-report.ts)
--   pos_forms.access   {"fill":{"roles":[],"people":[]},"view":{…}} · ว่าง = ทุกคนที่มีสิทธิ์ในสาขา (ดู web/src/lib/form-access.ts)
--   pos_sales_targets  เป้ายอดขายของสาขารายเดือน
--   pos_daily_sales()  ยอดขายรายสาขา × วัน แยกหน้าร้าน (Walk-in) / ออนไลน์ (COL) · นิยามยอดเดียวกับ pos_traffic_sales
alter table pos_forms add column if not exists layout text not null default 'standard' check (layout in ('standard', 'daily_sales'));
alter table pos_forms add column if not exists access jsonb not null default '{}' check (jsonb_typeof(access) = 'object');

create table if not exists pos_sales_targets (
  branch_id uuid not null references branches(id),
  month date not null check (extract(day from month) = 1),
  amount numeric(14,2) not null check (amount > 0),
  updated_by uuid references employees(id), updated_at timestamptz not null default now(),
  primary key (branch_id, month)
);
create index if not exists pos_sales_targets_month on pos_sales_targets(month);

create or replace function public.pos_daily_sales(p_from date, p_to date, p_branches uuid[] default null, p_acl jsonb default null)
returns table (branch_id uuid, day date, online boolean, bills int, amount numeric)
language sql stable set search_path = public, pg_temp as $$
  with o as (
    select x.id, x.branch_id, x.grand_total, x.channel::text <> 'offline' onl, coalesce(x.sale_occurred_at, x.created_at) at time zone 'Asia/Bangkok' t
    from orders x
    where x.status::text in ('completed','partially_refunded')
      and (p_branches is null or x.branch_id = any(p_branches))
      and coalesce(x.sale_occurred_at, x.created_at) >= (p_from::timestamp at time zone 'Asia/Bangkok')
      and coalesce(x.sale_occurred_at, x.created_at) < ((p_to + 1)::timestamp at time zone 'Asia/Bangkok')
  ), v as (
    select o.branch_id, o.t, o.onl, o.grand_total amt from o where p_acl is null
    union all
    select o.branch_id, o.t, o.onl, o.grand_total * i.seen / nullif(i.total, 0)
    from o join lateral (
      select sum(oi.line_total) total, sum(oi.line_total) filter (where acl_ok(p_acl, p.brand_id, o.branch_id)) seen,
             bool_or(acl_ok(p_acl, p.brand_id, o.branch_id)) ok
      from order_items oi left join products p on p.id = oi.product_id where oi.order_id = o.id) i on i.ok
    where p_acl is not null
  ), l as ( -- บิลเดียวมีทั้งสองช่องทาง: นับบิลครั้งเดียว (ฝั่งหน้าร้าน) ยอดแยกตามแถว
    select l.branch_id, l.sale_date, coalesce(l.place_key, '') || '|' || l.bill_no bill, coalesce(l.order_source, '') ilike 'online%' onl, sum(l.amount) amt
    from legacy_lines_norm(p_from, p_to, p_branches) l
    where l.branch_id is not null and not l.ret and not l.ev and acl_ok(p_acl, l.brand_id, l.branch_id)
    group by 1, 2, 3, 4
  ), l1 as (select l.*, row_number() over (partition by l.branch_id, l.sale_date, l.bill order by l.onl) k from l)
  select v.branch_id, v.t::date, v.onl, count(*)::int, round(coalesce(sum(v.amt), 0), 2) from v group by 1, 2, 3
  union all
  select l1.branch_id, l1.sale_date, l1.onl, (count(*) filter (where l1.k = 1))::int, round(coalesce(sum(l1.amt), 0), 2) from l1 group by 1, 2, 3
$$;

alter table pos_sales_targets enable row level security;
revoke all on pos_sales_targets from anon, authenticated;
grant all on pos_sales_targets to service_role;
revoke all on function public.pos_daily_sales(date, date, uuid[], jsonb) from public, anon, authenticated;
grant execute on function public.pos_daily_sales(date, date, uuid[], jsonb) to service_role;
