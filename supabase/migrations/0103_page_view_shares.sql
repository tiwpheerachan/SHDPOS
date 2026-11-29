-- 0103: มาตรฐาน "มุมมอง + แชร์" ทุกหน้า — มุมมองของหน้าใด ๆ (pos_report_views.report = รหัสหน้า) แชร์ลิงก์ผ่าน share_links ได้
alter table share_links drop constraint if exists share_links_target_kind_check;
alter table share_links add constraint share_links_target_kind_check check (target_kind in ('sheet_view', 'ai_dashboard', 'page_view'));
