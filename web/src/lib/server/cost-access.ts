// สิทธิ์เห็นต้นทุน/แบรนด์ — ตัวกลางใช้ร่วม: พรีวิวชีต (sheet-preview) · /api/admin/pricing (สินค้า/ภาพรวม) · ทดสอบระดับฟังก์ชัน
//   แบรนด์ที่เห็นได้สำหรับฟีเจอร์ k = ACL รายแบรนด์ (brand_access) ∩ ขอบเขตแบรนด์หลัก · null = ทุกแบรนด์
//   ต้นทุน = สิทธิ์ report.cost + ไม่ถูกซ่อนคอลัมน์ต้นทุน (field_access.pricing มี "cost") + แบรนด์ที่ report.cost อนุญาต
import type { PermissionKey } from "@/lib/permissions";
import type { AppAuthz } from "@/lib/sso/types";
import { hasPerm } from "@/lib/sso/guard";
import { aclBrands, aclFor } from "@/lib/sso/access";
import { visibleBrandIds } from "@/lib/sso/scope";

export type Who = { email: string; authz: AppAuthz };

/** แบรนด์ที่เห็นได้สำหรับฟีเจอร์ k = ACL รายแบรนด์ ∩ ขอบเขตแบรนด์หลัก · null = ทุกแบรนด์ */
export async function brandsFor(w: Who, k: PermissionKey): Promise<string[] | null> {
  const a = aclBrands(await aclFor(w.email, w.authz, k)), s = visibleBrandIds(w.authz);
  return a === null ? s : s === null ? a : a.filter((b) => s.includes(b));
}

/** ผู้ใช้นี้เห็นต้นทุนได้ไหม (สิทธิ์ report.cost + ไม่ถูกซ่อนคอลัมน์ต้นทุน) และเห็นแบรนด์ไหน */
export async function costAccess(w: Who): Promise<{ any: boolean; ok: (brand: string | null) => boolean }> {
  const hidden = !w.authz.isSuperadmin && (w.authz.field_access?.pricing ?? []).includes("cost");
  if (hidden || !hasPerm(w.email, w.authz, "report.cost")) return { any: false, ok: () => false };
  const b = await brandsFor(w, "report.cost");
  return { any: b === null || b.length > 0, ok: (x) => b === null || (!!x && b.includes(x)) };
}
