// =====================================================================
// ที่มาของชีต (source policy) — "นำไปใช้กับระบบ" ต้องตรงกับสิ่งที่เปิดมา · ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์ (ไม่มี import ฝั่งเดียว)
//   ทุกที่ที่เปิดชีตได้ (ปุ่ม "เปิดใน Excel ของแอป" ทุกหน้า + แม่แบบ) ประกาศชนิดไว้ที่นี่ที่เดียว:
//     template        = ข้อมูลหลักที่แก้แล้วนำไปใช้ได้ "ผ่านแม่แบบ" (ราคา/ต้นทุน/ข้อมูลสินค้า …) — ตรวจสิทธิ์/แบรนด์ด้วยเส้นทางเดิมของระบบ
//     editable-fields = แก้ได้เฉพาะบางคอลัมน์ที่ผูกฟิลด์ระบบตอนเปิด (เช่น คอลัมน์ที่เพิ่มเองในตารางยอดขาย) · ข้อมูลบิลจริงล็อก
//                       + สิทธิ์ราย "บิล": แบรนด์/สาขาที่เห็น · มีแค่ "เฉพาะบิลของตัวเอง" = แก้ได้เฉพาะบิลที่ตัวเองขาย/บันทึก
//     snapshot        = ภาพนิ่งของรายงาน (ยอดขาย/เงิน/คืนสินค้า/คูปอง/สมุดสต๊อก/ค่าคอม/เอกสาร …) — แก้ในชีตได้ (สำเนาทำงานส่วนตัว)
//                       แต่ไม่มีทางกลับเข้าระบบ: ไม่มีปุ่มนำไปใช้ · เซิร์ฟเวอร์ปฏิเสธการนำไปใช้/ผูกแม่แบบ
//     free            = ไฟล์ที่ผู้ใช้สร้างเอง/นำเข้า (หน้า ชีตงาน) — นำไปใช้แบบจับคู่คอลัมน์ (ราคา/ต้นทุน) หรือผูกแม่แบบได้ตามสิทธิ์
//   ไฟล์ที่ผูกแม่แบบแล้ว = template เสมอ (แม่แบบผูกเป้าหมายตอนสร้าง เช่น แคมเปญ X/รอบนับ Y — เปลี่ยนเป้าหมายภายหลังไม่ได้)
//   เซิร์ฟเวอร์บังคับใช้ชุดเดียวกัน: lib/server/sheet-source-policy (นำไปใช้คอลัมน์ · ผูกแม่แบบ · บันทึก "applied")
// =====================================================================
export type T3 = { th: string; en: string; zh: string };
export type SourceKind = "template" | "editable-fields" | "snapshot" | "free";
/** แม่แบบ/เป้าหมายที่นำไปใช้ได้: price/cost = จับคู่คอลัมน์ (ApplyDialog) · อื่น ๆ = ผูกแม่แบบ id นั้น */
export type ApplyTarget = "price" | "cost" | "stock_count" | "campaign_sku" | "product_bulk" | "commission" | "transfer_request";
export type SourceDef = {
  id: string;
  /** path (ไม่รวม ?query) ขึ้นต้นด้วยค่าใดค่าหนึ่ง · "#ส่วน" ต้องตรงทั้งคำ */
  match: string[];
  kind: SourceKind;
  label: T3;
  /** template/free: ผูกแม่แบบ/นำไปใช้แบบจับคู่คอลัมน์ได้กับเป้าหมายเหล่านี้ */
  targets?: ApplyTarget[];
  /** editable-fields: ฟิลด์ระบบที่ผูกได้ */
  fields?: "sales_fields";
  /** ทำไมข้อมูลนี้แก้กลับเข้าระบบไม่ได้ (คำอธิบายบนกุญแจ) */
  why: T3;
  /** อยากเปลี่ยนในระบบจริงต้องทำที่ไหน */
  hint?: T3;
};
const t3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });

