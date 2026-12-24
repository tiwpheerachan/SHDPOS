-- 0182 · Dataverse MDM: รับ Webhook + โลโก้/สาขา + หมวดสำหรับเมนูหน้าขาย
--   dv_brands / dv_places    สำเนาแบรนด์ (โลโก้) และสาขาจาก MDM — ไม่แก้ตาราง branches ของเรา
--   products.menu_l2/menu_l3 รหัสหมวดระดับ 2/3 ของ shd_master (เก็บรหัส ไม่เก็บชื่อ) · ว่าง = "ยังไม่จัดหมวด"
--   dv_webhook_inbox         กล่องรับ webhook (webhook-id ซ้ำ = ข้าม) · dv_webhook_claim = หยิบไปทำ ล้มแล้วลองใหม่ได้
--   dv_sync_begin            ดึงแคตตาล็อกได้ทีละตัวทั้งระบบ — สองเครื่องดึงพร้อมกันแล้วลบแถวของกันและกันไม่ได้
create table if not exists dv_brands (
  brand_id text primary key, name text, name_th text, name_en text, name_zh text, status text, logo_url text, synced_at timestamptz not null default now()
);
create table if not exists dv_places (
  dv_place_id text primary key, kind text, partner_type text, name text, name_th text, name_en text, branch_code text, brand_ids text[] not null default '{}',
  jst_shop_ids text[] not null default '{}', stock_warehouse_id text, province text, is_active boolean, source_updated_at timestamptz, synced_at timestamptz not null default now()
);
create table if not exists dv_webhook_inbox (
  id text primary key, event_type text not null, payload jsonb, received_at timestamptz not null default now(),
  attempts int not null default 0, next_attempt_at timestamptz not null default now(), processed_at timestamptz, result text
);
create index if not exists dv_webhook_inbox_todo on dv_webhook_inbox(next_attempt_at) where processed_at is null;
alter table products add column if not exists menu_l2 text, add column if not exists menu_l3 text;

create or replace function dv_webhook_claim(p_limit int default 500) returns setof dv_webhook_inbox
language sql security definer set search_path to 'public','pg_temp' as $$
  update dv_webhook_inbox e set attempts = e.attempts + 1, next_attempt_at = now() + interval '5 minutes'
   where e.id in (select id from dv_webhook_inbox where processed_at is null and next_attempt_at <= now() and attempts < 20
                  order by received_at limit p_limit for update skip locked)
  returning e.*;
$$;

-- คืน id ของรอบใหม่ · null = มีรอบอื่นกำลังดึงอยู่ (รอบที่ค้างเกิน 10 นาทีถือว่าตาย)
create or replace function dv_sync_begin(p_kind text, p_actor text default null) returns uuid
language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare v uuid;
begin
  perform pg_advisory_xact_lock(hashtext('dv_catalog_sync'));
  if exists (select 1 from dv_catalog_runs where status = 'running' and started_at > now() - interval '10 minutes') then return null; end if;
  update dv_catalog_runs set status = 'error', error = 'หยุดกลางทาง', finished_at = now() where status = 'running';
  insert into dv_catalog_runs(kind, actor, status) values (p_kind, p_actor, 'running') returning id into v;
  return v;
end $$;

create or replace function pos_apply_dv_menu() returns int
language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare n int;
begin
  update products p set menu_l2 = d.category_path_ids[2], menu_l3 = d.category_path_ids[3], updated_at = now()
  from dv_skus d where d.sku_id = p.dv_sku_id
    and (p.menu_l2 is distinct from d.category_path_ids[2] or p.menu_l3 is distinct from d.category_path_ids[3]);
  get diagnostics n = row_count; return n;
end $$;

-- โลโก้จาก MDM เติมเฉพาะแบรนด์ที่ยังไม่มีโลโก้ (หรือโลโก้เดิมมาจาก MDM) — โลโก้ที่เราใส่เองไม่ถูกทับ
create or replace function pos_apply_dv_logos() returns int
language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare n int;
begin
  with src as (
    select distinct on (m.brand_id) m.brand_id, case when d.logo_url is null then null else '/api/img/brand/' || d.brand_id || '?v=' || right(d.logo_url, 10) end url
    from dv_brand_map m join dv_brands d on d.brand_id = m.dv_brand_id
    order by m.brand_id, (d.logo_url is null), (d.status is distinct from 'active'), d.brand_id)
  update brands b set logo_url = src.url from src
  where b.id = src.brand_id and (b.logo_url is null or b.logo_url like '/api/img/brand/%') and b.logo_url is distinct from src.url;
  get diagnostics n = row_count; return n;
end $$;

-- หมวดที่มีสินค้าอยู่จริง (ระดับ 2 และ 3) พร้อมชื่อหมวดแม่ไว้แยกชื่อซ้ำ
create or replace function pos_menu_categories() returns table(id text, parent_id text, level int, name text, name_th text, name_en text, name_zh text, parent_name text)
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select c.category_id, c.parent_id, c.level, c.name, c.name_th, c.name_en, c.name_zh, coalesce(pc.name_en, pc.name)
  from dv_categories c left join dv_categories pc on pc.scheme = c.scheme and pc.category_id = c.parent_id
  where c.scheme = 'shd_master' and c.category_id in (select menu_l2 from products where menu_l2 is not null union select menu_l3 from products where menu_l3 is not null)
  order by c.level, c.name;
$$;

alter table dv_brands enable row level security; alter table dv_places enable row level security; alter table dv_webhook_inbox enable row level security;
revoke all on dv_brands, dv_places, dv_webhook_inbox from anon, authenticated;
grant all on dv_brands, dv_places, dv_webhook_inbox to service_role;
revoke all on function dv_webhook_claim(int), dv_sync_begin(text, text), pos_apply_dv_menu(), pos_apply_dv_logos(), pos_menu_categories() from public, anon, authenticated;
grant execute on function dv_webhook_claim(int), dv_sync_begin(text, text), pos_apply_dv_menu(), pos_apply_dv_logos(), pos_menu_categories() to service_role;
