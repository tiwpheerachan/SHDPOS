-- =====================================================================
-- 0130 กฎราคาโปร "มีผลจริงไหม" ต่อกฎ — ใช้ในแท็บราคาช่วงเวลา/โปร
--   affected   = สินค้าที่อยู่ในขอบเขตกฎ (SKU / หมวด / แบรนด์)
--   priced     = ในนั้นที่มีราคาหลัก > 0 (ราคาหลัก 0 → กฎคิดไม่ได้)
--   active     = ในนั้นที่เปิดขาย
--   winning    = สินค้าที่ตัวคิดราคากลาง (pos_effective_prices) เลือกกฎนี้จริง ณ เวลาที่กฎมีผล (กฎที่เจาะจงกว่า/เริ่มทีหลังอาจทับ)
--   ประเมินที่ เวลาปัจจุบัน (กำลังใช้) / วันเริ่ม (รอเริ่ม) / ก่อนหมด 1 วินาที (หมดแล้ว) · กฎเฉพาะสาขาประเมินที่สาขาแรกของกฎ
--   sample     = สินค้าตัวอย่าง ≤ 40 รายการ: ราคาหลัก → ราคาตามกฎ · ชนะไหม · ถ้าไม่ชนะ ใครชนะ
-- =====================================================================
create or replace function pos_price_rule_stats(p_ids uuid[]) returns table(rule_id uuid, affected int, priced int, active int, winning int, eval_at timestamptz, sample jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r pos_price_rules; t timestamptz; br uuid;
begin
  for r in select * from pos_price_rules where id = any(p_ids) loop
    t := case when r.ends_at <= now() then r.ends_at - interval '1 second' when r.starts_at > now() then r.starts_at else now() end;
    br := case when cardinality(r.branch_ids) = 0 then null else r.branch_ids[1] end;
    return query
    with aff as (
      select p.id, p.sku, p.name_th, p.price, p.is_active from products p
      where (r.scope = 'sku' and p.id = any(r.product_ids))
         or (r.scope = 'category' and p.category_id = r.category_id and (r.brand_id is null or p.brand_id = r.brand_id))
         or (r.scope = 'brand' and p.brand_id = r.brand_id)
    ),
    ev as (
      select a.*, e.rule_id win_id, e.rule_name win_name, e.price eff_price
      from aff a left join lateral (select * from pos_effective_prices(br, array[a.id], t)) e on true
    )
    select r.id,
      (select count(*) from aff)::int,
      (select count(*) from aff where price > 0)::int,
      (select count(*) from aff where is_active)::int,
      (select count(*) from ev where win_id = r.id)::int,
      t,
      coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'sku', x.sku, 'name', x.name_th, 'list', x.price, 'active', x.is_active,
          'rule_price', pos_price_rule_value(r.mode, r.value, x.price, r.rounding), 'win', x.win_id = r.id, 'win_name', case when x.win_id is distinct from r.id then x.win_name end, 'eff', x.eff_price))
        from (select * from ev order by (win_id = r.id) desc, is_active desc, sku limit 40) x), '[]'::jsonb);
  end loop;
end $$;
revoke all on function pos_price_rule_stats(uuid[]) from public, anon, authenticated;
grant execute on function pos_price_rule_stats(uuid[]) to service_role;