const WHY = {
  money: t3("ยอดเงินจากบิลจริง แก้ไม่ได้", "Amounts come from real bills — can't be changed", "金额来自真实账单，无法修改"),
  stock: t3("ยอดสต๊อกมาจากสมุดสต๊อก — เปลี่ยนได้ผ่านนับ/ปรับ/โอนย้ายเท่านั้น", "Stock comes from the stock ledger — change it via count/adjust/transfer only", "库存来自库存账，只能通过盘点/调整/调拨修改"),
  report: t3("ภาพนิ่งของรายงาน ณ ตอนเปิด — แก้ในชีตไม่กระทบระบบ", "Report snapshot at open time — edits don't affect the system", "打开时的报表快照 — 修改不影响系统"),
  doc: t3("เอกสารที่ออกแล้วแก้ไม่ได้ — ออกใบลดหนี้/เอกสารใหม่ที่หน้าเอกสาร", "Issued documents can't be edited — issue a credit note/new document instead", "已开具的单据不可修改"),
  log: t3("ประวัติ/บันทึกตรวจสอบ แก้ไม่ได้", "History/audit logs can't be edited", "历史/审计记录不可修改"),
  commission: t3("ผลค่าคอมคำนวณจากบิลจริงตามแผน — แก้ที่แผนค่าคอม (แม่แบบ) แล้วคำนวณใหม่", "Commission results are computed from bills and the plan — edit the plan template instead", "佣金结果由账单和方案计算 — 请修改方案模板"),
  transfer: t3("สถานะ/จำนวนในใบโอนมาจากขั้นตอนจริง (อนุมัติ/สแกน/รับ) — แก้ที่หน้าโอนย้าย", "Transfer status/quantities come from the real flow (approve/scan/receive) — act on the transfers page", "调拨状态/数量来自实际流程 — 请在调拨页操作"),
  customer: t3("ข้อมูลลูกค้า/สมาชิกแก้ที่หน้าลูกค้า", "Customer data is edited on the customers page", "顾客资料请在顾客页修改"),
  bill: t3("ข้อมูลบิลจริง (ยอด/สินค้า/สาขา/คน) ล็อก — แก้ได้เฉพาะคอลัมน์ที่เพิ่มเอง", "Real bill data (amounts/items/branch/people) is locked — only custom columns can be edited", "真实账单数据已锁定 — 仅自定义列可改"),
} as const;

