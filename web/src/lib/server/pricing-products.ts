// /api/admin/pricing?view=products — สินค้า (ตามขอบเขตแบรนด์) + ราคาที่ใช้ขายตอนนี้ (กฎทุกสาขา) · แบรนด์/หมวด/สาขา · สิทธิ์
//   แยกจาก route เพื่อทดสอบสิทธิ์ระดับฟังก์ชันได้ (scripts/test-pricing-products-acl.ts)
//   เร็วขึ้น: ทุกคำถามยิงพร้อมกัน · สินค้าดึงหลายหน้าพร้อมกัน · ราคาที่ใช้ขาย = ดึงเฉพาะสินค้าที่มีกฎมีผล (onlyRules)
//     + ราคาหลักที่ตั้งล่วงหน้าถึงเวลาแล้วแต่ยังไม่ถูกปรับ (เหมือน pos_effective_prices) — ไม่ต้องส่งรหัสสินค้าทั้งหมดเข้าฟังก์ชันทีละ 1,000
//   ความปลอดภัย: ต้นทุนส่งเฉพาะแบรนด์ที่ผู้ใช้เห็นต้นทุนได้ (costAccess = report.cost + ไม่ถูกซ่อนคอลัมน์ต้นทุน + ACL รายแบรนด์ report.cost)
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPerm } from "@/lib/sso/guard";
import { permAnyBrand } from "@/lib/sso/access";
import { visibleBranchIds } from "@/lib/sso/scope";
import { effectivePrices } from "@/lib/server/effective-prices";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { costAccess, type Who } from "@/lib/server/cost-access";

const NO_BRANCH = "00000000-0000-0000-0000-000000000000";
const PAGE = 1000;
/** คอลัมน์ที่หน้าเว็บอ่านจริง (ตัด name_en/kind/updated_at ที่ไม่มีหน้าไหนใช้ออก) */
const COLS = "id,sku,name_th,brand_id,category_id,price,cost,is_active,track_serial,image_url";
type Row = { id: string; sku: string; name_th: string; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; track_serial: boolean; image_url: string | null };

/** สินค้าทั้งหมดในขอบเขต — นับก่อนแล้วดึงทุกหน้าพร้อมกัน (PostgREST จำกัด 1,000 แถวต่อครั้ง) · เรียง sku,id เหมือนเดิม */
async function productsInScope(sb: SupabaseClient, brands: string[] | null): Promise<Row[]> {
  const page = (f: number) => { let q = sb.from("products").select(COLS); if (brands !== null) q = q.in("brand_id", brands); return q.order("sku").order("id").range(f, f + PAGE - 1); };
  let cq = sb.from("products").select("id", { count: "exact", head: true }); if (brands !== null) cq = cq.in("brand_id", brands);
  const [first, cnt] = await Promise.all([page(0), cq]);
  if (first.error) throw Error("อ่านสินค้าไม่สำเร็จ");
  const rows = (first.data ?? []) as unknown as Row[];
  let last = rows.length, next = PAGE;
  if (last === PAGE) {
    const pages = Math.max(1, Math.ceil((cnt.count ?? 0) / PAGE));
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => page((i + 1) * PAGE)));
    for (const r of rest) { if (r.error) throw Error("อ่านสินค้าไม่สำเร็จ"); rows.push(...((r.data ?? []) as unknown as Row[])); last = (r.data ?? []).length; }
    next = pages * PAGE;
    // มีสินค้าเพิ่มระหว่างนับกับดึง (หน้าสุดท้ายยังเต็ม) → ดึงต่อทีละหน้าจนครบ (กรณีหายาก)
    while (last === PAGE && next < 200_000) { const r = await page(next); if (r.error) throw Error("อ่านสินค้าไม่สำเร็จ"); rows.push(...((r.data ?? []) as unknown as Row[])); last = (r.data ?? []).length; next += PAGE; }
  }
  const seen = new Set<string>();
  return rows.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

