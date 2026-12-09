// /api/admin/catalog — แคตตาล็อกเต็มทุกแบรนด์ (Dataverse MDM + สินค้า POS) สำหรับหน้า "สินค้าและราคา"
//   GET ?q&brand&cond&pos&sort&limit&offset → { total, summary, rows } (กรอง/เรียง/แบ่งหน้าที่ฐานข้อมูล pos_catalog_list)
//   GET ?key=<sku_id | pos:<product id>> → รายละเอียด (pos_catalog_detail): ยอดรายเดือน · รายสาขา · สต๊อก · รุ่นเดียวกัน
//   สิทธิ์ product.view · เห็นเฉพาะแบรนด์ในขอบเขต (ถูกจำกัดแบรนด์ = ไม่เห็นรายการที่ไม่มีแบรนด์) · ต้นทุนเฉพาะ report.cost
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBrandIds } from "@/lib/sso/scope";
import { aclFor, aclBrands } from "@/lib/sso/access";
import { costAccess } from "@/lib/server/cost-access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONDS = new Set(["normal", "not_normal", "display", "damaged", "spare", "sample", "unreviewed"]);
const POS = new Set(["all", "in", "active", "not_in", "noprice", "selling"]);
const SORT = new Set(["revenue", "units", "name", "price", "last_sold", "stock"]);

async function getHandler(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "product.view")) return reply({ error: "ไม่มีสิทธิ์ดูสินค้า" }, 403);
  // แบรนด์ที่เห็นได้ = สิทธิ์รายแบรนด์ (brand_access — เช่นบัญชี Brand Shop เห็นแค่แบรนด์ตัวเอง) ∩ ขอบเขตแบรนด์หลัก · null = ทุกแบรนด์
  const aclB = aclBrands(await aclFor(profile.email, authz, "sales.view")), scopeB = visibleBrandIds(authz);
  const brands = aclB === null ? scopeB : scopeB === null ? aclB : aclB.filter((b) => scopeB.includes(b));
  // ต้นทุน = report.cost + ไม่ถูกซ่อนคอลัมน์ + ACL รายแบรนด์ของ report.cost (ตัวกลางเดียวกับ /api/admin/pricing · พรีวิวชีต)
  const ca = await costAccess({ email: profile.email, authz });
  const showCost = ca.any;
  const sp = req.nextUrl.searchParams, sb = supabaseAdmin();
  // สิทธิ์รายคอลัมน์ "สินค้าและราคา" (field_access.pricing) — ตัดข้อมูลที่ห้ามเห็นออกก่อนส่ง
  const hideP = new Set(authz.isSuperadmin ? [] : authz.field_access?.pricing ?? []);
  const DROP: Record<string, string[]> = { cost: ["cost"], ref_price: ["ref_price", "ref_price_at"], actual_price: ["avg_price_90d"], sales: ["units_90d", "revenue_90d", "bills_90d", "units_all", "revenue_all", "branches_90d", "last_sold", "bills_all"], stock: ["on_hand", "stock_branches"] };
  const drop = [...(showCost ? [] : ["cost"]), ...[...hideP].flatMap((k) => DROP[k] ?? [])];
  const strip = <T extends Record<string, unknown> | null>(r: T, brandOf?: string | null): T => {
    if (r) { for (const k of drop) delete (r as Record<string, unknown>)[k]; if (!ca.ok(brandOf !== undefined ? brandOf : ((r as Record<string, unknown>).brand_id as string | null))) delete (r as Record<string, unknown>).cost; }
    return r;
  };
  try {
    const ph = sp.get("price_history"), phPos = sp.get("pos_id");
    if (ph || phPos) {
      // ขายที่ราคาไหน ได้เท่าไร (Lark + POS) — ตรวจแบรนด์ก่อน
      const sku = ph ? (await sb.from("dv_skus").select("brand_id").eq("sku_id", ph).maybeSingle()).data : null;
      const pp = phPos && UUID.test(phPos) ? (await sb.from("products").select("brand_id").eq("id", phPos).maybeSingle()).data : null;
      const brand = (pp?.brand_id as string | null) ?? (sku?.brand_id as string | null) ?? null;
      if (brands !== null && (!brand || !brands.includes(brand))) return reply({ error: "สินค้านี้อยู่นอกแบรนด์ที่คุณเห็นได้" }, 403);
      if (hideP.has("sales")) return reply({ points: [], months: [], total: { units: 0, revenue: 0, first: null, last: null }, hidden: true });
      const r = await sb.rpc("pos_price_sales_history", { p_sku_id: ph || null, p_pos: phPos && UUID.test(phPos) ? phPos : null });
      if (r.error) throw Error(r.error.message);
      return reply(r.data);
    }
    const group = sp.get("group");
    if (group) {
      // สินค้าจริง + SKU ย่อย (สี/ความจุ) — กลุ่มจาก Dataverse หรือจับจากชื่อระหว่างรอ
      const r = await sb.rpc("pos_catalog_group", { p_key: group });
      if (r.error) throw Error(r.error.message);
      const g = r.data as { mode: string; skus: (Record<string, unknown> & { brand_id: string | null })[] };
      g.skus = g.skus.filter((x) => brands === null || (x.brand_id && brands.includes(x.brand_id))).map((x) => strip(x));
      return reply(g);
    }
    const key = sp.get("key");
    if (key) {
      const r = await sb.rpc("pos_catalog_detail", { p_key: key });
      if (r.error) throw Error(r.error.message);
      const d = r.data as { dv: { brand_id: string | null } | null; pos: Record<string, unknown> & { brand_id: string | null } | null } & Record<string, unknown>;
      if (!d.dv && !d.pos) return reply({ error: "ไม่พบสินค้า" }, 404);
      const brand = (d.pos?.brand_id as string | null) ?? d.dv?.brand_id ?? null;
      if (brands !== null && (!brand || !brands.includes(brand))) return reply({ error: "สินค้านี้อยู่นอกแบรนด์ที่คุณเห็นได้" }, 403);
      strip(d.pos, brand); strip(d.stats as Record<string, unknown> | null, brand);
      if (hideP.has("sales")) { d.monthly = []; d.by_branch = []; d.price_quality = null; }
      if (hideP.has("stock")) d.stock = [];
      return reply({ ...d, show_cost: showCost });
    }
    const brand = sp.get("brand"), cond = sp.get("cond"), pos = sp.get("pos") ?? "all", sort = sp.get("sort") ?? "revenue";
    const r = await sb.rpc("pos_catalog_list", {
      p_q: (sp.get("q") ?? "").slice(0, 100) || null, p_brands: brands, p_allow_nobrand: brands === null,
      p_brand: brand && UUID.test(brand) ? brand : null, p_cond: cond && CONDS.has(cond) ? cond : null,
      p_pos: POS.has(pos) ? pos : "all", p_sort: SORT.has(sort) ? sort : "revenue",
      p_limit: Math.min(sp.get("bulk") === "1" ? 5000 : 200, Math.max(1, Number(sp.get("limit") ?? 60) || 60)) /* bulk=1: ดึงทั้งชุดมากรอง/เรียงในเครื่อง (ตารางแบบ Excel) */, p_offset: Math.max(0, Number(sp.get("offset") ?? 0) || 0),
    });
    if (r.error) throw Error(r.error.message);
    const d = r.data as { total: number; summary: unknown; rows: Record<string, unknown>[] };
    for (const row of d.rows) strip(row);
    return reply({ ...d, show_cost: showCost });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านแคตตาล็อกไม่สำเร็จ" }, 503); }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
