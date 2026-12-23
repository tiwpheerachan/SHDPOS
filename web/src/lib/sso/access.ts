// =====================================================================
// สิทธิ์รายแบรนด์ (คน × แบรนด์ × ฟีเจอร์) — ตัวคำนวณกลาง ใช้ทุก API ที่ส่งข้อมูลยอด/ลูกค้า/สต๊อก/ต้นทุน
//
//   employees.brand_access = { "<brandId>": { visible?: boolean, branches?: uuid[] | null, perms?: { "<key>": "allow" | "deny" } } }
//     visible  false = ไม่เห็นแบรนด์นี้เลย · true = เห็น (แม้ขอบเขตหลักไม่ครอบคลุม) · ไม่ระบุ = ตามขอบเขตหลัก (data_scope)
//     branches = เห็นเฉพาะสาขาเหล่านี้ของแบรนด์นี้ (ว่าง/ไม่ระบุ = ทุกสาขาที่เห็นได้)
//     perms    = ฟีเจอร์เฉพาะแบรนด์นี้ (ไม่ระบุ = ตามสิทธิ์หลักของคน)
//
//   ACL ของฟีเจอร์ k = รายการคู่ (แบรนด์, สาขาที่เห็น) ที่ k อนุญาต
//     null = ไม่จำกัด (เห็นทุกแบรนด์ทุกสาขา)
//     { pairs: [{ b, r: "all" | uuid[] }], nb: "all" | "none" | uuid[] }   (nb = แถวที่ไม่มีแบรนด์ เช่น ค่าบริการ)
//   รูปแบบเดียวกันส่งเข้า SQL ได้ตรง ๆ → acl_ok(p_acl, brand_id, branch_id) (0112)
// =====================================================================
import type { AppAuthz } from "./types";
import type { PermissionKey } from "../permissions";
import { hasPerm } from "./guard";
import { visibleBranchIds } from "./scope";
import { supabaseAdmin } from "../supabase/admin";
import { reqMemo } from "../req-memo";

export type BrandAccess = Record<string, { visible?: boolean; branches?: string[] | null; perms?: Record<string, "allow" | "deny"> }>;
export type AclPair = { b: string; r: "all" | string[] };
export type Acl = null | { pairs: AclPair[]; nb: "all" | "none" | string[] };

/** ฟีเจอร์ที่กำหนดรายแบรนด์ได้ (บังคับจริงที่ API) */
export const BRAND_KEYS = ["sales.view", "report.cost", "customer.view", "customer.insights", "inventory.view", "finance.view", "commission.view", "commission.manage", "price.list", "price.period"] as const satisfies readonly PermissionKey[];
export type BrandKey = (typeof BRAND_KEYS)[number];

let brandCache: { at: number; ids: string[] } | null = null;
async function allBrandIds(): Promise<string[]> {
  if (brandCache && Date.now() - brandCache.at < 60_000) return brandCache.ids;
  const ids = ((await supabaseAdmin().from("brands").select("id")).data ?? []).map((b) => b.id as string);
  brandCache = { at: Date.now(), ids };
  return ids;
}
let branchCache: { at: number; rows: { id: string; brand_id: string | null }[] } | null = null;
async function allBranches(): Promise<{ id: string; brand_id: string | null }[]> {
  if (branchCache && Date.now() - branchCache.at < 60_000) return branchCache.rows;
  const rows = ((await supabaseAdmin().from("branches").select("id,brand_id")).data ?? []) as { id: string; brand_id: string | null }[];
  branchCache = { at: Date.now(), rows };
  return rows;
}
async function brandsAtBranches(branchIds: string[]): Promise<string[]> {
  if (!branchIds.length) return [];
  const sb = supabaseAdmin();
  const [a, b] = await Promise.all([sb.from("branches").select("brand_id").in("id", branchIds), sb.from("branch_brands").select("brand_id").in("branch_id", branchIds)]);
  return [...new Set([...(a.data ?? []), ...(b.data ?? [])].map((r) => r.brand_id as string).filter(Boolean))];
}

/** มีสิทธิ์ k อย่างน้อยหนึ่งทาง: สิทธิ์หลัก หรือเปิดให้รายแบรนด์ (ผู้ตั้งค่าเฉพาะแบรนด์) — ใช้เปิดปุ่ม/เส้นทาง แล้วตรวจรายแถวด้วย aclFor */
export function permAnyBrand(email: string | undefined, authz: AppAuthz, key: PermissionKey): boolean {
  if (hasPerm(email, authz, key)) return true;
  return Object.values(authz.brand_access ?? {}).some((v) => v.visible !== false && v.perms?.[key] === "allow");
}

/** สิทธิ์ฟีเจอร์ k ของแบรนด์ b (ไม่ดูขอบเขต) */
export function brandPerm(email: string | undefined, authz: AppAuthz, brandId: string, key: PermissionKey): boolean {
  if (authz.isSuperadmin) return true;
  const o = authz.brand_access?.[brandId]?.perms?.[key];
  if (o === "allow" || o === "deny") return o === "allow";
  return hasPerm(email, authz, key);
}

