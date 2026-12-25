// =====================================================================
// RBAC — ฝั่ง client ใช้ซ่อน/ปิดปุ่มเท่านั้น
// การบังคับจริงอยู่ที่ RLS + RPC ฝั่ง Supabase (0007_rls.sql)
// =====================================================================

import type { Employee, EmployeeRole, PermissionEffect } from "./types";

export const PERMISSION_KEYS = [
  "pos.sell", "pos.discount", "pos.price_override", "pos.void", "pos.reprint", "pickup.handover",
  "pos.open_drawer", "pos.quotation", "pos.gift_decline",
  "return.create", "return.approve", "return.view", "return.policy_manage", "return.paperwork",
  "inventory.view", "inventory.adjust", "inventory.count", "inventory.count_approve", "inventory.count_plan", "inventory.count_ai", "inventory.adjust_approve", "inventory.hold",
  "transfer.request", "transfer.request_sn", "pos.sn_fix", "transfer.approve", "transfer.receive",
  "shift.open", "shift.close", "shift.force_close", "cash.adjust",
  "report.employee_perf", "report.compare", "report.cost", "report.gross_profit", "report.discount",
  "admin.employee_manage", "admin.permission_manage", "admin.product_manage",
  "admin.branch_manage", "admin.settings", "audit.view",
  "customer.view", "customer.manage", "customer.insights", "tax.issue_full", "tax.credit_note",
  "finance.view", "finance.docs_export", "period.close", "period.reopen", "report.share", "edc.manage", "edc.mdr_manage", "receipt.manage",
  "price.list", "price.period", "price.type_manage", "commission.manage", "commission.view", "commission.self", "film.manage", "product.bulk_activate", "product.sale_block", "product.cost_manage",
  // สินค้าที่ยังไม่มี SKU ในระบบ (0161): หน้าร้านขายแบบรอผูก SKU · หลังบ้านผูก SKU จริง
  "sale.pending_item", "product.pending_map", "product.add_from_transfer",
  // ── สิทธิ์เข้าฟีเจอร์ (เมนูหลังบ้าน) — กฎ: ทุกฟีเจอร์ใหม่ต้องมีคีย์ที่นี่ + PERM_GROUPS ใน permissions-ui.ts ──
  "admin.access", "dashboard.view", "work.view", "sales.view", "product.view", "document.view",
  "deferred_sale.manage", "approval.view",
  "campaign.manage", "campaign.map", "display.manage", "integration.manage", "integration.reconcile",
  "loyalty.manage", "sales.trace", "presence.view", "sales.annotate", "sales.annotate_own", "guide.view", "guide.manage", "chat.use", "chat.requests", "chat.profile", "chat.group", "profile.edit", "chat.sticker", "chat.translate",
  // ชีตงาน (Excel ในแอป) — เปิด/สร้าง/แก้ · แชร์ · นำไปใช้กับระบบ (ยังต้องมีสิทธิ์ของข้อมูลปลายทาง เช่น price.list)
  "sheet.use", "sheet.share", "sheet.apply", "sheet.history", "sheet.revert",
  // AI ช่วยทำในชีต (เสนอการแก้เป็นตัวอย่างก่อน-หลัง ผู้ใช้กดรับเอง · ไม่ส่งข้อมูลส่วนบุคคล)
  "sheet.ai",
  // ขยาย/ตั้งเพดานจำนวนช่องรายไฟล์ (0166 · ไฟล์ทั่วไปค่าเริ่ม 200,000 ช่อง) — ปลายทางของ "แจ้งผู้ดูแลเพื่อขยายเพดาน"
  "sheet.limit_manage",
  // สลับเข้าบัญชีพนักงานด้วย PIN จากเมนู "สลับบัญชี" — เฉพาะเจ้าของกิจการ/ผู้ดูแลสูงสุด (หน้าล็อกอินไม่มี PIN แล้ว)
  "auth.pin_switch",
  // คำขอใบกำกับภาษี (0168): หน้าร้านรับคำขอ · หลังบ้าน/บัญชีจัดการคิว (บันทึกเลขที่ออกนอกระบบ/ไฟล์/ยกเลิก)
  "taxinv.request", "taxinv.manage",
  // แบบฟอร์มประเมินสาขา + ลูกค้าเข้าร้าน (0181): หน้าร้านกรอก · หัวหน้าสร้างแม่แบบ/ตั้งตาราง/ตรวจผล
  "form.fill", "form.manage", "form.plan", "form.review", "traffic.log", "traffic.view",
  // ดูผลแบบฟอร์ม/รายงานขายประจำวันอย่างเดียว · ตั้งเป้ายอดขายรายสาขา (0183)
  "form.view", "sales.target",
  // เปิดแบบฟอร์มเป็นลิงก์สาธารณะ ใครมีลิงก์ก็ตอบได้ (0185)
  "form.publish",
  // เลือกคนรับผลฟอร์มเพิ่มเอง และบันทึกชุดคนรับของสาขา (0187)
  "form.send",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

type Rule = { effect: PermissionEffect; limit?: number };

/**
 * ตาราง permission ตาม role — ตรงกับ seed.sql (role_permissions)
 * ค่าที่ไม่ได้ระบุ = deny
 */
/** สิทธิ์ที่ตำแหน่งไม่ได้รับอัตโนมัติ (ยกเว้นเจ้าของกิจการ) — ต้องติ๊กให้รายคนที่ /admin/permissions */
export const OWNER_ONLY: PermissionKey[] = ["finance.view", "finance.docs_export", "auth.pin_switch"];
/** ปิดเป็นค่าเริ่มต้นทุกตำแหน่ง (รวม HQ/เจ้าของ) — ต้องติ๊กให้รายคนเอง · ผู้ดูแลสูงสุดยังผ่านทุกสิทธิ์
 *  commission.self: เจ้าของยืนยันว่าไม่มีใครเห็น "ค่าคอมที่คาดว่าจะได้ของฉัน" จนกว่าจะได้รับสิทธิ์ */
export const DEFAULT_OFF: readonly PermissionKey[] = ["commission.self"];

export const ROLE_MATRIX: Record<EmployeeRole, Partial<Record<PermissionKey, Rule>>> = {
  staff: {
    "form.fill": { effect: "allow" },
    "form.send": { effect: "allow" },
    "traffic.log": { effect: "allow" },
    "transfer.request_sn": { effect: "allow" },
    "taxinv.request": { effect: "allow" },
    "guide.view": { effect: "allow" },
    "chat.use": { effect: "allow" },
    "chat.requests": { effect: "allow" },
    "chat.profile": { effect: "allow" },
    "chat.group": { effect: "allow" },
    "profile.edit": { effect: "allow" },
    "chat.sticker": { effect: "allow" },
    "chat.translate": { effect: "allow" },
    "admin.access": { effect: "allow" },
    "work.view": { effect: "allow" },
    "sales.view": { effect: "allow" },
    "sales.trace": { effect: "allow" },
    "product.view": { effect: "allow" },
    "deferred_sale.manage": { effect: "allow" },
    "pos.sell": { effect: "allow" },
    "pos.gift_decline": { effect: "allow" },
    "pickup.handover": { effect: "allow" },
    "pos.discount": { effect: "allow", limit: 5 },
    "pos.void": { effect: "approval" },
    "pos.reprint": { effect: "approval" },
    "pos.quotation": { effect: "allow" },
    "sale.pending_item": { effect: "allow" },
    "return.create": { effect: "approval" },
    "inventory.view": { effect: "allow" },
    "inventory.count": { effect: "allow" },
    "shift.open": { effect: "allow" },
    "shift.close": { effect: "allow" },
    "report.employee_perf": { effect: "allow" },
    "report.compare": { effect: "allow" },
    "customer.manage": { effect: "allow" },
    "tax.issue_full": { effect: "allow" },
  },
  supervisor: {
    "form.fill": { effect: "allow" },
    "form.send": { effect: "allow" },
    "traffic.log": { effect: "allow" },
    "form.plan": { effect: "allow" },
    "form.review": { effect: "allow" },
    "form.view": { effect: "allow" },
    "traffic.view": { effect: "allow" },
    "taxinv.request": { effect: "allow" },
    "sheet.use": { effect: "allow" },
    "sheet.ai": { effect: "allow" },
    "sheet.history": { effect: "allow" },
    "guide.view": { effect: "allow" },
    "chat.use": { effect: "allow" },
    "chat.requests": { effect: "allow" },
    "chat.profile": { effect: "allow" },
    "chat.group": { effect: "allow" },
    "profile.edit": { effect: "allow" },
    "chat.sticker": { effect: "allow" },
    "chat.translate": { effect: "allow" },
    "admin.access": { effect: "allow" },
    "dashboard.view": { effect: "allow" },
    "work.view": { effect: "allow" },
    "sales.view": { effect: "allow" },
    "sales.trace": { effect: "allow" },
    "product.view": { effect: "allow" },
    "document.view": { effect: "allow" },
    "deferred_sale.manage": { effect: "allow" },
    "approval.view": { effect: "allow" },
    "pos.sell": { effect: "allow" },
    "pos.gift_decline": { effect: "allow" },
    "pickup.handover": { effect: "allow" },
    "pos.discount": { effect: "allow", limit: 10 },
    "pos.price_override": { effect: "approval" },
    "pos.void": { effect: "allow" },
    "pos.reprint": { effect: "allow" },
    "pos.open_drawer": { effect: "allow" },
    "pos.quotation": { effect: "allow" },
    "return.create": { effect: "allow" },
    "return.approve": { effect: "allow" },
    "return.view": { effect: "allow" },
    "return.paperwork": { effect: "allow" },
    "tax.credit_note": { effect: "allow" },
    "inventory.view": { effect: "allow" },
    "inventory.count": { effect: "allow" },
    "transfer.request": { effect: "allow" },
    "transfer.request_sn": { effect: "allow" },
    "pos.sn_fix": { effect: "allow" },
    "transfer.receive": { effect: "allow" },
    "product.add_from_transfer": { effect: "allow" },
    "shift.open": { effect: "allow" },
    "shift.close": { effect: "allow" },
    "cash.adjust": { effect: "approval" },
    "report.employee_perf": { effect: "allow" },
    "report.compare": { effect: "allow" },
    "report.gross_profit": { effect: "allow" },
    "customer.manage": { effect: "allow" },
    "tax.issue_full": { effect: "allow" },
    "sale.pending_item": { effect: "allow" },
  },
  manager: {
    "form.fill": { effect: "allow" },
    "form.send": { effect: "allow" },
    "traffic.log": { effect: "allow" },
    "form.plan": { effect: "allow" },
    "form.review": { effect: "allow" },
    "form.view": { effect: "allow" },
    "sales.target": { effect: "allow" },
    "traffic.view": { effect: "allow" },
    "form.manage": { effect: "allow" },
    "form.publish": { effect: "allow" },
    "taxinv.request": { effect: "allow" },
    "sheet.use": { effect: "allow" },
    "sheet.ai": { effect: "allow" },
    "sheet.history": { effect: "allow" },
    "sheet.revert": { effect: "allow" },
    "sheet.share": { effect: "allow" },
    "guide.view": { effect: "allow" },
    "chat.use": { effect: "allow" },
    "chat.requests": { effect: "allow" },
    "chat.profile": { effect: "allow" },
    "chat.group": { effect: "allow" },
    "profile.edit": { effect: "allow" },
    "chat.sticker": { effect: "allow" },
    "chat.translate": { effect: "allow" },
    "guide.manage": { effect: "allow" },
    "admin.access": { effect: "allow" },
    "commission.view": { effect: "allow" },
    "dashboard.view": { effect: "allow" },
    "work.view": { effect: "allow" },
    "sales.view": { effect: "allow" },
    "sales.trace": { effect: "allow" },
    "product.view": { effect: "allow" },
    "document.view": { effect: "allow" },
    "deferred_sale.manage": { effect: "allow" },
    "approval.view": { effect: "allow" },
    "campaign.manage": { effect: "allow" },
    "campaign.map": { effect: "allow" },
    "loyalty.manage": { effect: "allow" },
    "display.manage": { effect: "allow" },
    "pos.sell": { effect: "allow" },
    "pos.gift_decline": { effect: "allow" },
    "pickup.handover": { effect: "allow" },
    "pos.discount": { effect: "allow", limit: 20 },
    "pos.price_override": { effect: "allow" },
    "pos.void": { effect: "allow" },
    "pos.reprint": { effect: "allow" },
    "pos.open_drawer": { effect: "allow" },
    "pos.quotation": { effect: "allow" },
    "return.create": { effect: "allow" },
    "return.approve": { effect: "allow" },
    "return.view": { effect: "allow" },
    "return.paperwork": { effect: "allow" },
    "tax.credit_note": { effect: "allow" },
    "inventory.view": { effect: "allow" },
    "inventory.adjust": { effect: "allow" },
    "inventory.hold": { effect: "allow" },
    "inventory.count_approve": { effect: "allow" },
    "inventory.count_plan": { effect: "allow" },
    "inventory.count_ai": { effect: "allow" },
    "inventory.adjust_approve": { effect: "allow" },
    "inventory.count": { effect: "allow" },
    "transfer.request": { effect: "allow" },
    "transfer.request_sn": { effect: "allow" },
    "pos.sn_fix": { effect: "allow" },
    "transfer.approve": { effect: "allow" },
    "transfer.receive": { effect: "allow" },
    "product.add_from_transfer": { effect: "allow" },
    "shift.open": { effect: "allow" },
    "shift.close": { effect: "allow" },
    "shift.force_close": { effect: "allow" },
    "cash.adjust": { effect: "allow" },
    "report.employee_perf": { effect: "allow" },
    "report.compare": { effect: "allow" },
    "report.discount": { effect: "allow" },
    "report.cost": { effect: "allow" },
    "report.gross_profit": { effect: "allow" },
    "admin.employee_manage": { effect: "allow" },
    "customer.manage": { effect: "allow" },
    "customer.view": { effect: "allow" },
    "customer.insights": { effect: "allow" },
    "audit.view": { effect: "allow" },
    "presence.view": { effect: "allow" },
    "sales.annotate": { effect: "allow" },
    "tax.issue_full": { effect: "allow" },
    "period.close": { effect: "allow" },
    "report.share": { effect: "allow" },
    "sale.pending_item": { effect: "allow" },
    "product.pending_map": { effect: "allow" },
  },
  brand_admin: {
    "form.manage": { effect: "allow" },
    "form.publish": { effect: "allow" },
    "form.plan": { effect: "allow" },
    "form.review": { effect: "allow" },
    "form.view": { effect: "allow" },
    "sales.target": { effect: "allow" },
    "traffic.view": { effect: "allow" },
    "form.fill": { effect: "allow" },
    "form.send": { effect: "allow" },
    "traffic.log": { effect: "allow" },
    "taxinv.request": { effect: "allow" },
    "sheet.use": { effect: "allow" },
    "sheet.ai": { effect: "allow" },
    "sheet.history": { effect: "allow" },
    "sheet.revert": { effect: "allow" },
    "sheet.share": { effect: "allow" },
    "sheet.apply": { effect: "allow" },
    "guide.view": { effect: "allow" },
    "chat.use": { effect: "allow" },
    "chat.requests": { effect: "allow" },
    "chat.profile": { effect: "allow" },
    "chat.group": { effect: "allow" },
    "profile.edit": { effect: "allow" },
    "chat.sticker": { effect: "allow" },
    "chat.translate": { effect: "allow" },
    "guide.manage": { effect: "allow" },
    "admin.access": { effect: "allow" },
    "film.manage": { effect: "allow" },
    "price.list": { effect: "allow" },
    "price.period": { effect: "allow" },
    "price.type_manage": { effect: "allow" },
    "commission.manage": { effect: "allow" },
    "commission.view": { effect: "allow" },
    "dashboard.view": { effect: "allow" },
    "customer.view": { effect: "allow" },
    "customer.insights": { effect: "allow" },
    "work.view": { effect: "allow" },
    "sales.view": { effect: "allow" },
    "sales.trace": { effect: "allow" },
    "product.view": { effect: "allow" },
    "document.view": { effect: "allow" },
    "deferred_sale.manage": { effect: "allow" },
    "approval.view": { effect: "allow" },
    "campaign.manage": { effect: "allow" },
    "campaign.map": { effect: "allow" },
    "loyalty.manage": { effect: "allow" },
    "display.manage": { effect: "allow" },
    "integration.manage": { effect: "allow" },
    "integration.reconcile": { effect: "allow" },
    "report.discount": { effect: "allow" },
    "return.approve": { effect: "allow" },
    "return.view": { effect: "allow" },
    "return.paperwork": { effect: "allow" },
    "tax.credit_note": { effect: "allow" },
    "inventory.view": { effect: "allow" },
    "inventory.adjust": { effect: "allow" },
    "inventory.hold": { effect: "allow" },
    "inventory.count_approve": { effect: "allow" },
    "inventory.count_plan": { effect: "allow" },
    "inventory.count_ai": { effect: "allow" },
    "inventory.adjust_approve": { effect: "allow" },
    "transfer.request": { effect: "allow" },
    "transfer.request_sn": { effect: "allow" },
    "pos.sn_fix": { effect: "allow" },
    "transfer.approve": { effect: "allow" },
    "report.employee_perf": { effect: "allow" },
    "report.compare": { effect: "allow" },
    "report.cost": { effect: "allow" },
    "report.gross_profit": { effect: "allow" },
    "admin.product_manage": { effect: "allow" },
    "product.bulk_activate": { effect: "allow" },
    "product.sale_block": { effect: "allow" },
    "product.cost_manage": { effect: "allow" },
    "admin.employee_manage": { effect: "allow" },
    "admin.permission_manage": { effect: "allow" },
    "audit.view": { effect: "allow" },
    "presence.view": { effect: "allow" },
    "sales.annotate": { effect: "allow" },
    "period.close": { effect: "allow" },
    "report.share": { effect: "allow" },
    "sale.pending_item": { effect: "allow" },
    "product.pending_map": { effect: "allow" },
  },
  // HQ = ทุกอย่าง ยกเว้นการเงิน — หน้าการเงินเห็นเฉพาะเจ้าของกิจการ หรือคนที่ติ๊กสิทธิ์ "ดูการเงิน" ให้รายคน
  hq: Object.fromEntries(
    PERMISSION_KEYS.filter((k) => !OWNER_ONLY.includes(k) && !DEFAULT_OFF.includes(k)).map((k) => [k, { effect: "allow", limit: k === "pos.discount" ? 100 : undefined }])
  ) as Partial<Record<PermissionKey, Rule>>,
  // เจ้าของกิจการ — สิทธิ์เต็มทุกอย่าง เห็นทุกแบรนด์ทุกสาขา (เทียบเท่า/สูงกว่า HQ)
  owner: Object.fromEntries(
    PERMISSION_KEYS.filter((k) => !DEFAULT_OFF.includes(k)).map((k) => [k, { effect: "allow", limit: k === "pos.discount" ? 100 : undefined }])
  ) as Partial<Record<PermissionKey, Rule>>,
  auditor: {
    "form.view": { effect: "allow" },
    "traffic.view": { effect: "allow" },
    "sheet.use": { effect: "allow" },
    "sheet.history": { effect: "allow" },
    "guide.view": { effect: "allow" },
    "chat.use": { effect: "allow" },
    "chat.requests": { effect: "allow" },
    "chat.profile": { effect: "allow" },
    "chat.group": { effect: "allow" },
    "profile.edit": { effect: "allow" },
    "chat.sticker": { effect: "allow" },
    "chat.translate": { effect: "allow" },
    "admin.access": { effect: "allow" },
    "dashboard.view": { effect: "allow" },
    "sales.view": { effect: "allow" },
    "sales.trace": { effect: "allow" },
    "product.view": { effect: "allow" },
    "document.view": { effect: "allow" },
    "approval.view": { effect: "allow" },
    "inventory.view": { effect: "allow" },
    "report.employee_perf": { effect: "allow" },
    "report.compare": { effect: "allow" },
    "report.cost": { effect: "allow" },
    "report.gross_profit": { effect: "allow" },
    "audit.view": { effect: "allow" },
    "presence.view": { effect: "allow" },
    "sales.annotate": { effect: "allow" },
    "integration.reconcile": { effect: "allow" },
    "report.discount": { effect: "allow" },
  },
};

/** อีเมลผู้ดูแลสูงสุด (เข้าถึงทุกอย่าง + จัดการสิทธิ์ได้เสมอ) — bootstrap กันล็อกตัวเองออก */
export const SUPERADMIN_EMAILS = (
  process.env.NEXT_PUBLIC_SUPERADMIN_EMAILS || "tiw.pheerachan@shd-technology.co.th"
)
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export function isSuperadmin(email?: string | null): boolean {
  return !!email && SUPERADMIN_EMAILS.includes(email.toLowerCase());
}

export function ruleFor(employee: Employee | null, key: PermissionKey): Rule {
  if (!employee) return { effect: "deny" };
  // ผู้ดูแลสูงสุด = อนุญาตทุกอย่าง (ส่วนลดเต็ม 100%)
  if (isSuperadmin(employee.email)) {
    return { effect: "allow", limit: key === "pos.discount" ? 100 : undefined };
  }
  const base = ROLE_MATRIX[employee.role]?.[key];
  const override = employee.permission_overrides?.[key] as PermissionEffect | undefined;

  if (key === "pos.discount") {
    if (override === "deny" || override === "approval") return { effect: override, limit: 0 };
    // ส่วนลด: คุมด้วยเพดาน % รายคน (override role)
    const limit = employee.max_discount_percent ?? base?.limit ?? 0;
    return { effect: limit > 0 ? "allow" : "deny", limit };
  }

  // override รายคนมาก่อนเสมอ (อนุญาต/ห้าม/อนุมัติ) — ทับ role matrix
  if (override) {
    return { effect: override, limit: base?.limit };
  }
  if (key === "pos.open_drawer" && employee.can_open_drawer) return { effect: "allow" };
  // สิทธิ์หลักไม่ให้ แต่มีบางแบรนด์อนุญาต → เปิดเมนู/หน้าได้ (API กรองเหลือเฉพาะแบรนด์นั้นเอง)
  if (base?.effect !== "allow" && Object.values(employee.brand_access ?? {}).some((b) => b?.visible !== false && b?.perms?.[key] === "allow")) return { effect: "allow" };
  return base ?? { effect: "deny" };
}

export function can(employee: Employee | null, key: PermissionKey): boolean {
  return ruleFor(employee, key).effect === "allow";
}

/** เห็น/ใช้ "เข้าด้วย PIN พนักงาน" ในเมนูสลับบัญชีได้ไหม — เฉพาะเจ้าของกิจการ (role owner) หรือผู้ดูแลสูงสุด
 *  คีย์ auth.pin_switch ใช้ "ปิด" ให้เจ้าของบางคนได้ (ห้าม) แต่ติ๊กให้ตำแหน่งอื่นไม่มีผล — ฝั่งเซิร์ฟเวอร์ตรวจซ้ำที่ /api/auth/pin */
export function canPinSwitch(employee: Employee | null): boolean {
  if (!employee) return false;
  if (isSuperadmin(employee.email)) return true;
  return employee.role === "owner" && can(employee, "auth.pin_switch");
}

/** ฟีเจอร์ที่เปิดให้รายแบรนด์ได้ (employees.brand_access.perms) — ชุดเดียวกับ BRAND_KEYS ฝั่งเซิร์ฟเวอร์ (lib/sso/access) */
export const BRAND_GRANTABLE_KEYS: readonly PermissionKey[] = ["sales.view", "report.cost", "customer.view", "customer.insights", "inventory.view", "finance.view", "commission.view", "commission.manage", "price.list", "price.period"];
/** ฟีเจอร์ k ถูกเปิดให้เฉพาะบางแบรนด์ไหม (แบรนด์ที่ไม่ถูกซ่อน + perms[k] = allow) */
export function brandGranted(employee: Employee | null, key: PermissionKey): boolean {
  return !!employee && Object.values(employee.brand_access ?? {}).some((b) => b?.visible !== false && b?.perms?.[key] === "allow");
}
/** มีสิทธิ์ k อย่างน้อยหนึ่งทาง — สิทธิ์หลัก หรือเปิดให้รายแบรนด์ (แม้สิทธิ์หลักถูกตั้ง "ห้าม") · ตรงกับ permAnyBrand ฝั่งเซิร์ฟเวอร์
 *  ใช้เปิดเมนู/แท็บ/ปุ่ม — ข้อมูลจริงตัดรายแบรนด์ที่ API (aclFor) */
export function canAnyBrand(employee: Employee | null, key: PermissionKey): boolean {
  return can(employee, key) || brandGranted(employee, key);
}
/** เมนู/หน้า: ผ่านเมื่อมีสิทธิ์ข้อใดข้อหนึ่ง (รวมสิทธิ์รายแบรนด์) */
export function canAnyOf(employee: Employee | null, keys: PermissionKey | readonly PermissionKey[]): boolean {
  return (typeof keys === "string" ? [keys] : keys).some((k) => canAnyBrand(employee, k));
}

export function needsApproval(employee: Employee | null, key: PermissionKey): boolean {
  return ruleFor(employee, key).effect === "approval";
}

export function discountLimit(employee: Employee | null): number {
  return ruleFor(employee, "pos.discount").limit ?? 0;
}

/** ส่วนลด % นี้ ต้องให้ใครอนุมัติ */
export function discountApprovalLevel(percent: number): EmployeeRole | null {
  if (percent <= 5) return null;
  if (percent <= 10) return "supervisor";
  if (percent <= 20) return "manager";
  return "hq";
}

/** สาขาที่พนักงานคนนี้มองเห็น */
export function visibleBranchIds(employee: Employee | null, allBranchIds: string[]): string[] {
  if (!employee) return [];
  // เจ้าของ/HQ/ผู้ดูแลสูงสุด หรือ scope ระดับบริษัท → เห็นทุกสาขา
  if (
    employee.data_scope === "company" ||
    employee.role === "owner" ||
    (employee.role === "hq" && employee.data_scope !== "brand") ||
    isSuperadmin(employee.email)
  ) {
    return allBranchIds;
  }
  return employee.branch_ids.length ? employee.branch_ids : (employee.home_branch_id ? [employee.home_branch_id] : []);
}

export const ROLE_LABEL: Record<EmployeeRole, { th: string; en: string; zh: string }> = {
  staff: { th: "พนักงานขาย", en: "Staff", zh: "店员" },
  supervisor: { th: "หัวหน้ากะ", en: "Supervisor", zh: "主管" },
  manager: { th: "ผู้จัดการร้าน", en: "Store Manager", zh: "店长" },
  brand_admin: { th: "แอดมินแบรนด์", en: "Brand Admin", zh: "品牌管理员" },
  hq: { th: "สำนักงานใหญ่", en: "HQ", zh: "总部" },
  auditor: { th: "ผู้ตรวจสอบ", en: "Auditor", zh: "审计" },
  owner: { th: "เจ้าของกิจการ", en: "Owner", zh: "企业主" },
};
