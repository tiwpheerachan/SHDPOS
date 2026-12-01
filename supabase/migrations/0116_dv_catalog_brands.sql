-- =====================================================================
-- 0116 แคตตาล็อก Dataverse + แบรนด์ที่สร้างอัตโนมัติ
--   • brands.origin: manual = สร้างเองในระบบ · dataverse_auto = สร้างให้อัตโนมัติจากแบรนด์ใน Dataverse (กรองออกได้ถ้ายังไม่อยากใช้จริง)
--   • dv_brand_map: รหัสแบรนด์ Dataverse → แบรนด์ของเรา (หลายรหัสชี้แบรนด์เดียวได้ เช่น "70" → 70mai ตามที่ทีม Dataverse ยืนยัน)
--   • dv_skus / dv_products / dv_categories: สำเนาแคตตาล็อก Dataverse ผูกด้วย sku_id (ไม่เปลี่ยน) + สภาพสินค้าที่ใช้จริง
--       cond = ค่าที่ใช้ (Dataverse ก่อน · ถ้า unreviewed อ่านจากรหัส: ตัวโชว์/ชำรุด/อะไหล่) · cond_source = dataverse | code
--       base_sku_id = SKU ปกติของรุ่นเดียวกัน (ตัวโชว์/ชำรุด → ของใหม่) จับจากรหัสหลังตัดคำนำหน้า
--   • เติมแบรนด์ให้ยอด Lark ที่ยังไม่มีแบรนด์ (ตาม dv_brand_map)
--   • ผู้ใช้ที่ตั้งสิทธิ์แบบ "แบรนด์อื่นมองไม่เห็น" → แบรนด์ใหม่ก็มองไม่เห็นด้วย (ไม่ขยายสิทธิ์โดยไม่ตั้งใจ)
-- =====================================================================
alter table brands add column if not exists origin text not null default 'manual';
alter table brands drop constraint if exists brands_origin_check;
alter table brands add constraint brands_origin_check check (origin in ('manual', 'dataverse_auto'));
alter table brands add column if not exists origin_note text;

create table if not exists dv_brand_map (
  dv_brand_id text primary key,
  brand_id    uuid not null references brands(id) on delete cascade,
  source      text not null default 'auto' check (source in ('auto', 'manual')),
  note        text,
  created_at  timestamptz not null default now()
);

create table if not exists dv_products (
  product_id text primary key,
  brand_dv text, name text, name_th text, name_en text, name_zh text,
  status text, merged_into_product_id text,
  synced_at timestamptz not null default now()
);

create table if not exists dv_categories (
  category_id text not null, scheme text not null default 'shd_master',
  parent_id text, level int, code text, name text, name_th text, name_en text, name_zh text,
  synced_at timestamptz not null default now(),
  primary key (scheme, category_id)
);

create table if not exists dv_skus (
  sku_id text primary key,
  sku_code text, jst_sku_id text, product_id text, variant_id text,
  brand_dv text, brand_id uuid references brands(id) on delete set null,
  unit text, status text, serial_tracking boolean,
  condition text,                 -- ค่าจาก Dataverse ตรง ๆ
  grade text,                     -- ค่าจาก Dataverse ตรง ๆ (ยืนยันแล้วเท่านั้น)
  attributes jsonb not null default '[]'::jsonb,
  category_ids text[] not null default '{}', category_path_ids text[] not null default '{}',
  cond text not null default 'normal' check (cond in ('normal', 'display', 'damaged', 'spare', 'sample', 'unreviewed')),
  cond_grade text,                -- เกรดที่ใช้ (Dataverse ก่อน · ไม่งั้นจากรหัส)
  cond_source text not null default 'dataverse' check (cond_source in ('dataverse', 'code')),
  base_sku_id text,               -- SKU ของใหม่รุ่นเดียวกัน
  synced_at timestamptz not null default now()
);
create index if not exists dv_skus_code_idx on dv_skus (sku_code);
create index if not exists dv_skus_jst_idx on dv_skus (jst_sku_id);
create index if not exists dv_skus_base_idx on dv_skus (base_sku_id) where base_sku_id is not null;
create index if not exists dv_skus_cond_idx on dv_skus (cond);

create table if not exists dv_catalog_runs (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'manual', status text not null default 'running',
  skus int, products int, categories int, request_id text, error text, actor text,
  started_at timestamptz not null default now(), finished_at timestamptz
);

