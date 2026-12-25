// ชั้น UI ร่วมของ "การกำหนดสิทธิ์" — ใช้ทั้ง /admin/permissions และ /admin/org (โฟลเดอร์ทีม)
// รวมนิยามกลุ่มสิทธิ์ ป้ายกำกับ และตัวช่วย เพื่อให้ทุกหน้าที่ตั้งสิทธิ์อ้างอิงชุดเดียวกัน (standard)
import type { EmployeeRole, PermissionEffect } from "@/lib/types";
import { ROLE_MATRIX, PERMISSION_KEYS, type PermissionKey } from "@/lib/permissions";

export type FourState = "inherit" | PermissionEffect;

export const PERM_GROUPS: { th: string; en: string; zh: string; keys: PermissionKey[] }[] = [
  { th: "เมนูหลังบ้าน", en: "Back-office menus", zh: "后台菜单", keys: ["admin.access", "dashboard.view", "work.view", "sales.view", "sales.trace", "product.view", "document.view", "approval.view"] },
  { th: "ขายหน้าร้าน", en: "Store sales", zh: "门店销售", keys: ["pos.sell", "pos.discount", "pos.price_override", "pos.void", "pos.reprint", "pos.open_drawer", "pos.quotation", "pos.gift_decline", "deferred_sale.manage", "sale.pending_item", "pickup.handover"] },
  { th: "คืนสินค้า", en: "Returns", zh: "退货", keys: ["return.create", "return.approve", "return.view", "return.policy_manage", "return.paperwork"] },
  { th: "งานสาขา & ลูกค้าเข้าร้าน", en: "Store tasks & traffic", zh: "门店任务与客流", keys: ["form.fill", "form.send", "form.plan", "form.manage", "form.publish", "form.review", "form.view", "sales.target", "traffic.log", "traffic.view"] },
  { th: "สต็อก", en: "Stock", zh: "库存", keys: ["inventory.view", "inventory.adjust", "inventory.count", "inventory.count_approve", "inventory.count_plan", "inventory.count_ai", "inventory.adjust_approve", "inventory.hold"] },
  { th: "โอนย้าย", en: "Transfers", zh: "调货", keys: ["transfer.request", "transfer.request_sn", "pos.sn_fix", "transfer.approve", "transfer.receive", "product.add_from_transfer"] },
  { th: "กะ & เงินสด", en: "Shift & cash", zh: "班次与现金", keys: ["shift.open", "shift.close", "shift.force_close", "cash.adjust"] },
  { th: "การตลาด & ลูกค้า", en: "Marketing & customers", zh: "营销与客户", keys: ["customer.view", "customer.manage", "customer.insights", "campaign.manage", "campaign.map", "loyalty.manage", "display.manage"] },
  { th: "รายงาน & การเงิน", en: "Reports & finance", zh: "报表与财务", keys: ["report.employee_perf", "report.compare", "report.cost", "report.gross_profit", "report.discount", "finance.view", "finance.docs_export", "period.close", "period.reopen", "report.share", "edc.manage", "edc.mdr_manage", "receipt.manage"] },
  { th: "แอดมิน", en: "Admin", zh: "管理", keys: ["admin.employee_manage", "admin.permission_manage", "admin.product_manage", "product.bulk_activate", "product.sale_block", "product.cost_manage", "product.pending_map", "admin.branch_manage", "admin.settings", "integration.manage", "integration.reconcile", "audit.view", "presence.view", "sales.annotate", "sales.annotate_own", "guide.view", "guide.manage", "chat.use", "chat.requests", "chat.profile", "chat.group", "chat.sticker", "chat.translate", "profile.edit", "auth.pin_switch"] },
  { th: "ราคา & ค่าคอม", en: "Pricing & commission", zh: "价格与佣金", keys: ["price.list", "price.period", "price.type_manage", "commission.manage", "commission.view", "commission.self", "film.manage"] },
  { th: "เอกสารภาษี", en: "Tax documents", zh: "税务单据", keys: ["tax.issue_full", "tax.credit_note", "taxinv.request", "taxinv.manage"] },
  { th: "ชีตงาน (Excel ในแอป)", en: "Sheets (in-app Excel)", zh: "工作表（应用内 Excel）", keys: ["sheet.use", "sheet.share", "sheet.apply", "sheet.history", "sheet.revert", "sheet.ai", "sheet.limit_manage"] },
];

