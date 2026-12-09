// =====================================================================
// /api/admin/brand-settings — ผู้ตั้งค่ารายแบรนด์ + ที่มาของตัวเลขล่าสุด (อ่านอย่างเดียว)
//   GET ?kind=setters&brand=<id>   → ใครตั้ง/ดูค่าคอม และตั้งราคาหลัก/ราคาช่วงเวลา ของแบรนด์นี้ได้ (+ ได้มาจากตำแหน่ง หรือเปิดเฉพาะแบรนด์)
//        สิทธิ์: admin.permission_manage หรือ ตั้งค่าคอม/ตั้งราคา ของแบรนด์นี้ (ต้องเห็นแบรนด์นี้) · แก้ที่ /admin/permissions (ผู้ดูแลสิทธิ์)
//   GET ?kind=price_provenance      → ราคาล่าสุดของแต่ละแบรนด์ที่เห็น มาจากชุดนำเข้า/ชีตไหน ใครทำ เมื่อไร ชุดที่เท่าไร (สิทธิ์ดูราคา)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { permAnyBrand } from "@/lib/sso/access";
import { brandsFor } from "@/lib/server/cost-access";
import { brandSetters, setterVia } from "@/lib/server/brand-setters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const w = { email: profile.email, authz }, sb = supabaseAdmin();
  const kind = req.nextUrl.searchParams.get("kind");
  try {
    if (kind === "setters") {
      const brand = String(req.nextUrl.searchParams.get("brand") ?? "");
      if (!UUID.test(brand)) return reply({ error: "เลือกแบรนด์" }, 400);
      const admin = hasPerm(profile.email, authz, "admin.permission_manage");
      const vis = await brandsFor(w, "sales.view");
      if (!admin && vis !== null && !vis.includes(brand)) return reply({ error: "แบรนด์นี้อยู่นอกสิทธิ์ของคุณ" }, 403);
      const mine = await Promise.all((["commission.manage", "commission.view", "price.list", "price.period"] as const).map((k) => setterVia(profile.email, authz, brand, k)));
      if (!admin && !mine.some(Boolean)) return reply({ error: "ไม่มีสิทธิ์ดูผู้ตั้งค่าของแบรนด์นี้" }, 403);
      const b = await sb.from("brands").select("id,name").eq("id", brand).maybeSingle();
      return reply({ brand: b.data, setters: await brandSetters(sb, brand), can_edit: admin, edit_href: "/admin/permissions" });
    }
    if (kind === "price_provenance") {
      if (!(permAnyBrand(profile.email, authz, "price.list") || permAnyBrand(profile.email, authz, "price.period") || hasPerm(profile.email, authz, "product.view"))) return reply({ error: "ไม่มีสิทธิ์ดูราคา" }, 403);
      const vis = await brandsFor(w, "sales.view");
      const ids = vis ?? ((await sb.from("brands").select("id").limit(2000)).data ?? []).map((x) => String(x.id));
      if (!ids.length) return reply({ items: [] });
      const [{ data, error }, bn] = await Promise.all([sb.rpc("pos_price_provenance", { p_brands: ids }), sb.from("brands").select("id,name").in("id", ids)]);
      if (error) throw Error(error.message);
      const names = new Map((bn.data ?? []).map((x) => [String(x.id), String(x.name)]));
      return reply({ items: ((data ?? []) as { brand_id: string }[]).map((x) => ({ ...x, brand: names.get(x.brand_id) ?? null })) });
    }
    return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, 503);
  }
}
