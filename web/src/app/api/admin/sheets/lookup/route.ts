// =====================================================================
// /api/admin/sheets/lookup — ตัวเลือกในช่องของชีตแม่แบบ (อ่านอย่างเดียว · ตามสิทธิ์ผู้ใช้)
//   POST (same-origin) {kind:"lists"}              → สาขาที่ดูแล (รหัส/ชื่อ) · แบรนด์/หมวดที่เห็นได้ · ชื่อโปรเดิม · ประเภทราคา (+ เพิ่มได้ไหม)
//        {kind:"product", q, exact?}               → ค้นสินค้า (SKU / ชื่อ / บาร์โค้ด) สูงสุด 20 รายการ: SKU · ชื่อ · ราคาปัจจุบัน
//   สิทธิ์: sheet.use · สินค้า/แบรนด์ = ACL รายแบรนด์ (sales.view) ∩ ขอบเขตแบรนด์ (ตรงกับ /api/admin/catalog)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const NONE = "00000000-0000-0000-0000-000000000000";
const BUILTIN: [string, string, string, string][] = [["monthly", "ราคาประจำเดือน", "Monthly price", "月度价格"], ["launch", "ราคาเปิดตัว", "Launch price", "上市价"], ["clearance", "ราคาเคลียร์สต๊อก", "Clearance", "清仓价"], ["event", "ราคาอีเวนต์", "Event price", "活动价"], ["member", "ราคาสมาชิก", "Member price", "会员价"], ["other", "ราคาพิเศษอื่น ๆ", "Other special price", "其他特价"]];

export async function POST(req: NextRequest) {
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
    // รายการตัวเลือกทั้งหมด (โหลดครั้งเดียวตอนเปิดไฟล์)
    const [vb, br, bn, cn, pr, pt] = await Promise.all([
      visibleBranchIds(authz),
      sb.from("branches").select("id,code,name,name_th,is_active").eq("is_active", true).order("code"),
      sb.from("brands").select("id,name").order("name").limit(2000),
      sb.from("categories").select("name_th").order("name_th").limit(5000),
      sb.from("pos_price_rules").select("name").neq("status", "cancelled").order("created_at", { ascending: false }).limit(1000),
      loadPriceTypes(sb, true),
    ]);
    return reply({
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