/** brands = แบรนด์ที่เห็นได้ (ACL sales.view ∩ ขอบเขตแบรนด์) · null = ทุกแบรนด์ */
export async function pricingProductsView(sb: SupabaseClient, w: Who, brands: string[] | null) {
  if (brands !== null && !brands.length) return { products: [], brands: [], categories: [], branches: [], perms: {} };
  const now = new Date().toISOString();
  const branchesP = visibleBranchIds(w.authz).then(async (allowed) => {
    let bq = sb.from("branches").select("id,code,name,name_th,brand_id").eq("is_active", true).order("code");
    if (allowed !== null) bq = bq.in("id", allowed.length ? allowed : [NO_BRANCH]);
    const [rows, bbm] = await Promise.all([bq, branchBrandMap(allowed)]);
    // แบรนด์ที่แต่ละสาขาขาย — ใช้เลือก "สาขานี้เอาแบรนด์ไหน" ตอนดาวน์โหลดเทมเพลต
    return (rows.data ?? []).map((b) => ({ ...b, brand_ids: bbm.map[b.id] ?? (b.brand_id ? [b.brand_id] : []) }));
  });
  const [prods, brandRows, cats, branches, eff, due, branchRulesR, ca] = await Promise.all([
    productsInScope(sb, brands),
    sb.from("brands").select("id,name,origin").order("name"),
    sb.from("categories").select("id,name_th").order("name_th"),
    branchesP,
    // ราคาช่วงเวลาที่มีผลตอนนี้ (กฎทุกสาขา) — กรองในฐานข้อมูลเหลือเฉพาะสินค้าที่มีกฎ
    effectivePrices(sb, NO_BRANCH, null, now, { onlyRules: true }),
    // ราคาหลักที่ตั้งล่วงหน้าถึงเวลาแล้วแต่ยังรอปรับ — pos_effective_prices ใช้ค่านี้เป็นราคาหลัก
    sb.from("price_list_schedules").select("product_id,price,effective_at").eq("status", "pending").lte("effective_at", now).order("effective_at", { ascending: false }),
    // กฎที่จำกัดเฉพาะบางสาขา (ไม่โชว์ในราคากลาง) → บอกจำนวนไว้
    sb.from("pos_price_rules").select("scope,product_ids,category_id,brand_id").eq("status", "active").lte("starts_at", now).gt("ends_at", now).neq("branch_ids", "{}"),
    costAccess(w),
  ]);
  if (due.error) throw Error("อ่านราคาล่วงหน้าไม่สำเร็จ");
  const dueList = new Map<string, number>();
  for (const s of due.data ?? []) if (!dueList.has(s.product_id as string)) dueList.set(s.product_id as string, Number(s.price));
  const branchRules = branchRulesR.data ?? [];
  const products = prods.map((p) => {
    const e = eff.get(p.id);
    const local = branchRules.filter((r) => r.scope === "sku" ? (r.product_ids as string[]).includes(p.id) : r.scope === "category" ? r.category_id === p.category_id && (!r.brand_id || r.brand_id === p.brand_id) : r.brand_id === p.brand_id).length;
    return { ...p, cost: ca.ok(p.brand_id) ? p.cost : null, current_price: e?.price ?? dueList.get(p.id) ?? Number(p.price), rule_id: e?.rule_id ?? null, rule_name: e?.rule_name ?? null, price_type: e?.price_type ?? null, rule_ends_at: e?.ends_at ?? null, branch_rules: local };
  });
  // ราคา/ค่าคอม ให้สิทธิ์รายแบรนด์ได้ (ผู้ตั้งค่ารายแบรนด์ · 0112) → เปิดแท็บเมื่อมีอย่างน้อยหนึ่งแบรนด์ · ตรวจรายแถวที่ API
  const can = (k: Parameters<typeof hasPerm>[2]) => (/^(price\.(list|period)|commission\.(view|manage))$/.test(k) ? permAnyBrand(w.email, w.authz, k) : hasPerm(w.email, w.authz, k));
  const cost = ca.any, company = w.authz.isSuperadmin || w.authz.data_scope === "company";
  return {
    products, brands: brands === null ? brandRows.data ?? [] : (brandRows.data ?? []).filter((b) => brands.includes(b.id)), categories: (cats.data ?? []).map((x) => ({ id: x.id, name: x.name_th })), branches,
    perms: { list: can("price.list"), period: can("price.period"), cost, review: can("admin.product_manage") && cost && company, gift: can("campaign.manage"), block: can("product.sale_block"), hold: can("inventory.hold"), bulk: can("product.bulk_activate") && can("admin.product_manage") && cost && company, commission: can("commission.manage"), commission_view: can("commission.view") },
  };
}