/** ทะเบียนที่มา — เรียงจากเจาะจงไปกว้าง (ตัวแรกที่ตรงชนะ) · ไม่ตรงอะไรเลย = snapshot (ปลอดภัยไว้ก่อน) */
export const SOURCE_POLICIES: SourceDef[] = [
  // ── ไฟล์ของผู้ใช้เอง ──
  { id: "sheets", match: ["/admin/sheets"], kind: "free", label: t3("ชีตงาน (สร้าง/นำเข้าเอง)", "Sheets (created/imported)", "工作表（自建/导入）"), targets: ["price", "cost", "stock_count", "campaign_sku", "product_bulk", "commission", "transfer_request"], why: WHY.report },
  // ── ข้อมูลหลัก (นำไปใช้ผ่านแม่แบบ) ──
  { id: "products_stock", match: ["/admin/products#stock"], kind: "snapshot", label: t3("สต๊อกรายสาขา", "Branch stock", "门店库存"), why: WHY.stock, hint: t3("ปรับสต๊อก: นับสต๊อก / ปรับยอด / โอนย้าย", "Change stock via count / adjust / transfer", "通过盘点/调整/调拨修改库存") },
  { id: "products_commission", match: ["/admin/products#commission"], kind: "snapshot", label: t3("ผลค่าคอม", "Commission results", "佣金结果"), why: WHY.commission },
  { id: "products", match: ["/admin/products", "/admin/catalog-sync"], kind: "template", label: t3("สินค้า / ราคา", "Products / prices", "商品 / 价格"), targets: ["price", "cost", "product_bulk", "commission"], why: t3("ข้อมูลหลักของสินค้า — นำไปใช้ผ่านแม่แบบราคา/ต้นทุน/ข้อมูลสินค้า ตามสิทธิ์และแบรนด์ของคุณ", "Product master data — apply via the price/cost/product templates within your permissions and brands", "商品主数据 — 按权限与品牌通过模板应用") },
  { id: "campaigns", match: ["/admin/campaigns", "/admin/discounts"], kind: "snapshot", label: t3("แคมเปญ", "Campaigns", "活动"), why: t3("รายการแคมเปญ ณ ตอนเปิด — แก้หัวแคมเปญที่หน้าแคมเปญ", "Campaign list at open time — edit the campaign on its page", "打开时的活动列表 — 请在活动页修改"), hint: t3("แก้สินค้าในแคมเปญ: สร้างชีตแม่แบบ “สินค้าในแคมเปญ” จากแคมเปญนั้น (ผูกแคมเปญตอนเปิด)", "To edit a campaign's SKUs: create a “Campaign SKUs” template sheet from that campaign (bound at open)", "修改活动商品：从该活动创建“活动商品”模板") },
  // ── แก้ได้บางคอลัมน์ ──
  { id: "sales", match: ["/admin/sales"], kind: "editable-fields", fields: "sales_fields", label: t3("ยอดขาย", "Sales", "销售"), why: WHY.bill, hint: t3("คอลัมน์ที่เพิ่มเองในตารางยอดขาย (ป้ายสีเหลือง) แก้แล้วนำกลับเข้าระบบได้ตามสิทธิ์", "Custom columns of the sales sheet (yellow) can be applied back within your rights", "销售表自定义列可按权限应用回系统") },
  // ── ภาพนิ่ง ──
  { id: "finance", match: ["/admin/finance", "/admin/payments", "/admin/periods", "/admin/deferred-sales"], kind: "snapshot", label: t3("การเงิน", "Finance", "财务"), why: WHY.money },
  { id: "returns", match: ["/admin/returns"], kind: "snapshot", label: t3("คืน/เปลี่ยนสินค้า", "Returns", "退换货"), why: WHY.money },
  { id: "coupons", match: ["/admin/coupons"], kind: "snapshot", label: t3("การใช้คูปอง", "Coupon usage", "优惠券使用"), why: WHY.money },
  { id: "commission", match: ["/admin/commission"], kind: "snapshot", label: t3("ผลค่าคอม", "Commission results", "佣金结果"), why: WHY.commission },
  { id: "documents", match: ["/admin/documents"], kind: "snapshot", label: t3("เอกสาร", "Documents", "单据"), why: WHY.doc },
  { id: "stock", match: ["/admin/inventory", "/admin/movement", "/admin/serials", "/admin/work", "/admin/tasks", "/pos/stock", "/pos/count", "/pos/adjust", "/pos/receive", "count-day", "count-month"], kind: "snapshot", label: t3("สต๊อก / นับสต๊อก", "Stock / counts", "库存 / 盘点"), why: WHY.stock, hint: t3("กรอกผลนับเข้าระบบ: ใช้แม่แบบ “ผลนับสต๊อก” จากรอบนับ", "To record counts use the “Stock count results” template from a count run", "录入盘点请使用“盘点结果”模板") },
  { id: "transfers", match: ["/admin/transfers", "/pos/transfers", "/share/transfer"], kind: "snapshot", label: t3("โอนย้าย", "Transfers", "调拨"), why: WHY.transfer, hint: t3("ขอโอนหลายรายการ: ใช้แม่แบบ “ขอโอนสินค้าเข้าสาขา” (สร้างคำขอรออนุมัติ)", "To request many items use the “Transfer requests” template (creates requests awaiting approval)", "批量申请请使用“调拨申请”模板") },
  { id: "customers", match: ["/admin/customers", "/admin/loyalty"], kind: "snapshot", label: t3("ลูกค้า / สะสมแต้ม", "Customers / loyalty", "顾客 / 积分"), why: WHY.customer },
  { id: "logs", match: ["/admin/audit", "/admin/activity", "/admin/approvals", "/admin/onewarehouse", "/admin/system-status"], kind: "snapshot", label: t3("ประวัติ / ตรวจสอบ", "Logs / audit", "日志 / 审计"), why: WHY.log },
  { id: "pos_orders", match: ["/pos/orders", "/pos/recovery", "/pos/holds", "/pos/pickups", "/pos/returns", "/pos/sell", "/pos/quotations", "/pos/deferred-sales", "/pos/shift"], kind: "snapshot", label: t3("บิลหน้าร้าน", "Store bills", "门店账单"), why: WHY.money },
  { id: "reports", match: ["/admin/insights", "/dashboard", "/admin/compare", "/admin/employees", "/admin/learning", "/admin/chat", "/admin/stores", "/admin/dataverse", "/admin", "/pos", "/share"], kind: "snapshot", label: t3("รายงาน", "Report", "报表"), why: WHY.report },
];
const DEFAULT_SNAPSHOT: SourceDef = { id: "report", match: [], kind: "snapshot", label: t3("รายงาน", "Report", "报表"), why: WHY.report };
const FREE: SourceDef = SOURCE_POLICIES[0];

