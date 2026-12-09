// =====================================================================
// ทดสอบสิทธิ์ /api/admin/pricing?view=products ระดับฟังก์ชัน (pricingProductsView + brandsFor/costAccess) — อ่านอย่างเดียว
//   รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-pricing-products-acl.ts
//   ผู้ใช้สมมติ (ไม่ใช่พนักงานจริง · ไม่มี employee_id) — ไม่สร้าง/แก้ข้อมูลใด ๆ
//   ① เจ้าของ (บริษัท + report.cost) เห็นต้นทุนครบ ② ไม่มี report.cost ③ ถูกซ่อนคอลัมน์ต้นทุน ④ ACL report.cost ปิดรายแบรนด์
//   ⑤ ขอบเขตแบรนด์ (data_scope=brand) ⑥ ซ่อนแบรนด์ทั้งแบรนด์ (visible=false) ⑦ ไม่มีแบรนด์เลย = ว่าง
// =====================================================================
import { createClient } from "@supabase/supabase-js";
import { pricingProductsView } from "../src/lib/server/pricing-products";
import { brandsFor, type Who } from "../src/lib/server/cost-access";
import type { AppAuthz } from "../src/lib/sso/types";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let fails = 0, passes = 0;
const ok = (c: boolean | undefined, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ""); } };
const ALL = ["product.view", "sales.view", "price.list", "price.period", "report.cost", "admin.product_manage", "product.bulk_activate"];
function who(name: string, o: { allow?: string[]; deny?: string[]; scope?: string; brands?: string[]; field?: Record<string, string[]>; brandAccess?: AppAuthz["brand_access"] } = {}): Who {
  const ov: Record<string, string> = {};
  for (const k of o.allow ?? ALL) ov[k] = "allow";
  for (const k of o.deny ?? []) ov[k] = "deny";
  return { email: `zz-pricing-${name}@test.invalid`, authz: { allowed: true, isSuperadmin: false, employee_id: null, role: "staff", data_scope: o.scope ?? "company", branch_ids: [], brand_ids: o.brands ?? [], max_discount_percent: 0, permission_overrides: ov, field_access: o.field ?? {}, brand_access: o.brandAccess ?? {} } as unknown as AppAuthz };
}
type View = Awaited<ReturnType<typeof pricingProductsView>>;
type Prod = { id: string; brand_id: string | null; cost: number | null };
const run = async (w: Who): Promise<View & { products: Prod[] }> => pricingProductsView(sb, w, await brandsFor(w, "sales.view")) as never;
const withCost = (v: { products: Prod[] }) => v.products.filter((p) => p.cost != null);

