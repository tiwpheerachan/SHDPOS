-- 0118 ยอด Lark ต่อแบรนด์ (หน้า Dataverse → แบรนด์) — service_role เท่านั้น
create or replace function dv_brand_sales() returns table(brand_id uuid, lines bigint, amount numeric)
language sql stable security definer set search_path = public as $$
  select brand_id, count(*), sum(amount) from legacy_sales_lines where brand_id is not null and status = 'normal' group by 1
$$;
revoke all on function dv_brand_sales() from public, anon, authenticated;
grant execute on function dv_brand_sales() to service_role;
