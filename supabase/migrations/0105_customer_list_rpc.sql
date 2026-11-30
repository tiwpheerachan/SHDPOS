-- 0105: รายชื่อลูกค้า กรองในฐานข้อมูลครั้งเดียว (ค้นหา · สาขาที่เห็นได้ · สาขา · แบรนด์ ทั้ง POS + Lark)
--   เดิมดึง customer_id ทีละบรรทัดมากรองในเว็บ → ติดเพดาน 1,000 แถวของ PostgREST และ URL ยาวเกินเมื่อลูกค้าหลายหมื่น
--   คืนค่าเป็น json ก้อนเดียว (ไม่ติดเพดานจำนวนแถว)
create index if not exists orders_customer_idx on orders (customer_id) where customer_id is not null;
create index if not exists legacy_sales_lines_customer_branch_idx on legacy_sales_lines (customer_id, branch_id) where customer_id is not null;
create index if not exists legacy_sales_lines_customer_brand_idx on legacy_sales_lines (customer_id, brand_id) where customer_id is not null;

create or replace function pos_customer_list(p_q text default null, p_branches uuid[] default null, p_branch uuid default null, p_brand uuid default null, p_limit int default 80)
returns json language sql stable security definer set search_path = public as $$
  with hit as (
    select c.* from customers c
    where (p_q is null or p_q = '' or c.name ilike '%' || p_q || '%' or c.phone ilike '%' || p_q || '%' or c.member_code ilike '%' || p_q || '%' or c.email ilike '%' || p_q || '%')
      and (p_branches is null or c.first_branch_id = any(p_branches)
           or exists (select 1 from orders o where o.customer_id = c.id and o.branch_id = any(p_branches))
           or exists (select 1 from legacy_sales_lines l where l.customer_id = c.id and l.branch_id = any(p_branches)))
      and (p_branch is null or c.first_branch_id = p_branch
           or exists (select 1 from orders o where o.customer_id = c.id and o.branch_id = p_branch)
           or exists (select 1 from legacy_sales_lines l where l.customer_id = c.id and l.branch_id = p_branch))
      and (p_brand is null
           or exists (select 1 from legacy_sales_lines l where l.customer_id = c.id and l.brand_id = p_brand)
           or exists (select 1 from orders o join order_items i on i.order_id = o.id join products p on p.id = i.product_id where o.customer_id = c.id and p.brand_id = p_brand))
    order by c.created_at desc
    limit greatest(1, least(coalesce(p_limit, 80), 100000))
  ) select coalesce(json_agg(hit), '[]'::json) from hit
$$;
revoke all on function pos_customer_list(text, uuid[], uuid, uuid, int) from public, anon, authenticated;