(async () => {
  // ข้อมูลจริง (อ่านอย่างเดียว): แบรนด์ที่มีสินค้ามากสุด 2 แบรนด์
  const all: Prod[] = [];
  for (let f = 0; ; f += 1000) { const { data } = await sb.from("products").select("id,brand_id,cost").order("id").range(f, f + 999); all.push(...((data ?? []) as Prod[])); if ((data ?? []).length < 1000) break; }
  const cnt = new Map<string, number>(); for (const p of all) if (p.brand_id) cnt.set(p.brand_id, (cnt.get(p.brand_id) ?? 0) + 1);
  // แบรนด์ที่มีสาขา (ขอบเขตแบรนด์คิดจากสาขาของแบรนด์ — แบรนด์ที่ไม่มีสาขาไม่ถูกนับในขอบเขต)
  const withBranch = new Set(((await sb.from("branches").select("brand_id")).data ?? []).map((x) => x.brand_id as string));
  const [A, B] = [...cnt.entries()].filter(([b]) => withBranch.has(b)).sort((a, b) => b[1] - a[1]).map(([b]) => b);
  console.log(`สินค้า ${all.length} · แบรนด์ A=${cnt.get(A)} B=${cnt.get(B)}`);

  console.log("① เจ้าของ/บริษัท + report.cost");
  const sup = await pricingProductsView(sb, { email: "zz-super@test.invalid", authz: { ...who("s").authz, isSuperadmin: true } }, null) as View & { products: Prod[] };
  ok(sup.products.length === all.length, "superadmin เห็นสินค้าทั้งหมด", [sup.products.length, all.length]);
  ok(withCost(sup).length === all.filter((p) => p.cost != null).length && sup.perms && (sup.perms as { cost: boolean }).cost, "superadmin เห็นต้นทุนทุกตัว");
  const owner = await run(who("owner"));
  ok(owner.products.length === all.length && withCost(owner).length === all.filter((p) => p.cost != null).length, "บริษัท + report.cost เห็นต้นทุนทุกตัว");

  console.log("② ไม่มี report.cost");
  const nc = await run(who("nocost", { deny: ["report.cost"] }));
  ok(nc.products.length === all.length && withCost(nc).length === 0 && !(nc.perms as { cost: boolean }).cost, "ไม่มีต้นทุนหลุด · perms.cost=false");
  ok(!(nc.perms as { bulk: boolean }).bulk && !(nc.perms as { review: boolean }).review, "ไม่มีต้นทุน → ปิด bulk/review");

  console.log("③ ถูกซ่อนคอลัมน์ต้นทุน (field_access.pricing = cost) แม้มี report.cost");
  const hid = await run(who("hidden", { field: { pricing: ["cost"] } }));
  ok(withCost(hid).length === 0 && !(hid.perms as { cost: boolean }).cost, "ต้นทุนถูกตัดทั้งหมด (เดิมหลุด)");

  console.log("④ ACL รายแบรนด์: report.cost ปิดเฉพาะแบรนด์ B");
  const acl = await run(who("acl", { brandAccess: { [B]: { perms: { "report.cost": "deny" } } } }));
  ok(acl.products.some((p) => p.brand_id === B), "ยังเห็นสินค้าแบรนด์ B (sales.view ไม่ถูกปิด)");
  ok(acl.products.filter((p) => p.brand_id === B).every((p) => p.cost == null), "ไม่มีต้นทุนแบรนด์ B หลุด (เดิมหลุด)");
  ok(acl.products.filter((p) => p.brand_id === A).some((p) => p.cost != null), "แบรนด์ A ยังเห็นต้นทุน");
  ok(acl.products.filter((p) => !p.brand_id).every((p) => p.cost == null), "สินค้าไม่มีแบรนด์: ถูกจำกัดแบรนด์ → ไม่เห็นต้นทุน (เหมือน /api/admin/costs)");

  console.log("⑤ ขอบเขตแบรนด์ (data_scope=brand, แบรนด์ A)");
  const bs = await run(who("brandA", { scope: "brand", brands: [A] }));
  ok(bs.products.length > 0 && bs.products.every((p) => p.brand_id === A), "เห็นเฉพาะสินค้าแบรนด์ A", bs.products.length);
  ok((bs.brands as { id: string }[]).every((b) => b.id === A), "รายการแบรนด์ = A เท่านั้น");
  ok(withCost(bs).every((p) => p.brand_id === A), "ต้นทุนเฉพาะแบรนด์ A");

  console.log("⑥ ซ่อนแบรนด์ B ทั้งแบรนด์ (visible=false)");
  const vis = await run(who("hideB", { brandAccess: { [B]: { visible: false } } }));
  ok(!vis.products.some((p) => p.brand_id === B) && !(vis.brands as { id: string }[]).some((b) => b.id === B), "ไม่เห็นสินค้า/แบรนด์ B");

  console.log("⑦ ขอบเขตแบรนด์ว่าง");
  const none = await run(who("none", { scope: "brand", brands: [] }));
  ok(none.products.length === 0 && (none.brands as unknown[]).length === 0, "ไม่มีแบรนด์ = ไม่เห็นสินค้า");

  console.log(`\n${passes} ผ่าน · ${fails} ไม่ผ่าน`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