/** ที่มา → path ที่ใช้จับคู่ (ตัด ?query · คง #ส่วน) */
export function normSource(src: string | null | undefined): string {
  const s = String(src ?? "").trim();
  if (!s) return "";
  const hash = s.indexOf("#");
  const q = s.indexOf("?");
  const path = q >= 0 && (hash < 0 || q < hash) ? s.slice(0, q) : hash >= 0 ? s.slice(0, hash) : s;
  return `${path.replace(/\/+$/, "") || "/"}${hash >= 0 ? s.slice(hash) : ""}`;
}
const matches = (src: string, m: string) => {
  if (m.includes("#")) return src === m || src.startsWith(`${m}/`);
  const path = src.split("#")[0];
  return path === m || path.startsWith(`${m}/`);
};
/** นิยามที่มาของชีต — ไม่มีที่มา/หน้าชีตงาน = ไฟล์ของผู้ใช้ (free) · ไม่รู้จัก = ภาพนิ่ง */
export function sourceDef(src: string | null | undefined): SourceDef {
  const s = normSource(src);
  if (!s) return FREE;
  return SOURCE_POLICIES.find((d) => d.match.some((m) => matches(s, m))) ?? DEFAULT_SNAPSHOT;
}

export type SourcePolicy = {
  def: SourceDef;
  kind: SourceKind;
  /** ไฟล์ผูกแม่แบบแล้ว (id แม่แบบ) */
  template: string | null;
  /** editable-fields: มีคอลัมน์ที่ผูกฟิลด์ระบบตอนเปิดไหม (ไม่มี = เป็นภาพนิ่ง) */
  bound: boolean;
};
/** นโยบายของไฟล์ (source + แม่แบบที่ผูก + การผูกคอลัมน์ตอนเปิด) */
export function policyOf(row: { source: string | null | undefined; template?: { id?: unknown } | null; source_meta?: { kind?: unknown } | null }): SourcePolicy {
  const def = sourceDef(row.source);
  const tpl = row.template && typeof row.template.id === "string" ? row.template.id : null;
  if (tpl) return { def, kind: "template", template: tpl, bound: true };
  if (def.kind === "editable-fields") {
    const bound = !!row.source_meta && row.source_meta.kind === def.fields;
    return { def, kind: bound ? "editable-fields" : "snapshot", template: null, bound };
  }
  return { def, kind: def.kind, template: null, bound: false };
}
/** นำไปใช้แบบจับคู่คอลัมน์ (ApplyDialog: ราคา/ต้นทุน) ได้ไหม — เฉพาะไฟล์ของผู้ใช้/ข้อมูลหลักที่ประกาศเป้าหมายนั้น */
export function genericApplyAllowed(p: SourcePolicy, target: "price" | "cost"): boolean {
  if (p.kind === "template") return p.template === target || (!p.template && !!p.def.targets?.includes(target));
  return (p.kind === "free" || p.def.kind === "template") && !!p.def.targets?.includes(target);
}
/** ผูกแม่แบบ (bind_template) ได้ไหม — ภาพนิ่ง/แก้บางคอลัมน์ผูกไม่ได้ (กันเอาข้อมูลรายงานไปนำเข้าระบบ) */
export function bindAllowed(source: string | null | undefined, templateId: string): boolean {
  const d = sourceDef(source);
  return (d.kind === "free" || d.kind === "template") && !!d.targets?.includes(templateId as ApplyTarget);
}

