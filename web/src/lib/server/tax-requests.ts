// =====================================================================
// คำขอใบกำกับภาษี — ตัวช่วยฝั่งเซิร์ฟเวอร์ (ใช้ร่วม /api/pos/tax-requests + /api/admin/tax-requests)
//   ตัวตน/สิทธิ์/สาขาที่เห็น · วันหยุด · นโยบายเกินกำหนด · ปิดข้อมูลส่วนบุคคลตาม field_access.customers
// =====================================================================
import type { NextRequest } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Acl } from "@/lib/sso/access";
import { brandLimit, orderOk } from "@/lib/server/brand-limit";
import type { AppAuthz, SsoSessionProfile } from "@/lib/sso/types";
import type { LateMode } from "@/lib/tax-request";

export type TaxCtx = { profile: SsoSessionProfile; authz: AppAuthz; allowed: string[] | null; actor: string | null; acl: Acl };

export async function taxCtx(req: NextRequest): Promise<TaxCtx | null> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return null;
  const [allowed, acl] = await Promise.all([visibleBranchIds(authz), brandLimit(profile.email, authz, ["taxinv.manage", "taxinv.request", "sales.view", "pos.sell"])]);
  return { profile, authz, allowed, actor: authz.employee_id ?? null, acl };
}
export const canRequest = (c: TaxCtx) => hasPerm(c.profile.email, c.authz, "taxinv.request") || hasPerm(c.profile.email, c.authz, "taxinv.manage");
export const canManage = (c: TaxCtx) => hasPerm(c.profile.email, c.authz, "taxinv.manage");
export const branchOk = (c: TaxCtx, branchId: string | null | undefined) => c.allowed === null || (!!branchId && c.allowed.includes(branchId));

/** สาขา + แบรนด์ (เฉพาะคนที่จำกัดแบรนด์) ของบิล */
export const billOk = async (c: TaxCtx, orderId: string, branchId: string | null | undefined) => branchOk(c, branchId) && (await orderOk(supabaseAdmin(), c.acl, { id: orderId, branch_id: branchId }));

/** ช่องข้อมูลส่วนบุคคลที่คนนี้ถูกห้ามเห็น (หน้า ลูกค้า) */
export function piiHidden(c: TaxCtx) {
  const fa = c.authz.isSuperadmin ? [] : c.authz.field_access?.customers ?? [];
  return { tax: fa.includes("tax"), phone: fa.includes("phone"), email: fa.includes("email") };
}
export const maskTail = (s: string | null | undefined, keep = 3) => (s ? (s.length <= keep ? "•".repeat(s.length) : "•".repeat(Math.max(3, s.length - keep)) + s.slice(-keep)) : s ?? null);
export const maskEmail = (s: string | null | undefined) => (s && s.includes("@") ? `${s[0]}•••@${s.split("@")[1]}` : maskTail(s));

export async function loadHolidays(fromYmd?: string): Promise<{ date: string; name_th: string; name_en: string | null; is_active: boolean }[]> {
  let q = supabaseAdmin().from("pos_holidays").select("holiday_date,name_th,name_en,is_active").order("holiday_date");
  if (fromYmd) q = q.gte("holiday_date", fromYmd);
  const r = await q;
  if (r.error) throw new Error("อ่านวันหยุดไม่สำเร็จ — ตรวจ migration 0168");
  return (r.data ?? []).map((h) => ({ date: h.holiday_date as string, name_th: h.name_th as string, name_en: (h.name_en as string | null) ?? null, is_active: !!h.is_active }));
}
export async function loadLateMode(): Promise<LateMode> {
  const r = await supabaseAdmin().from("settings").select("value").eq("key", "taxinv.policy").maybeSingle();
  return (r.data?.value as { late_mode?: string } | null)?.late_mode === "block" ? "block" : "warn";
}

/** ข้อความแจ้งผู้ใช้จากรหัสข้อผิดพลาดของ RPC */
export const TAXINV_ERR: Record<string, string> = {
  taxinv_order_not_found: "ไม่พบบิล", taxinv_order_not_eligible: "บิลถูกยกเลิก/คืนครบแล้ว ขอใบกำกับภาษีไม่ได้",
  taxinv_branch_forbidden: "ไม่มีสิทธิ์ในสาขาของบิลนี้", taxinv_name: "กรอกชื่อบุคคล/นิติบุคคล",
  taxinv_tax_id: "เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก", taxinv_tax_checksum: "เลขประจำตัวผู้เสียภาษีไม่ถูกต้อง (หลักตรวจสอบไม่ตรง)",
  taxinv_branch_no: "เลขสาขาไม่ถูกต้อง (ไม่เกิน 5 หลัก)", taxinv_email: "อีเมลไม่ถูกต้อง", taxinv_address: "กรอกที่อยู่ให้ครบ (ที่อยู่ · อำเภอ/เขต · จังหวัด)",
  taxinv_postcode: "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก", taxinv_order_date: "วันสั่งซื้อไม่ถูกต้อง (ต้องไม่เกินวันนี้)",
  taxinv_late_reason: "เกินกำหนด 7 วันนับจากวันสั่งซื้อ — กรุณาระบุเหตุผล", taxinv_late_blocked: "เกินกำหนด 7 วันนับจากวันสั่งซื้อ — ระบบตั้งไม่ให้รับคำขอ",
  taxinv_already_issued: "บิลนี้ออกใบกำกับภาษีแล้ว — ติดต่อฝ่ายบัญชีหากต้องการแก้ไข", taxinv_not_found: "ไม่พบคำขอ",
  taxinv_bad_state: "สถานะคำขอเปลี่ยนไปแล้ว — โหลดใหม่", taxinv_invoice_no: "กรอกเลขที่ใบกำกับภาษี", taxinv_issued_date: "วันที่ออกไม่ถูกต้อง",
  taxinv_cancel_reason: "ระบุเหตุผลที่ยกเลิก", taxinv_file: "ไฟล์ไม่ถูกต้อง", taxinv_bad_action: "คำสั่งไม่ถูกต้อง",
};
export const errText = (m: string) => TAXINV_ERR[m.trim()] ?? m;
