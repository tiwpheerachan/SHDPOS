// =====================================================================
// /api/admin/sheets/lookup — ตัวเลือกในช่องของชีตแม่แบบ (อ่านอย่างเดียว · ตามสิทธิ์ผู้ใช้)
//   POST (same-origin) {kind:"lists"}              → สาขาที่ดูแล (รหัส/ชื่อ) · แบรนด์/หมวดที่เห็นได้ · ชื่อโปรเดิม · ประเภทราคา (+ เพิ่มได้ไหม)
//        {kind:"product", q, exact?}               → ค้นสินค้า (SKU / ชื่อ / บาร์โค้ด) สูงสุด 20 รายการ: SKU · ชื่อ · ราคาปัจจุบัน
//        {kind:"lists", template:"commission"}     → + รหัสแผนค่าคอมที่ตั้งค่าได้ (รหัส · ชื่อ · แบรนด์ · รอบ · รุ่น) สำหรับช่องรหัสแผน
//        {kind:"commission_plan_rows", code, lang}  → แถวของ 3 ชีตของแผนนั้น (เลือกรหัสเดิม = แก้แผนนั้น) · ตามแบรนด์ที่เห็นเท่านั้น
//   สิทธิ์: sheet.use · สินค้า/แบรนด์ = ACL รายแบรนด์ (sales.view) ∩ ขอบเขตแบรนด์ (ตรงกับ /api/admin/catalog)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { withCompression } from "@/lib/server/with-compression";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { aclBrands, aclFor } from "@/lib/sso/access";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
import { isSameOrigin } from "@/lib/server/same-origin";
import { loadPriceTypes } from "@/lib/server/price-types";
import { normText } from "@/lib/sheets/typed";
import { thaiLayoutToEn } from "@/lib/sheets/template-lint";
import { permAnyBrand } from "@/lib/sso/access";
import { templateById } from "@/lib/sheets/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const NONE = "00000000-0000-0000-0000-000000000000";
const BUILTIN: [string, string, string, string][] = [["monthly", "ราคาประจำเดือน", "Monthly price", "月度价格"], ["launch", "ราคาเปิดตัว", "Launch price", "上市价"], ["clearance", "ราคาเคลียร์สต๊อก", "Clearance", "清仓价"], ["event", "ราคาอีเวนต์", "Event price", "活动价"], ["member", "ราคาสมาชิก", "Member price", "会员价"], ["other", "ราคาพิเศษอื่น ๆ", "Other special price", "其他特价"]];