// Record<PermissionKey,…> → ถ้าเพิ่มคีย์ใหม่ใน permissions.ts แต่ลืมใส่ป้ายตรงนี้ TypeScript จะ error ทันที
export const PERM_LABEL: Record<PermissionKey, { th: string; en: string; zh: string }> = {
  "pos.gift_decline": { th: "เอาของแถมแคมเปญออก / ลดจำนวน (ของหมด · ลูกค้าไม่รับ)", en: "Remove / reduce campaign gifts (out of stock · declined)", zh: "移除/减少活动赠品（缺货·顾客不要）" },
  "pos.discount": { th: "ให้ส่วนลด", en: "Give discount", zh: "折扣" },
  "finance.view": { th: "ดูการเงิน / รับชำระ", en: "View finance / payments", zh: "查看财务" },
  "finance.docs_export": { th: "ดาวน์โหลด/คัดลอกเอกสารแนบของบิล Lark (สลิปมีข้อมูลธนาคาร · ต้องดูการเงินได้ด้วย)", en: "Download/copy Lark bill attachments (contain bank details · needs finance view)", zh: "下载/复制 Lark 单据附件（含银行信息 · 需财务查看权限）" },
  "receipt.manage": { th: "ตั้งค่าแม่แบบใบเสร็จรายแบรนด์ (โลโก้ ข้อมูลบริษัท เงื่อนไขรับประกัน)", en: "Manage per-brand receipt templates", zh: "管理品牌收据模板" },
  "edc.manage": { th: "จัดการทะเบียนเครื่อง EDC + ดูเลข MID/TID เต็ม + นำเข้าไฟล์ธนาคาร", en: "Manage EDC registry (full MID/TID, import)", zh: "管理EDC设备（完整MID/TID）" },
  "edc.mdr_manage": { th: "ตั้งอัตราค่าธรรมเนียมบัตร (MDR)", en: "Manage card fee rates (MDR)", zh: "设置刷卡手续费率" },
  "report.share": { th: "แชร์รายงานเป็นลิงก์ภาพนิ่ง (เปิดได้โดยไม่ต้องล็อกอิน)", en: "Share report snapshot links", zh: "分享报表链接" },
  "period.close": { th: "ปิดงวดบัญชี (รายเดือน)", en: "Close accounting period", zh: "结账" },
  "period.reopen": { th: "เปิดงวดที่ปิดแล้ว (ต้องระบุเหตุผล)", en: "Reopen closed period", zh: "反结账" },
  "dashboard.view": { th: "แดชบอร์ด", en: "Dashboard", zh: "仪表盘" },
  "work.view": { th: "งานของฉัน + ปฏิทินขาย", en: "My work + sales calendar", zh: "我的工作" },
  "sales.view": { th: "หน้ายอดขาย", en: "Sales page", zh: "销售页" },
  "sales.trace": { th: "ดูแผนภาพที่มาของบิล (ที่มา→โปร→ชำระ→สต๊อก→JST→แต้ม→คืน)", en: "Order trace diagram", zh: "订单来源图" },
  "product.view": { th: "ดูรายการสินค้า", en: "View products", zh: "查看商品" },
  "document.view": { th: "เอกสาร", en: "Documents", zh: "单据" },
  "approval.view": { th: "รายการรออนุมัติ", en: "Approvals inbox", zh: "待审批" },
  "deferred_sale.manage": { th: "บิลรอปิด", en: "Deferred sales", zh: "待结单据" },
  "campaign.manage": { th: "แคมเปญ / คูปอง", en: "Campaigns / coupons", zh: "活动/优惠券" },
  "campaign.map": { th: "แผนผังสินค้า-ของแถมที่ผูกกัน", en: "Linked products & gifts map", zh: "商品-赠品关联图" },
  "loyalty.manage": { th: "ตั้งค่าแต้มสะสม (รายแบรนด์/กฎพิเศษ)", en: "Loyalty points rules", zh: "积分规则" },
  "display.manage": { th: "จอลูกค้า / แบนเนอร์", en: "Customer display", zh: "客显屏" },
  "integration.manage": { th: "เชื่อมคลังกลาง (OneWarehouse)", en: "OneWarehouse integration", zh: "中央仓对接" },
  "integration.reconcile": { th: "ตรวจความตรงกัน POS↔คลังกลาง↔JST", en: "POS↔OW↔JST reconciliation", zh: "POS↔中央仓↔JST 核对" },
  "pos.sell": { th: "ขายสินค้า", en: "Sell", zh: "销售" },
  "pickup.handover": { th: "ส่งมอบสินค้าที่ลูกค้ามารับภายหลัง", en: "Hand over pickup orders", zh: "交付待取货订单" },
  "pos.price_override": { th: "แก้ราคา", en: "Override price", zh: "改价" },
  "pos.void": { th: "ยกเลิกบิล", en: "Void bill", zh: "作废单据" },
  "pos.reprint": { th: "พิมพ์ซ้ำ", en: "Reprint", zh: "重新打印" },
  "pos.open_drawer": { th: "เปิดลิ้นชัก", en: "Open drawer", zh: "打开钱箱" },
  "pos.quotation": { th: "ใบเสนอราคา", en: "Quotation", zh: "报价单" },
  "return.create": { th: "รับคืนสินค้า", en: "Accept return", zh: "受理退货" },
  "return.approve": { th: "อนุมัติคืน", en: "Approve return", zh: "审批退货" },
  "return.view": { th: "รายงานคืน/เปลี่ยนสินค้า (หลังบ้าน)", en: "Returns & exchanges report", zh: "退换货报表" },
  "return.policy_manage": { th: "ตั้งนโยบายรับคืนรายแบรนด์ (จำนวนวัน · ต้องอนุมัติ)", en: "Manage return policy per brand", zh: "设置品牌退货政策" },
  "return.paperwork": { th: "บันทึกงานเอกสารคืน/เปลี่ยน (เลข OA · ใบลดหนี้บัญชี)", en: "Return paperwork (OA · accounting CN)", zh: "退换货单据（OA·会计贷项单）" },
  "inventory.view": { th: "ดูสต็อก", en: "View stock", zh: "查看库存" },
  "inventory.adjust": { th: "ปรับสต็อก", en: "Adjust stock", zh: "库存调整" },
  "inventory.hold": { th: "กันสต๊อก (ไม่ให้ขาย)", en: "Hold stock (not for sale)", zh: "锁定库存" },
  "inventory.count": { th: "นับสต็อก", en: "Count stock", zh: "盘点" },
  "inventory.adjust_approve": { th: "อนุมัติใบขอปรับสต็อก (ของเสีย/หาย/พบเพิ่ม)", en: "Approve stock adjustment", zh: "审批库存调整" },
  "inventory.count_approve": { th: "อนุมัติผลนับสต็อก (ปรับยอด)", en: "Approve stock count", zh: "审批盘点" },
  "form.fill": { th: "กรอกแบบฟอร์มประเมินสาขา", en: "Fill in store forms", zh: "填写门店表单" },
  "form.send": { th: "เลือกคนรับผลฟอร์มเพิ่มเอง และบันทึกชุดคนรับของสาขา", en: "Choose who else gets form results and save branch recipient sets", zh: "自行选择表单结果接收人并保存门店接收人组合" },
  "form.plan": { th: "มอบงานสาขา เลือกคนทำ และดูปฏิทินของทีม", en: "Assign store tasks and see team calendars", zh: "分派门店任务并查看团队日历" },
  "form.manage": { th: "สร้าง/แก้แม่แบบฟอร์มของแบรนด์", en: "Create and edit brand form templates", zh: "创建/编辑品牌表单模板" },
  "form.publish": { th: "เปิดแบบฟอร์มเป็นลิงก์สาธารณะ (ไม่ต้องล็อกอิน)", en: "Open forms as public links (no sign-in)", zh: "将表单开放为公开链接（无需登录）" },
  "form.review": { th: "ตรวจผลประเมินสาขา และดูปฏิทินของทีม", en: "Review store results and see team calendars", zh: "审核门店结果并查看团队日历" },
  "form.view": { th: "ดูผลแบบฟอร์มและรายงานขายประจำวัน", en: "View form results and daily sales reports", zh: "查看表单结果与每日销售报告" },
  "sales.target": { th: "ตั้งเป้ายอดขายรายสาขา", en: "Set branch sales targets", zh: "设置门店销售目标" },
  "traffic.log": { th: "บันทึกลูกค้าเข้าร้าน", en: "Log store visitors", zh: "登记进店客流" },
  "traffic.view": { th: "ดูรายงานลูกค้าเข้าร้าน × ยอดขาย", en: "View traffic vs sales report", zh: "查看客流与销售报表" },
  "inventory.count_plan": { th: "ตั้งตารางนับสต๊อก", en: "Schedule stock counts", zh: "设置盘点计划" },
  "inventory.count_ai": { th: "AI สืบหาสาเหตุผลต่างรอบนับ", en: "AI count-variance investigation", zh: "AI 追查盘点差异原因" },
  "transfer.request": { th: "ขอโอนย้าย", en: "Request transfer", zh: "申请调货" },
  "pos.sn_fix": { th: "แก้ SN บิลรอแก้ SN (หน้าร้าน)", en: "Fix SNs on bills awaiting SN (POS)", zh: "门店修正待补序列号单据" },
  "transfer.request_sn": { th: "ขอโอนเข้าสาขาจากการสแกน SN (หน้าร้าน → คลังกลาง)", en: "Request a transfer from an SN scan (POS → OneWarehouse)", zh: "扫描 SN 后申请调货到门店" },
  "transfer.approve": { th: "อนุมัติโอน", en: "Approve transfer", zh: "审批调货" },
  "transfer.receive": { th: "รับของโอน", en: "Receive transfer", zh: "接收调货" },
  "shift.open": { th: "เปิดกะ", en: "Open shift", zh: "开班" },
  "shift.close": { th: "ปิดกะ", en: "Close shift", zh: "交班" },
  "shift.force_close": { th: "ปิดกะแทน", en: "Force close shift", zh: "强制交班" },
  "cash.adjust": { th: "ปรับเงินสด", en: "Adjust cash", zh: "现金调整" },
  "report.employee_perf": { th: "ดู performance", en: "View performance", zh: "查看绩效" },
  "report.compare": { th: "เปรียบเทียบ (สินค้า/แบรนด์/สาขา/พนักงาน)", en: "Compare (products/brands/branches/staff)", zh: "对比分析" },
  "report.cost": { th: "ดูต้นทุน", en: "View cost", zh: "查看成本" },
  "report.gross_profit": { th: "ดูกำไร", en: "View profit", zh: "查看利润" },
  "report.discount": { th: "ประวัติส่วนลดรายบิล (แคมเปญ/คูปอง/พนักงาน → JST)", en: "Discount history per bill", zh: "折扣明细" },
  "admin.employee_manage": { th: "จัดการพนักงาน", en: "Manage employees", zh: "管理员工" },
  "admin.permission_manage": { th: "กำหนดสิทธิ์ (แอดมิน)", en: "Manage permissions (admin)", zh: "权限管理（管理员）" },
  "admin.product_manage": { th: "จัดการสินค้า", en: "Manage products", zh: "管理商品" },
  "product.cost_manage": { th: "นำเข้า/แก้ต้นทุนสินค้า", en: "Import / edit product costs", zh: "导入/修改成本" },
  "chat.use": { th: "แชทกับเพื่อนร่วมงานในแอป (ส่งข้อความ ไฟล์ · ส่งข้อมูลจากชีตต้องมีสิทธิ์แชร์ชีตด้วย)", en: "In-app chat with colleagues (messages, files · sending sheet data also needs sheet sharing)", zh: "应用内聊天（消息、文件 · 发送工作表数据还需共享权限）" },
  "chat.requests": { th: "เห็น/แชร์/ตัดสินคำขออนุมัติในแชท (ตัดสินได้เฉพาะเรื่องที่มีสิทธิ์อนุมัติอยู่แล้ว)", en: "See, share and decide approval requests in chat (only those they may already approve)", zh: "在聊天中查看/分享/审批申请（仅限已有审批权限的事项）" },
  "chat.profile": { th: "กดดูโปรไฟล์เพื่อนร่วมงานในแชท (ตำแหน่ง แผนก หัวหน้า สาขา · อีเมลเห็นเฉพาะผู้จัดการพนักงาน)", en: "Open colleagues' profiles in chat (title, department, manager, branch · email only for staff managers)", zh: "在聊天中查看同事资料（职位、部门、上级、门店 · 邮箱仅员工管理者可见）" },
  "chat.sticker": { th: "เพิ่มและส่งสติกเกอร์ในแชท", en: "Add and send stickers in chat", zh: "在聊天中添加和发送贴纸" },
  "chat.translate": { th: "แปลภาษาในแชท ไทย อังกฤษ จีน (ข้อความที่แปลส่งให้ AI ภายนอกประมวลผล)", en: "Translate chat between Thai, English and Chinese (text is processed by an outside AI service)", zh: "聊天翻译：泰、英、中（内容由外部 AI 服务处理）" },
  "profile.edit": { th: "แก้โปรไฟล์ตัวเอง (รูป ชื่อเล่น เบอร์ติดต่อ)", en: "Edit own profile (photo, nickname, contact number)", zh: "编辑自己的资料（头像、昵称、联系电话）" },
  "chat.group": { th: "สร้างกลุ่มแชทและตั้งค่ากลุ่ม (ชื่อ รูป รายละเอียด ผู้ดูแล กติกา)", en: "Create chat groups and change their settings (name, photo, description, admins, rules)", zh: "创建群组并修改群设置（名称、头像、简介、管理员、规则）" },
  "guide.view": { th: "ดูคู่มือการใช้งานในแอป", en: "Use in-app guides", zh: "使用应用内指南" },
  "guide.manage": { th: "กำหนดการเรียน/ข้อสอบ และดูผลทุกคน", en: "Assign training, edit quizzes & see everyone's results", zh: "分配培训、编辑试题并查看所有人成绩" },
  "product.sale_block": { th: "ระงับขายสินค้า (ทุกสาขา/บางสาขา)", en: "Block product sales (all/some branches)", zh: "停售商品" },
  "product.bulk_activate": { th: "ตรวจและเปิดขายหลายรายการ", en: "Review & enable many products", zh: "批量审核上架" },
  "auth.pin_switch": { th: "สลับเข้าบัญชีพนักงานด้วย PIN (เฉพาะเจ้าของกิจการ)", en: "Switch into a staff account by PIN (owners only)", zh: "用 PIN 切换到员工账号（仅企业主）" },
  "sale.pending_item": { th: "ขายสินค้าที่ยังไม่มี SKU ในระบบ", en: "Sell items not yet in the system", zh: "销售系统中尚无 SKU 的商品" },
  "product.add_from_transfer": { th: "เพิ่มสินค้าเข้า POS จากใบโอน (สินค้าที่ยังไม่มีในระบบ · ข้อมูลจากคลังกลาง)", en: "Add missing products from transfers", zh: "从调拨单添加缺失商品" },
  "product.pending_map": { th: "ผูก SKU สินค้ารอผูก", en: "Map pending items to SKUs", zh: "为待绑定商品绑定 SKU" },
  "admin.branch_manage": { th: "จัดการสาขา", en: "Manage branches", zh: "管理门店" },
  "admin.settings": { th: "ตั้งค่าระบบ", en: "System settings", zh: "系统设置" },
  "audit.view": { th: "ดู audit log", en: "View audit log", zh: "查看审计日志" },
  "presence.view": { th: "ดูว่าใครออนไลน์อยู่หน้าไหน", en: "See who's online & where", zh: "查看在线成员及所在页面" },
  "sales.annotate_own": { th: "กรอกคอลัมน์เพิ่มเองในยอดขาย เฉพาะบิลที่ตัวเองขาย", en: "Fill sales custom columns on own bills only", zh: "仅可为自己的账单填写销售自定义列" },
  "sales.annotate": { th: "เพิ่มคอลัมน์/กรอกข้อมูลในตารางยอดขาย", en: "Add columns & fill data in sales sheet", zh: "在销售表中添加列/填写数据" },
  "admin.access": { th: "เข้าหลังบ้าน (/admin) — ปิด = ใช้ได้แค่หน้าขาย", en: "Back-office access (/admin)", zh: "进入后台" },
  "customer.view": { th: "ดูข้อมูลลูกค้า (ชื่อ/เบอร์/ประวัติซื้อ)", en: "View customer data", zh: "查看客户资料" },
  "customer.manage": { th: "จัดการลูกค้า", en: "Manage customers", zh: "管理客户" },
  "customer.insights": { th: "วิเคราะห์ CRM (กลุ่มลูกค้า/การกลับมาซื้อ/รายชื่อติดตาม)", en: "CRM insights (segments, retention, follow-up lists)", zh: "CRM 分析" },
  "tax.issue_full": { th: "ออกใบกำกับเต็มรูป", en: "Issue full tax invoice", zh: "开具增值税专用发票" },
  "price.list": { th: "ตั้งราคาหลัก (List price)", en: "Set list price", zh: "设置标价" },
  "price.period": { th: "ตั้งราคาช่วงเวลา / ราคาประจำเดือน", en: "Set period prices", zh: "设置时段价格" },
  "price.type_manage": { th: "เพิ่ม/ปิดประเภทราคา (ป้ายของราคาช่วงเวลา เช่น ราคาแฟลชเซล)", en: "Add/disable price types (labels for period prices, e.g. Flash sale)", zh: "添加/停用价格类型（时段价格的标签）" },
  "film.manage": { th: "ตั้งค่างานติดฟิล์มรถ (ราคา/ม้วน/รุ่นรถ/เงื่อนไข)", en: "Car film setup (prices/rolls/models/rules)", zh: "汽车贴膜设置（价格/膜卷/车型/规则）" },
  "commission.manage": { th: "ตั้งค่าคอมมิชชัน", en: "Manage commission rules", zh: "管理佣金规则" },
  "commission.view": { th: "ดูรายงานค่าคอม", en: "View commission report", zh: "查看佣金报表" },
  "commission.self": { th: "ดูค่าคอมของตัวเอง — ค่าเริ่มต้นปิด (ทุกตำแหน่ง รวมเจ้าของ/HQ · ติ๊กให้รายคน)", en: "View own commission — off by default (every role incl. owner/HQ · grant per person)", zh: "查看本人佣金 — 默认关闭（所有职位含企业主/总部 · 需逐人开启）" },
  "sheet.use": { th: "ใช้ชีตงาน — เปิด/นำเข้า/สร้าง/แก้ไฟล์ของตัวเองและที่แชร์ให้", en: "Use sheets — open, import, create & edit own/shared files", zh: "使用工作表 — 打开/导入/创建/编辑自己的及共享的文件" },
  "sheet.share": { th: "แชร์ชีตงานให้ทีม/รายคน/กลุ่ม", en: "Share sheets with team, people or groups", zh: "向团队/个人/小组共享工作表" },
  "sheet.apply": { th: "นำข้อมูลจากชีตไปอัปเดตระบบ (ราคา/ต้นทุน — ต้องมีสิทธิ์ของข้อมูลนั้นด้วย)", en: "Apply sheet data to the system (prices/costs; also needs that data permission)", zh: "将工作表数据更新到系统（价格/成本 — 还需该数据的权限）" },
  "sheet.history": { th: "ดูประวัติการแก้ชีตงานแบบละเอียด (ใครแก้ช่องไหน เดิม → ใหม่) — เฉพาะไฟล์ที่แก้ได้", en: "View detailed sheet change history (who changed which cell, old → new) — files you can edit", zh: "查看工作表详细修改历史（谁改了哪个单元格，原 → 新）— 仅限可编辑的文件" },
  "sheet.ai": { th: "AI ช่วยทำในชีต — เขียน/อธิบายสูตร จัดข้อมูล ตรวจข้อผิดพลาด สรุป (เสนอเป็นตัวอย่าง ผู้ใช้กดรับเอง · ปิดบังข้อมูลส่วนบุคคล)", en: "AI assist in sheets — write/explain formulas, clean data, find errors, summarise (shown as a preview; you accept · personal data masked)", zh: "工作表 AI 助手 — 编写/解释公式、整理数据、查错、汇总（先预览后由用户确认 · 隐去个人信息）" },
  "sheet.limit_manage": { th: "ขยายเพดานจำนวนช่องรายไฟล์ (ไฟล์ทั่วไปค่าเริ่ม 200,000 ช่อง · สูงสุดเท่าเพดานทางเทคนิค) — ผู้ใช้ที่ชีตเกินจะถูกแนะนำให้แจ้งผู้ดูแล", en: "Raise a sheet's cell limit (default 200,000 cells for regular files, up to the technical maximum) — users over the limit are told to ask an admin", zh: "提高单个工作表的单元格上限（普通文件默认 200,000，最高至技术上限）— 超限用户会被提示联系管理员" },
  "sheet.revert": { th: "ย้อนการแก้/กู้คืนเวอร์ชันชีตงาน + ย้อนการนำไปใช้กับระบบ (ย้อนระบบต้องมีสิทธิ์ราคา/ต้นทุนด้วย) · เจ้าของไฟล์ทำได้เสมอ", en: "Revert sheet edits / restore versions + undo applies to the system (system undo also needs price/cost permission) · file owners always can", zh: "撤销工作表修改/恢复版本 + 撤销应用到系统（撤销系统还需价格/成本权限）· 文件所有者始终可以" },
  "tax.credit_note": { th: "ออกใบลดหนี้ (ลดราคา/คืนเงินหลังขาย)", en: "Issue credit note", zh: "开具红字发票" },
  "taxinv.request": { th: "รับคำขอใบกำกับภาษีจากลูกค้า (หน้าร้าน)", en: "Take tax invoice requests (store)", zh: "受理税票申请（门店）" },
  "taxinv.manage": { th: "จัดการคิวคำขอใบกำกับภาษี (บันทึกเลขที่/ไฟล์/ยกเลิก · วันหยุด)", en: "Manage tax invoice request queue", zh: "管理税票申请队列" },
};

