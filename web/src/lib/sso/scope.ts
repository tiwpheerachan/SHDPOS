// =====================================================================
// Scope — บังคับขอบเขตข้อมูลตามสิทธิ์พนักงาน ที่ชั้น API
//   (admin API ใช้ service-role ที่ bypass RLS จึงต้องกรองเองที่นี่)
//   คืน branch ids ที่พนักงานคนนี้เห็นได้ — null = เห็นทุกสาขา (company/superadmin)
// =====================================================================
import type { AppAuthz } from "./types";
import { supabaseAdmin } from "../supabase/admin";
import { reqMemo } from "../req-memo";

export async function visibleBranchIds(authz: AppAuthz): Promise<string[] | null> {
  if (authz.isSuperadmin || authz.data_scope === "company") return null; // เห็นทุกสาขา

  if (authz.data_scope === "brand") return reqMemo(authz, "visibleBranchIds", async () => [...(await brandScopeBranches(authz))]); // จำต่อคำขอ (สำเนาใหม่ทุกครั้ง กันผู้เรียกแก้อาร์เรย์)
  // branch / own → เฉพาะสาขาที่ผูกไว้
  return authz.branch_ids;
}
/**
 * สาขาของขอบเขต "แบรนด์ที่ระบุ": แต่ละแบรนด์ = สาขาที่เลือกไว้ (brand_access[แบรนด์].branches) หรือทุกสาขาของแบรนด์
 *   ยังไม่ได้เลือกแบรนด์ (บัญชีเดิม) → ใช้สาขาที่ผูกไว้
 */
export function branchesOfBrands(brandIds: string[], access: AppAuthz["brand_access"], pairs: { branch_id: string; brand_id: string | null }[]): string[] {
  const set = new Set<string>();
  for (const b of brandIds) {
    const r = access?.[b];
    if (r?.visible === false) continue;
    if (r?.branches?.length) for (const x of r.branches) set.add(x);
    else for (const p of pairs) if (p.brand_id === b) set.add(p.branch_id);
  }
  return [...set];
}
async function brandScopeBranches(authz: AppAuthz): Promise<string[]> {
  const brandIds = authz.brand_ids;
  if (!brandIds.length) return [...authz.branch_ids];
  const sb = supabaseAdmin();
  const [a, b] = await Promise.all([
    sb.from("branches").select("id,brand_id").in("brand_id", brandIds),
    sb.from("branch_brands").select("branch_id,brand_id").in("brand_id", brandIds),
  ]);
  if (a.error || b.error) throw Error("branch_scope_read_failed");
  return branchesOfBrands(brandIds, authz.brand_access, [...(a.data ?? []).map((x) => ({ branch_id: x.id as string, brand_id: x.brand_id as string | null })), ...((b.data ?? []) as { branch_id: string; brand_id: string }[])]);
}

/** แบรนด์ที่เห็นได้ (จาก brand_ids โดยตรง) — null = ทุกแบรนด์ */
export function visibleBrandIds(authz: AppAuthz): string[] | null {
  if (authz.isSuperadmin || authz.data_scope === "company") return null;
  return authz.brand_ids.filter((b) => authz.brand_access?.[b]?.visible !== false);
}

/** แบรนด์ที่สาขาเหล่านี้ขาย = branches.brand_id (แบรนด์หลัก) ∪ branch_brands (สาขาหลายแบรนด์) */
export async function brandsSoldAtBranches(branchIds: string[]): Promise<string[]> {
  if (!branchIds.length) return [];
  const sb = supabaseAdmin();
  const [primary, mapped] = await Promise.all([
    sb.from("branches").select("brand_id").in("id", branchIds),
    sb.from("branch_brands").select("brand_id").in("branch_id", branchIds),
  ]);
  if (primary.error || mapped.error) throw Error("branch_brands_read_failed");
  const set = new Set<string>();
  for (const r of [...(primary.data ?? []), ...(mapped.data ?? [])]) if (r.brand_id) set.add(r.brand_id as string);
  return [...set];
}

/**
 * แบรนด์สินค้าที่พนักงานใช้ขาย/วางแผนแคมเปญได้ — null = ทุกแบรนด์
 *   brand scope: แบรนด์ของตัวเอง ∪ ทุกแบรนด์ที่สาขาที่ตนเห็นขาย (สาขาหลายแบรนด์ → ของแถมข้ามแบรนด์ได้)
 *   branch/own scope: ไม่จำกัดแบรนด์สินค้า (เหมือนเดิม)
 */
export async function catalogBrandIds(authz: AppAuthz): Promise<string[] | null> {
  const own = visibleBrandIds(authz);
  if (own === null || authz.data_scope !== "brand") return null;
  const branches = (await visibleBranchIds(authz)) ?? [];
  return [...new Set([...own, ...(await brandsSoldAtBranches(branches))])];
}