export const POST = withCompression(postHandler);
async function postHandler(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "sheet.use")) return reply({ error: "ไม่มีสิทธิ์ใช้ชีตงาน" }, 403);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sb = supabaseAdmin();
  const a = aclBrands(await aclFor(profile.email, authz, "sales.view")), s = visibleBrandIds(authz);
  const brands = a === null ? s : s === null ? a : a.filter((x) => s.includes(x));
  try {
    if (b.kind === "product") {
      const raw = normText(String(b.q ?? "")).trim().slice(0, 60);
      if (!raw) return reply({ items: [] });
      const qs = [...new Set([raw, thaiLayoutToEn(raw)])].map((x) => x.replace(/[,()*%\\:"]/g, "_"));
      let q = sb.from("products").select("id,sku,name_th,price,is_active,brand_id").order("sku").limit(b.exact ? 5 : 20);
      if (brands !== null) q = q.in("brand_id", brands.length ? brands : [NONE]);
      // เฉพาะแบรนด์ (เช่น แบรนด์ของแผนค่าคอม) — ยังอยู่ใต้สิทธิ์แบรนด์ของผู้ใช้
      if (typeof b.brand === "string" && b.brand.trim()) { const br = await sb.from("brands").select("id").ilike("name", b.brand.trim().replace(/[\\%_]/g, (m) => `\\${m}`)).limit(1).maybeSingle(); q = q.eq("brand_id", (br.data?.id as string | undefined) ?? NONE); }
      q = b.exact ? q.ilike("sku", qs[0]) : q.or(qs.flatMap((x) => [`sku.ilike.*${x}*`, `name_th.ilike.*${x}*`]).join(","));
      const [r, bc] = await Promise.all([q, /^\d{6,}$/.test(raw) ? sb.from("product_barcodes").select("product_id,barcode").eq("barcode", raw).limit(3) : Promise.resolve({ data: [] as { product_id: string }[] })]);
      if (r.error) throw Error(r.error.message);
      let items = (r.data ?? []).map((p) => ({ sku: p.sku as string, name: p.name_th as string, price: p.price == null ? null : Number(p.price), active: !!p.is_active }));
      const bcIds = (bc.data ?? []).map((x) => x.product_id);
      if (bcIds.length) { let q2 = sb.from("products").select("sku,name_th,price,is_active,brand_id").in("id", bcIds); if (brands !== null) q2 = q2.in("brand_id", brands.length ? brands : [NONE]); const r2 = await q2; items = [...(r2.data ?? []).map((p) => ({ sku: p.sku as string, name: p.name_th as string, price: p.price == null ? null : Number(p.price), active: !!p.is_active, barcode: raw })), ...items]; }
      // ตรงตัวก่อน → ขึ้นต้นด้วย → มีคำค้น
      const k = raw.toUpperCase();
      items.sort((x, y) => Number(y.sku.toUpperCase() === k) - Number(x.sku.toUpperCase() === k) || Number(y.sku.toUpperCase().startsWith(k)) - Number(x.sku.toUpperCase().startsWith(k)));
      return reply({ items: items.slice(0, 20) });
    }
    if (b.kind === "commission_plan_rows") {
      if (!(permAnyBrand(profile.email, authz, "commission.manage") || permAnyBrand(profile.email, authz, "commission.view"))) return reply({ error: "ไม่มีสิทธิ์ดูแผนค่าคอม" }, 403);
      const { templateRows } = await import("@/lib/server/sheet-templates");
      const lang = b.lang === "en" || b.lang === "zh" ? b.lang : "th";
      const r = await templateRows(sb, { email: profile.email, authz }, templateById("commission")!, { mode: "current", code: String(b.code ?? "").slice(0, 40) }, lang);
      return reply({ P: r.rows, T: r.parts?.targets ?? [], S: r.parts?.splits ?? [] });
    }
    // รายการตัวเลือกทั้งหมด (โหลดครั้งเดียวตอนเปิดไฟล์)
    const [vb, br, bn, cn, pr, pt, bb] = await Promise.all([
      visibleBranchIds(authz),
      sb.from("branches").select("id,code,name,name_th,is_active,brand_id").eq("is_active", true).order("code"),
      sb.from("brands").select("id,name").order("name").limit(2000),
      sb.from("categories").select("name_th").order("name_th").limit(5000),
      sb.from("pos_price_rules").select("name").neq("status", "cancelled").order("created_at", { ascending: false }).limit(1000),
      loadPriceTypes(sb, true),
      sb.from("branch_brands").select("branch_id,brand_id").limit(20000),
    ]);
    // สาขาตามแบรนด์ (แบรนด์หลักของสาขา + ร้านรวมที่ขายแบรนด์นั้น · branch_brands) — เฉพาะสาขา/แบรนด์ที่ผู้ใช้เห็น → ตัวเลือก “<แบรนด์> ทุกสาขา”
    const visBr = (br.data ?? []).filter((x) => vb === null || vb.includes(x.id as string));
    const sells = new Map<string, Set<string>>();
    for (const x of visBr) if (x.brand_id) (sells.get(String(x.brand_id)) ?? sells.set(String(x.brand_id), new Set()).get(String(x.brand_id))!).add(String(x.id));
    const visIds = new Set(visBr.map((x) => String(x.id)));
    for (const x of bb.data ?? []) if (visIds.has(String(x.branch_id))) (sells.get(String(x.brand_id)) ?? sells.set(String(x.brand_id), new Set()).get(String(x.brand_id))!).add(String(x.branch_id));
    const codeOf = new Map(visBr.map((x) => [String(x.id), String(x.code)]));
    const brand_groups = (bn.data ?? []).filter((x) => (brands === null || brands.includes(x.id as string)) && sells.get(String(x.id))?.size).map((x) => ({ brand: String(x.name), codes: [...sells.get(String(x.id))!].map((id) => codeOf.get(id)!).filter(Boolean).sort() }));
    // ช่องรหัสแผน (แม่แบบค่าคอม): แผนปัจจุบันที่ผู้ใช้ตั้งค่าได้ + รหัสทั้งหมดที่ใช้แล้ว (กันชน — ไม่ส่งรายละเอียดแผนนอกสิทธิ์)
    let commission_plans: { code: string; name: string; brand: string | null; start: string; period: string; version: number; status: string }[] | undefined, commission_codes: string[] | undefined;
    if (b.template === "commission" && permAnyBrand(profile.email, authz, "commission.manage")) {
      const { currentPlans, commissionManageBrands } = await import("@/lib/server/commission");
      const w = { email: profile.email, authz };
      const [plans, mb, all] = await Promise.all([currentPlans(sb, w), commissionManageBrands(w), sb.from("pos_commission_plans").select("code").eq("is_current", true).limit(5000)]);
      const bName = new Map((bn.data ?? []).map((x) => [String(x.id), String(x.name)]));
      commission_plans = plans.filter((p) => p.status !== "cancelled" && (mb === null || (!!p.brand_id && mb.includes(p.brand_id)))).map((p) => ({ code: p.code, name: p.name, brand: p.brand_id ? bName.get(p.brand_id) ?? null : null, start: new Date(Date.parse(p.starts_at) + 7 * 3600_000).toISOString().slice(0, 10), period: p.period_type, version: p.version, status: p.status }));
      commission_codes = (all.data ?? []).map((x) => String(x.code));
    }
    return reply({
      ...(commission_plans ? { commission_plans, commission_codes } : {}),
      brand_groups,
      branches: (br.data ?? []).filter((x) => vb === null || vb.includes(x.id as string)).map((x) => ({ code: x.code as string, name: ((x.name_th as string | null) || (x.name as string)) })),
      brands: (bn.data ?? []).filter((x) => brands === null || brands.includes(x.id as string)).map((x) => String(x.name)),
      categories: [...new Set((cn.data ?? []).map((x) => String(x.name_th ?? "")).filter(Boolean))],
      promos: [...new Set((pr.data ?? []).map((x) => String(x.name ?? "").trim()).filter(Boolean))].slice(0, 300),
      price_types: pt ? pt.filter((x) => x.active).map((x) => ({ code: x.code, th: x.label_th, en: x.label_en ?? x.label_th, zh: x.label_zh ?? x.label_en ?? x.label_th, color: x.color, builtin: x.builtin })) : BUILTIN.map(([code, th, en, zh]) => ({ code, th, en, zh, color: null, builtin: true })),
      can_add_price_type: !!pt && hasPerm(profile.email, authz, "price.type_manage"),
      price_types_ready: !!pt,
    });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "โหลดตัวเลือกไม่สำเร็จ" }, 503);
  }
}