export const STATE_META: Record<FourState, { th: string; en: string; zh: string; glyph: string }> = {
  inherit: { th: "ตาม role", en: "By role", zh: "按角色", glyph: "–" },
  allow: { th: "อนุญาต", en: "Allow", zh: "允许", glyph: "✓" },
  approval: { th: "อนุมัติก่อน", en: "Needs approval", zh: "需审批", glyph: "~" },
  deny: { th: "ห้าม", en: "Deny", zh: "禁止", glyph: "✕" },
};

export const ALL_KEYS: PermissionKey[] = PERM_GROUPS.flatMap((g) => g.keys);
/** คีย์ที่มีใน permissions.ts แต่ยังไม่อยู่ในกลุ่มใดในหน้าสิทธิ์ (ควรว่างเสมอ — มีเทสต์เช็ก) */
export const UNGROUPED_KEYS: PermissionKey[] = PERMISSION_KEYS.filter((k) => !ALL_KEYS.includes(k));
export const CYCLE: Record<FourState, FourState> = { inherit: "allow", allow: "deny", deny: "inherit", approval: "inherit" };

export function baseEffect(role: EmployeeRole, key: PermissionKey): PermissionEffect {
  return ROLE_MATRIX[role]?.[key]?.effect ?? "deny";
}

/** สถานะที่มีผลจริง = override ถ้าตั้งไว้ ไม่งั้นตกลงมาเป็น baseEffect ตาม role */
export function effectiveEffect(role: EmployeeRole, overrides: Record<string, PermissionEffect> | null | undefined, key: PermissionKey): PermissionEffect {
  const ov = overrides?.[key];
  return ov ?? baseEffect(role, key);
}

/** payload มาตรฐานสำหรับ POST /api/admin/users (ต้อง login SSO-admin จริง) */
export async function saveUserGrant(body: Record<string, unknown>): Promise<Response | null> {
  return fetch("/api/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
}