do $$ declare t text; begin
  foreach t in array array['dv_brand_map', 'dv_products', 'dv_categories', 'dv_skus', 'dv_catalog_runs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;

-- แบรนด์เดิม → รหัส Dataverse
insert into dv_brand_map (dv_brand_id, brand_id, source, note)
select v.dv, b.id, v.src, v.note from (values
  ('dreame', 'DREAME', 'auto', null), ('70mai', '70MAI', 'auto', null), ('anker', 'ANKER', 'auto', null),
  ('levoit', 'LEVOIT', 'auto', null), ('ddpai', 'DDPAI', 'auto', null), ('mova', 'MOVA', 'auto', null),
  ('70', '70MAI', 'manual', 'ทีม Dataverse ยืนยัน: ใน JST กรอกแบรนด์เป็น "70" ควรเป็น 70mai')
) v(dv, code, src, note) join brands b on b.code = v.code
on conflict (dv_brand_id) do nothing;

-- แบรนด์ที่ยังไม่มีในระบบ → สร้างอัตโนมัติ (origin = dataverse_auto) · "other" ไม่ใช่แบรนด์ (บริการ/ติดฟิล์ม/อื่น ๆ) ไม่สร้าง
insert into brands (code, name, origin, origin_note, color)
select v.code, v.name, 'dataverse_auto', 'สร้างอัตโนมัติจากแบรนด์ใน Dataverse "' || v.dv || '" (1 ธ.ค. 2569) — ยังไม่ได้ตรวจโดยผู้ดูแล', '#94A3B8'
from (values
  ('xiaomi', 'XIAOMI', 'Xiaomi'), ('wanbo', 'WANBO', 'Wanbo'), ('jimmy', 'JIMMY', 'JIMMY'), ('usmile', 'USMILE', 'usmile'), ('anona', 'ANONA', 'Anona'),
  ('jisulife', 'JISULIFE', 'Jisulife'), ('mibro', 'MIBRO', 'Mibro'), ('top-toy', 'TOPTOY', 'TOP TOY'), ('perysmith', 'PERYSMITH', 'Perysmith'), ('maimo', 'MAIMO', 'Maimo'),
  ('creality', 'CREALITY', 'Creality'), ('uwant', 'UWANT', 'Uwant'), ('etekcity', 'ETEKCITY', 'Etekcity'), ('vinko', 'VINKO', 'Vinko'), ('new-age-pet', 'NEWAGEPET', 'New Age Pet'),
  ('enorforce', 'ENORFORCE', 'Enorforce'), ('amazfit', 'AMAZFIT', 'Amazfit'), ('ulike', 'ULIKE', 'Ulike'), ('honor', 'HONOR', 'HONOR'), ('rabbit', 'RABBIT', 'Rabbit'),
  ('tineco', 'TINECO', 'Tineco'), ('hiigge', 'HIIGGE', 'Hiigge'), ('360', 'BRAND360', '360'), ('aj', 'AJ', 'AJ'), ('celuna', 'CELUNA', 'Celuna')
) v(dv, code, name)
where not exists (select 1 from brands b where b.code = v.code);

insert into dv_brand_map (dv_brand_id, brand_id, source)
select v.dv, b.id, 'auto' from (values
  ('xiaomi', 'XIAOMI'), ('wanbo', 'WANBO'), ('jimmy', 'JIMMY'), ('usmile', 'USMILE'), ('anona', 'ANONA'), ('jisulife', 'JISULIFE'), ('mibro', 'MIBRO'),
  ('top-toy', 'TOPTOY'), ('perysmith', 'PERYSMITH'), ('maimo', 'MAIMO'), ('creality', 'CREALITY'), ('uwant', 'UWANT'), ('etekcity', 'ETEKCITY'), ('vinko', 'VINKO'),
  ('new-age-pet', 'NEWAGEPET'), ('enorforce', 'ENORFORCE'), ('amazfit', 'AMAZFIT'), ('ulike', 'ULIKE'), ('honor', 'HONOR'), ('rabbit', 'RABBIT'), ('tineco', 'TINECO'),
  ('hiigge', 'HIIGGE'), ('360', 'BRAND360'), ('aj', 'AJ'), ('celuna', 'CELUNA')
) v(dv, code) join brands b on b.code = v.code
on conflict (dv_brand_id) do nothing;

-- สิทธิ์: คนที่ตั้ง "แบรนด์อื่นมองไม่เห็น" ไว้ → แบรนด์ที่สร้างอัตโนมัติก็มองไม่เห็นด้วย
update employees e set brand_access = e.brand_access || coalesce((
  select jsonb_object_agg(b.id::text, jsonb_build_object('visible', false))
  from brands b where b.origin = 'dataverse_auto' and not (e.brand_access ? b.id::text)), '{}'::jsonb)
where exists (select 1 from jsonb_each(e.brand_access) x where x.value ->> 'visible' = 'false');

-- เติมแบรนด์ให้ยอด Lark ที่ยังไม่มีแบรนด์
update legacy_sales_lines l set brand_id = m.brand_id
from dv_brand_map m where l.brand_id is null and l.dv_brand_id = m.dv_brand_id;
