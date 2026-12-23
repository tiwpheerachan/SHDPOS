// =====================================================================
// จำกัดรายแบรนด์สำหรับ "คนที่ถูกจำกัดแบรนด์" (ขอบเขต = แบรนด์ หรือมีกฎรายแบรนด์ 0112)
//   พนักงานสาขาทั่วไปใช้ขอบเขตสาขาอย่างเดียว (กันบิลของสาขาตัวเองหายเพราะแบรนด์ไม่ได้ผูกสาขา)
//   บิลเห็นได้เมื่อมีสินค้าอย่างน้อย 1 รายการเป็นแบรนด์ที่เห็น
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { aclFor, aclOk, aclBrands, type Acl } from "@/lib/sso/access";
import { hasPerm } from "@/lib/sso/guard";
import type { AppAuthz } from "@/lib/sso/types";
import type { PermissionKey } from "@/lib/permissions";

export const isBrandLimited = (a: AppAuthz) => !a.isSuperadmin && (a.data_scope === "brand" || Object.keys(a.brand_access ?? {}).length > 0);
/** ACL ของสิทธิ์แรกที่คนนี้มี · null = ไม่ถูกจำกัดแบรนด์ */
export async function brandLimit(email: string | undefined, a: AppAuthz, keys: PermissionKey[]): Promise<Acl> {
  if (!isBrandLimited(a)) return null;
  return aclFor(email, a, keys.find((k) => hasPerm(email, a, k)) ?? keys[0]);
}
type Item = { products?: { brand_id: string | null } | { brand_id: string | null }[] | null };
const brandOf = (i: Item) => (Array.isArray(i.products) ? i.products[0] : i.products)?.brand_id ?? null;
/** รายการสินค้า (embed products(brand_id)) มีแบรนด์ที่เห็นไหม */
export const itemsOk = (acl: Acl, items: Item[] | null | undefined, branchId: string | null) =>
  acl === null || (items?.length ? items.some((i) => aclOk(acl, brandOf(i), branchId)) : aclOk(acl, null, branchId));
/** กรองบิลที่เห็นได้ (อ่านแบรนด์ของสินค้าเอง) → ชุด id */
export async function visibleOrders(sb: SupabaseClient, acl: Acl, orders: { id: string; branch_id: string | null }[]): Promise<Set<string>> {
  if (acl === null) return new Set(orders.map((o) => o.id));
  const by = new Map<string, Item[]>(), ids = orders.map((o) => o.id), parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
  for (const r of await Promise.all(parts.map((p) => sb.from("order_items").select("order_id,products(brand_id)").in("order_id", p).limit(5000)))) {
    if (r.error) throw new Error("ตรวจสิทธิ์แบรนด์ของบิลไม่สำเร็จ");
    for (const x of r.data ?? []) by.set(x.order_id as string, [...(by.get(x.order_id as string) ?? []), x as Item]);
  }
  return new Set(orders.filter((o) => itemsOk(acl, by.get(o.id), o.branch_id)).map((o) => o.id));
}
export const orderOk = async (sb: SupabaseClient, acl: Acl, o: { id?: string; branch_id?: string | null }) =>
  acl === null || (await visibleOrders(sb, acl, [{ id: String(o.id), branch_id: o.branch_id ?? null }])).size > 0;
export { aclBrands, aclOk };
