-- 0114: ปิดการเข้าถึงฐานข้อมูลด้วย anon key (key สาธารณะที่อยู่ในหน้าเว็บ) — ทุกอย่างต้องผ่าน API ฝั่งเซิร์ฟเวอร์ที่ตรวจล็อกอิน/สิทธิ์
--   ตรวจพบ (audit 2026-11-30): anon เรียก SECURITY DEFINER ได้ → ตั้ง PIN ใครก็ได้ (admin_set_employee_pin), ดึงลูกค้า (pos_customer_search),
--   แก้ลูกค้า (pos_customer_upsert), อ่านบิล+ต้นทุน (pos_lookup_order), แก้/ลบผังองค์กร (pos_org_*), เดา PIN (pos_login*),
--   อ่าน view ยอดขาย/พนักงาน และต้นทุนสินค้า/สต๊อกทุกสาขา
--   หน้าเว็บ/หน้าขายย้ายไปเรียก /api/pos/data แล้ว · แอปไม่ใช้ Supabase Auth → ปิด authenticated ด้วย (กันกรณีเปิดสมัครสมาชิก)
--   service_role (เซิร์ฟเวอร์) ใช้ได้เหมือนเดิม

-- 1) ฟังก์ชันทั้งหมดใน public: ถอนจาก public/anon/authenticated → ให้เฉพาะ service_role
do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') -- ข้ามฟังก์ชันของ extension
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- 2) ตาราง/วิว/ลำดับเลขทั้งหมดใน public: ถอนจาก anon/authenticated
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- 3) ลบ policy ที่เปิดให้ anon อ่าน (ไม่มีสิทธิ์ตารางแล้ว แต่ลบทิ้งกันเผลอ grant คืน)
drop policy if exists brands_anon_read on brands;
drop policy if exists terminals_anon_read on terminals;
drop policy if exists categories_anon_read on categories;
drop policy if exists branches_anon_read on branches;
drop policy if exists product_barcodes_anon_read on product_barcodes;
drop policy if exists stock_levels_anon_read on stock_levels;
drop policy if exists products_anon_read on products;

-- 4) กันเดา PIN: บันทึกทุกครั้งที่ล็อกอิน (ใช้โดย /api/auth/pin เท่านั้น)
create table if not exists pos_login_attempts (
  id bigint generated always as identity primary key,
  ip text, ok boolean not null, employee_id uuid, at timestamptz not null default now()
);
create index if not exists pos_login_attempts_ip_at on pos_login_attempts (ip, at desc);
create index if not exists pos_login_attempts_at on pos_login_attempts (at desc);
alter table pos_login_attempts enable row level security;
revoke all on pos_login_attempts from anon, authenticated;
