// กติกาสลับบัญชีด้วย PIN (ฝั่งเซิร์ฟเวอร์) — import ได้ทั้ง client/server (ไม่มี secret)
import type { AppAuthz } from "./types";

/** PIN ไม่ใช่วิธีเข้าสู่ระบบจากหน้าล็อกอินแล้ว — ใช้ได้เฉพาะ "สลับบัญชี" จาก session ที่เป็นเจ้าของกิจการ (role owner) หรือผู้ดูแลสูงสุด
 *  คีย์ auth.pin_switch = ห้าม → ปิดให้เจ้าของคนนั้น · ตำแหน่งอื่นติ๊กให้ก็ไม่มีผล (ตรงกับ canPinSwitch ฝั่ง client) */
export function ownerMaySwitch(authz: AppAuthz | null): boolean {
  if (!authz?.allowed) return false;
  if (authz.isSuperadmin) return true;
  return authz.role === "owner" && authz.permission_overrides?.["auth.pin_switch"] !== "deny";
}
