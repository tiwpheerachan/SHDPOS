-- 0146 แชร์ผลรอบนับ + AI สืบหาสาเหตุผลต่าง (ต่อจาก 0144 ตารางนับสต๊อก)
--   • share_links.target_kind เพิ่ม 'count_run' — ลิงก์สาธารณะของรอบนับ 1 รอบ (/share/count/<token>) · ดูอย่างเดียว · ไม่มีต้นทุน/มูลค่า ฿ · ไม่มีข้อมูลลูกค้า
--   • pos_count_ai — ผลวิเคราะห์สาเหตุผลต่างต่อรอบนับ (แคช: เปิดซ้ำไม่เรียก AI ซ้ำ · fingerprint เปลี่ยน = ผลเก่า "ล้าสมัย" ให้กดวิเคราะห์ใหม่)
--     result = { findings (กฎ ตายตัว) · products · summary (AI หรือแม่แบบ) · causes · next_steps · facts_hash } — ไม่มีข้อมูลส่วนบุคคลลูกค้า
--   ไม่แตะสต๊อก/ledger · ไม่มีฟังก์ชันใหม่ (เซิร์ฟเวอร์อ่านด้วย service role)
alter table share_links drop constraint if exists share_links_target_kind_check;
alter table share_links add constraint share_links_target_kind_check
  check (target_kind in ('sheet_view', 'ai_dashboard', 'page_view', 'price_sheet', 'count_run'));

create table if not exists pos_count_ai (
  session_id uuid primary key references pos_count_sessions(id) on delete cascade,
  run_id uuid references pos_count_runs(id) on delete set null,
  branch_id uuid not null references branches(id),
  fingerprint text not null,
  provider text,                       -- deepseek | anthropic | null (= สรุปจากกฎ ไม่ได้ใช้ AI)
  result jsonb not null,
  created_by uuid references employees(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pos_count_ai_run on pos_count_ai(run_id);
alter table pos_count_ai enable row level security;
revoke all on pos_count_ai from anon, authenticated;

-- ค้นประวัติการนับของสินค้าเดียวกันในสาขา (หา "ต่างซ้ำ") — stock_movements มี idx_moves_branch_product อยู่แล้ว
create index if not exists pos_count_lines_product_session on pos_count_lines(product_id, session_id);
