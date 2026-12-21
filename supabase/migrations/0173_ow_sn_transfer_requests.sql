-- =====================================================================
-- 0173 คำขอโอนเข้าสาขาจากการสแกน SN (POS → OneWarehouse)
--   หน้าร้านสแกน SN → GET /v1/sales/serial-check ได้ serial_wrong_warehouse → POST /v1/transfers (draft) จากคลังที่ SN อยู่ → คลังสาขา
--   ตารางนี้จำว่า "SN ไหน ขอโอนจากไหน เป็นใบอะไรใน OW สถานะล่าสุด" เพื่อแสดง/ติดตามที่หน้าร้าน (OW เป็นเจ้าของใบจริง)
--   op_key คงที่ต่อคำขอ → ส่งซ้ำ (กดสองครั้ง/เน็ตหลุด) ได้ใบเดิมใน OW · คำขอที่ยังเปิดอยู่ต่อ (สาขา, SN) มีได้ใบเดียว
-- =====================================================================
create table if not exists pos_ow_sn_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  product_id uuid references products(id),
  sku text not null check (length(sku) between 1 and 120),
  serial_no text not null check (length(serial_no) between 1 and 120),
  from_warehouse_id text not null check (length(from_warehouse_id) between 1 and 80),
  from_warehouse_name text,
  to_warehouse_id text not null check (length(to_warehouse_id) between 1 and 80),
  priority text not null default 'urgent' check (priority in ('normal', 'urgent')),
  note text check (note is null or length(note) <= 500),
  op_key text not null unique,
  ow_transfer_id text,
  order_no text,
  status text not null default 'sending'
    check (status in ('sending', 'failed', 'draft', 'submitted', 'reviewed', 'picklist_created', 'shipped', 'in_transit', 'dispatch_partial', 'closed', 'cancelled', 'rejected')),
  approvers jsonb,
  last_error text,
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  checked_at timestamptz
);
create unique index if not exists pos_ow_sn_tr_open on pos_ow_sn_transfer_requests (branch_id, upper(serial_no))
  where status not in ('closed', 'cancelled', 'rejected', 'failed');
create index if not exists pos_ow_sn_tr_branch on pos_ow_sn_transfer_requests (branch_id, created_at desc);
alter table pos_ow_sn_transfer_requests enable row level security;
revoke all on pos_ow_sn_transfer_requests from anon, authenticated;