/** ป้ายโหมดบนหัวชีต */
export const MODE_TEXT: Record<SourceKind, T3> = {
  template: t3("นำไปใช้กับระบบได้", "Can apply to the system", "可应用到系统"),
  "editable-fields": t3("แก้ได้บางคอลัมน์", "Some columns editable", "部分列可改"),
  snapshot: t3("ภาพนิ่ง ดูอย่างเดียว · แก้ในชีตได้แต่ไม่กระทบระบบ", "Snapshot · edits stay in this sheet, never the system", "快照 · 修改只在表内，不影响系统"),
  free: t3("ไฟล์ของคุณ", "Your file", "您的文件"),
};

// ── เหตุผลที่แก้ไม่ได้รายแถว/คอลัมน์ (editable-fields) — รหัส → ข้อความ (ใช้ทั้งเซิร์ฟเวอร์และหน้าเว็บ) ──
export type LockCode = "no_perm" | "branch_scope" | "brand_scope" | "not_own" | "legacy" | "not_in_snapshot" | "core";
export const LOCK_TEXT: Record<LockCode, T3> = {
  no_perm: t3("ต้องมีสิทธิ์ “กรอกข้อมูลในตารางยอดขาย” (sales.annotate)", "Requires “Fill data in sales sheet” (sales.annotate)", "需要 sales.annotate 权限"),
  branch_scope: t3("บิลของสาขานอกสิทธิ์ของคุณ", "Bill from a branch outside your access", "账单属于您无权的门店"),
  brand_scope: t3("ต้องมีสิทธิ์ยอดขายของแบรนด์นี้", "Requires sales rights for this brand", "需要该品牌的销售权限"),
  not_own: t3("แก้ได้เฉพาะรายการที่คุณบันทึก/ขายเอง", "You can only edit records you created/sold", "只能修改您自己录入/销售的记录"),
  legacy: t3("บิลระบบเดิม (Lark) — กรอกที่ตารางยอดขาย", "Legacy (Lark) bill — fill it in the sales sheet", "旧系统账单 — 请在销售表填写"),
  not_in_snapshot: t3("แถวนี้ไม่ได้มาจากข้อมูลที่เปิด — ไม่นำไปใช้", "This row isn't from the opened data — never applied", "此行不来自打开的数据 — 不会应用"),
  core: WHY.bill,
};

// ── สิทธิ์รายบิล (ฟังก์ชันล้วน · ทดสอบได้) ──
/** สิทธิ์ของผู้ใช้สำหรับคอลัมน์ที่เพิ่มเองในยอดขาย: annotate = ทุกบิลที่เห็น · annotateOwn = เฉพาะบิลของตัวเอง
 *  branchOk/brandOk = ขอบเขตสาขา/ACL ยอดขายรายแบรนด์ (ผู้เรียกคำนวณจาก visibleBranchIds/aclFor) */
export type FieldAuthz = { annotate: boolean; annotateOwn: boolean; employeeId: string | null; branchOk: (branchId: string | null) => boolean; brandOk: (brandId: string | null, branchId: string | null) => boolean };
export type BillFacts = { src: "pos" | "lark"; branch_id: string | null; brand_id: string | null; people: string[] };
export function billLock(a: FieldAuthz, b: BillFacts): LockCode | null {
  if (!a.annotate && !a.annotateOwn) return "no_perm";
  if (b.src === "lark") return "legacy"; // คีย์บิลระบบเดิมผูกจากชีตไม่ได้ (กรอกที่ตารางยอดขาย · API ตรวจแยก)
  if (!a.branchOk(b.branch_id)) return "branch_scope";
  if (!a.brandOk(b.brand_id, b.branch_id)) return "brand_scope";
  if (!a.annotate) return a.employeeId && b.people.includes(a.employeeId) ? null : "not_own";
  return null;
}
