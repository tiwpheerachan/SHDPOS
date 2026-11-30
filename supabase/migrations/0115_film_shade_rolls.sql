-- =====================================================================
-- 0115 งานติดฟิล์ม: 1 ความเข้ม = หลายม้วน (ม้วนเต็ม 60"×100ft / small pack 60"×50ft) — แล้วแต่สาขามีม้วนไหน
--   SKU ตามรหัสจริงในคลังกลาง (ชีท "ตัดสต็อก SKU เดิมในระบบ") เช่น "70 maifilm Pro VLT8%-60*100foot"
--   ตอนคิดงาน: เลือกม้วนแรก (ตาม sort) ที่สาขามียอดพร้อมขายพอ · ไม่มีม้วนไหนพอ → ม้วนที่เหลือมากสุด · ไม่มีสต๊อกเลย → ม้วนแรก
--   SKU เดิมแบบสั้น (70mai essential-5% ฯลฯ — ใช้ในคลังทดสอบ) คงไว้เป็นม้วนสำรองลำดับท้าย ไม่ทำให้ข้อมูลเดิมพัง
-- =====================================================================
create table if not exists film_shade_rolls (
  series_code text not null,
  shade       int  not null,
  product_id  uuid not null references products(id) on delete cascade,
  roll_sqft   numeric(10,2),                 -- ขนาดม้วน (ตร.ฟุต) ไว้แสดงผล · 100ft = 500 · 50ft = 250
  sort        int  not null default 1,
  primary key (series_code, shade, product_id),
  foreign key (series_code, shade) references film_shades(series_code, shade) on delete cascade
);
alter table film_shade_rolls enable row level security;
revoke all on film_shade_rolls from anon, authenticated;

-- สินค้าม้วนตามรหัสจริง (ราคา 0 — ราคามาจาก film_prices · ตัดสต๊อกเป็น ตร.ฟุต)
insert into products (sku, brand_id, name_th, name_en, unit, price, kind, is_active, is_stocked, track_serial, serial_policy_confirmed, kind_policy_confirmed, is_discountable, warranty_months)
select v.sku, (select id from brands where name = '70mai' limit 1), v.sku, v.sku, 'ตร.ฟุต', 0, 'goods', true, true, false, true, true, false, 84
from (values
  ('70 maifilm Essential VLT35%-60*100foot'), ('70 maifilm Essential VLT15%-60*100foot'), ('70 maifilm Essential VLT5%-60*100foot'),
  ('70 maifilm Pro VLT35%-60*100foot'), ('70 maifilm Pro VLT35%-small pack-60*50foot'),
  ('70 maifilm Pro VLT15%-60*100foot'), ('70 maifilm Pro VLT15% -small pack-60*50foot'),
  ('70 maifilm Pro VLT8%-60*100foot'), ('70 maifilm Pro VLT8%-small pack-60*50foot'),
  ('70 maifilm Ultra VLT35%-60*100foot'), ('70 maifilm Ultra VLT35% -small pack-60*50foot'),
  ('70 maifilm Ultra VLT13%-60*100foot'), ('70 maifilm Ultra VLT13% -small pack-60*50foot')
) v(sku)
where not exists (select 1 from products p where p.sku = v.sku);

insert into film_shade_rolls (series_code, shade, product_id, roll_sqft, sort)
select v.s, v.shade, p.id, v.sqft, v.sort
from (values
  ('E',40,'70 maifilm Essential VLT35%-60*100foot',500,1), ('E',40,'70mai essential-35%',500,9),
  ('E',60,'70 maifilm Essential VLT15%-60*100foot',500,1), ('E',60,'70mai essential-15%',500,9),
  ('E',80,'70 maifilm Essential VLT5%-60*100foot',500,1),  ('E',80,'70mai essential-5%',500,9),
  ('P',40,'70 maifilm Pro VLT35%-60*100foot',500,1), ('P',40,'70 maifilm Pro VLT35%-small pack-60*50foot',250,2), ('P',40,'70mai pro-35%',500,9),
  ('P',60,'70 maifilm Pro VLT15%-60*100foot',500,1), ('P',60,'70 maifilm Pro VLT15% -small pack-60*50foot',250,2), ('P',60,'70mai pro-15%',500,9),
  ('P',80,'70 maifilm Pro VLT8%-60*100foot',500,1),  ('P',80,'70 maifilm Pro VLT8%-small pack-60*50foot',250,2),  ('P',80,'70mai pro-8%',500,9),
  ('U',40,'70 maifilm Ultra VLT35%-60*100foot',500,1), ('U',40,'70 maifilm Ultra VLT35% -small pack-60*50foot',250,2), ('U',40,'70mai ultra-35%',500,9),
  ('U',60,'70 maifilm Ultra VLT13%-60*100foot',500,1), ('U',60,'70 maifilm Ultra VLT13% -small pack-60*50foot',250,2), ('U',60,'70mai ultra-13%',500,9)
) v(s, shade, sku, sqft, sort)
join products p on p.sku = v.sku
on conflict do nothing;

-- ม้วนหลัก (ใช้แสดงผล/ค่าเริ่ม) = ม้วนเต็มรหัสจริง
update film_shades sh set stock_product_id = r.product_id
from film_shade_rolls r where r.series_code = sh.series_code and r.shade = sh.shade and r.sort = 1;
