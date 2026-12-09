-- 0150 ประเภทราคาเพิ่มเองได้ (pos_price_types)
--   ตรวจแล้ว: price_type เป็น "ป้าย" ล้วน — pos_effective_prices / pos_price_rule_value / หน้าร้าน (/api/pos/prices) / รายงาน
--   ไม่ใช้ค่านี้คิดราคา (ลำดับชนะดูจาก scope → starts_at → created_at เท่านั้น) → เพิ่มประเภทใหม่ได้อย่างปลอดภัย
--   แทน CHECK เดิม (6 ค่า) ด้วย FK → ตาราง lookup · 6 ค่าเดิมเป็น builtin (ปิดไม่ได้) · ลบไม่ได้ (มีกฎอ้างอิง) ปิดใช้งานแทน
--   ไม่แก้ข้อมูลเดิม: กฎราคาทุกแถวมีค่าใน 6 ค่าเดิมอยู่แล้ว (CHECK เดิมบังคับ)
create table if not exists public.pos_price_types (
  code text primary key check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  label_th text not null check (length(btrim(label_th)) between 1 and 60),
  label_en text check (label_en is null or length(btrim(label_en)) between 1 and 60),
  label_zh text check (label_zh is null or length(btrim(label_zh)) between 1 and 60),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  builtin boolean not null default false,
  active boolean not null default true,
  sort int not null default 100,
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pos_price_types_builtin_active check (not builtin or active)
);
create unique index if not exists pos_price_types_label_th_uq on public.pos_price_types (lower(btrim(label_th)));
alter table public.pos_price_types enable row level security;
drop policy if exists pos_price_types_read on public.pos_price_types;
create policy pos_price_types_read on public.pos_price_types for select to authenticated using (true);

insert into public.pos_price_types (code, label_th, label_en, label_zh, builtin, sort) values
  ('monthly', 'ราคาประจำเดือน', 'Monthly price', '月度价格', true, 10),
  ('launch', 'ราคาเปิดตัว', 'Launch price', '上市价', true, 20),
  ('clearance', 'ราคาเคลียร์สต๊อก', 'Clearance', '清仓价', true, 30),
  ('event', 'ราคาอีเวนต์', 'Event price', '活动价', true, 40),
  ('member', 'ราคาสมาชิก', 'Member price', '会员价', true, 50),
  ('other', 'ราคาพิเศษอื่น ๆ', 'Other special price', '其他特价', true, 90)
on conflict (code) do update set builtin = true, active = true;

alter table public.pos_price_rules drop constraint if exists pos_price_rules_price_type_check;
alter table public.pos_price_rules drop constraint if exists pos_price_rules_price_type_fkey;
alter table public.pos_price_rules add constraint pos_price_rules_price_type_fkey
  foreign key (price_type) references public.pos_price_types(code) on update cascade on delete restrict;
