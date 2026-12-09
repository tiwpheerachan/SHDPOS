-- =====================================================================
-- 0153 ชีตแม่แบบ "นำไปใช้กับระบบ" เพิ่ม 3 แม่แบบ: ผลนับสต๊อก · สินค้าในแคมเปญ · ข้อมูลสินค้าหลายรายการ
--   app_sheet_apply_log.template เดิมรับแค่ price/cost → เพิ่ม stock_count / campaign_sku / product_bulk (+ commission เผื่อแม่แบบค่าคอม)
--   target_id : รอบนับ (pos_count_sessions.id) / แคมเปญ (campaigns.id) ที่ถูกแก้
--   snapshot  : ค่าก่อนนำไปใช้ + ค่าหลังนำไปใช้ (ใช้ย้อน · ตรวจว่าถูกแก้ต่อหรือยัง) — อ่านได้เฉพาะเซิร์ฟเวอร์ (RLS ปิด · revoke anon/authenticated ตั้งแต่ 0147)
--   การเขียนระบบจริงยังผ่านเส้นทางเดิม (/api/pos/count, /api/admin/campaigns, /api/admin/product-review[/bulk]) เท่านั้น — ตารางนี้เป็นประวัติ
-- =====================================================================
alter table public.app_sheet_apply_log drop constraint if exists app_sheet_apply_log_template_check;
alter table public.app_sheet_apply_log add constraint app_sheet_apply_log_template_check
  check (template in ('price', 'cost', 'stock_count', 'campaign_sku', 'product_bulk', 'commission'));
alter table public.app_sheet_apply_log add column if not exists target_id text;
alter table public.app_sheet_apply_log add column if not exists snapshot jsonb;