/** คำนวณ ACL ของฟีเจอร์ k สำหรับผู้ใช้คนนี้ — จำผลต่อคำขอ (ผูกกับออบเจกต์ authz ที่ resolveAuthz สร้างใหม่ทุกคำขอ) */
export function aclFor(email: string | undefined, authz: AppAuthz, key: PermissionKey): Promise<Acl> {
  if (authz.isSuperadmin) return Promise.resolve(null);
  return reqMemo(authz, `acl:${(email ?? "").toLowerCase()}:${key}`, () => aclCompute(email, authz, key));
}
async function aclCompute(email: string | undefined, authz: AppAuthz, key: PermissionKey): Promise<Acl> {
  if (!authz.allowed) return { pairs: [], nb: "none" };
  const ba = authz.brand_access ?? {};
  const globalOk = hasPerm(email, authz, key);
  const vb = await visibleBranchIds(authz); // null = ทุกสาขา
  const hasBrandRules = Object.keys(ba).length > 0;
  // ไม่มีกฎรายแบรนด์ + เห็นทั้งบริษัท → ตามสิทธิ์หลักล้วน
  if (!hasBrandRules && vb === null) return globalOk ? null : { pairs: [], nb: "none" };

  // แบรนด์ที่เห็นตามขอบเขตหลัก
  let scoped: string[];
  if (vb === null) scoped = await allBrandIds();
  else if (authz.data_scope === "brand") scoped = authz.brand_ids?.length ? authz.brand_ids : await brandsAtBranches(vb); // เลือกแบรนด์ไว้ = เห็นแค่นั้น (ร้านที่ขายหลายแบรนด์ไม่พาแบรนด์อื่นมาด้วย)
  else scoped = await brandsAtBranches(vb);
  const candidates = new Set<string>([...scoped, ...Object.entries(ba).filter(([, v]) => v.visible === true).map(([k]) => k)]);

  const pairs: AclPair[] = [];
  for (const b of candidates) {
    const rule = ba[b];
    if (rule?.visible === false) continue;
    if (!brandPerm(email, authz, b, key)) continue;
    const only = rule?.branches?.length ? rule.branches : null;
    let r: "all" | string[];
    if (only) r = vb === null || rule?.visible === true ? only : only.filter((x) => vb.includes(x));
    else r = vb === null || rule?.visible === true ? "all" : vb;
    if (Array.isArray(r) && !r.length) continue;
    pairs.push({ b, r });
  }
  // แถวที่ไม่มีแบรนด์ (ค่าบริการ / SKU ระบบเดิมที่ยังไม่จับคู่แบรนด์) → นับเป็นของแบรนด์หลักของสาขา
  //   สาขาแบรนด์เดียว: เห็นเมื่อแบรนด์นั้นอนุญาตที่สาขานั้น · ร้านรวมหลายแบรนด์ (ไม่มีแบรนด์หลัก): เห็นเมื่อสิทธิ์หลักอนุญาตและอยู่ในขอบเขต
  //   แถวที่ไม่รู้ทั้งแบรนด์และสาขา (ร้านระบบเดิมที่ยังไม่จับคู่) → ไม่เห็นเมื่อถูกจำกัด
  const byBrand = new Map(pairs.map((p) => [p.b, p.r]));
  const nbList = (await allBranches()).filter((br) => {
    if (br.brand_id) { const r = byBrand.get(br.brand_id); return !!r && (r === "all" || r.includes(br.id)); }
    return globalOk && (vb === null || vb.includes(br.id));
  }).map((br) => br.id);
  const nb: "none" | string[] = nbList.length ? nbList : "none";
  return { pairs, nb };
}

/** แถว (แบรนด์, สาขา) นี้เห็นได้ไหม */
export function aclOk(acl: Acl, brandId: string | null | undefined, branchId: string | null | undefined): boolean {
  if (acl === null) return true;
  if (!brandId) return acl.nb === "all" || (Array.isArray(acl.nb) && !!branchId && acl.nb.includes(branchId));
  const p = acl.pairs.find((x) => x.b === brandId);
  if (!p) return false;
  return p.r === "all" || (!!branchId && p.r.includes(branchId));
}
/** มีสิทธิ์อย่างน้อยหนึ่งแบรนด์/สาขา (ใช้เปิดหน้า/เมนู) */
export const aclAny = (acl: Acl) => acl === null || acl.pairs.length > 0 || (Array.isArray(acl.nb) ? acl.nb.length > 0 : acl.nb === "all");
/** สาขารวมทั้งหมดที่ ACL แตะ (ใช้กรองหยาบที่ฐานข้อมูลก่อน) — null = ไม่จำกัดสาขา */
export function aclBranches(acl: Acl): string[] | null {
  if (acl === null) return null;
  if (acl.pairs.some((p) => p.r === "all") || acl.nb === "all") return null;
  return [...new Set([...acl.pairs.flatMap((p) => p.r as string[]), ...(Array.isArray(acl.nb) ? acl.nb : [])])];
}
/** แบรนด์ที่ ACL อนุญาต — null = ไม่จำกัด */
export const aclBrands = (acl: Acl): string[] | null => (acl === null ? null : acl.pairs.map((p) => p.b));
/** ตัด ACL สองชุด (ต้องผ่านทั้งคู่) */
export function aclAnd(a: Acl, b: Acl): Acl {
  if (a === null) return b;
  if (b === null) return a;
  const inter = (x: "all" | string[], y: "all" | string[]): "all" | string[] => (x === "all" ? y : y === "all" ? x : x.filter((v) => y.includes(v)));
  const pairs: AclPair[] = [];
  for (const p of a.pairs) { const q = b.pairs.find((z) => z.b === p.b); if (!q) continue; const r = inter(p.r, q.r); if (r === "all" || r.length) pairs.push({ b: p.b, r }); }
  const nb = a.nb === "none" || b.nb === "none" ? "none" : inter(a.nb, b.nb);
  return { pairs, nb: Array.isArray(nb) && !nb.length ? "none" : nb };
}
