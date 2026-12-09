import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { catalogBrandIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { compressedJson } from "@/lib/server/compressed-json";
import { toColumnar } from "@/lib/catalog-wire";
export const dynamic = "force-dynamic";
// เผื่อธุรกรรมที่ค้างนาน (updated_at = เวลาเริ่มธุรกรรม) → ดึงย้อนหลังซ้อนทับ 15 นาทีเสมอ
const SINCE_OVERLAP_MS = 15 * 60_000;
/** GET /api/pos/catalog?cursor=&fmt=c&since=&scope=
 *  - เดิม: ส่งสินค้าทั้งหมดทีละ 500 แถว
 *  - since+scope (ส่วนต่าง): ส่งเฉพาะแถวที่ updated_at ≥ since−15 นาที ถ้า scope (แบรนด์ที่เห็น+สิทธิ์ต้นทุน) ยังเหมือนเดิม
 *    ไม่เหมือน → ส่งทั้งหมด (full=true) · fmt=c = ส่งแบบคอลัมน์ · ตอบแบบบีบอัด br/gzip */
export async function GET(req: NextRequest) {
  try {
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile)
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const authz = await resolveAuthz(profile);
    if (!authz.allowed || !hasPerm(profile.email, authz, "inventory.view"))
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const sp = req.nextUrl.searchParams;
    const cursor = sp.get("cursor");
    if (cursor && !/^[0-9a-f-]{36}$/i.test(cursor))
      return NextResponse.json({ error: "invalid_cursor" }, { status: 400 });
    const columnar = sp.get("fmt") === "c";
    const sinceRaw = sp.get("since");
    const sinceMs = sinceRaw ? Date.parse(sinceRaw) : NaN;
    if (sinceRaw && !Number.isFinite(sinceMs))
      return NextResponse.json({ error: "invalid_since" }, { status: 400 });
    const sb = supabaseAdmin();
    // brand scope → รวมทุกแบรนด์ที่สาขาของตนขาย (branch_brands) ให้ขาย/แถมข้ามแบรนด์ได้
    const brands = await catalogBrandIds(authz);
    const cost = hasPerm(profile.email, authz, "report.cost");
    const scopeKey = crypto
      .createHash("sha1")
      .update(JSON.stringify([authz.employee_id ?? null, cost, brands === null ? null : [...brands].sort()]))
      .digest("hex")
      .slice(0, 16);
    const delta = Number.isFinite(sinceMs) && sp.get("scope") === scopeKey;
    const meta = { actor_id: authz.employee_id, scope_key: scopeKey, full: !delta };
    const send = (body: Record<string, unknown>) => compressedJson(req, body);
    // แบบคอลัมน์ (ไคลเอนต์ใหม่) ใช้หน้าละ 1000 แถว = รอบไป-กลับน้อยลงบนเน็ตช้า · แบบเดิม 500 แถว
    const pageSize = columnar ? 1000 : 500;
    let q = sb
      .from("products")
      .select("*,product_barcodes(barcode)")
      .order("id")
      .limit(pageSize);
    if (cursor) q = q.gt("id", cursor);
    if (delta) q = q.gte("updated_at", new Date(sinceMs - SINCE_OVERLAP_MS).toISOString());
    if (brands !== null) {
      if (!brands.length)
        return send({
          ...meta,
          items: columnar ? toColumnar([]) : [],
          has_more: false,
          next_cursor: null,
          max_updated_at: null,
        });
      q = q.in("brand_id", brands);
    }
    const { data, error } = await q;
    if (error || !data)
      return NextResponse.json(
        { error: "อ่านแคตตาล็อกกลางไม่สำเร็จ" },
        { status: 503 },
      );
    let maxUpdated: string | null = null;
    const items = data.map((p) => {
      const { product_barcodes, ...product } = p;
      if (product.updated_at && (!maxUpdated || Date.parse(product.updated_at) > Date.parse(maxUpdated)))
        maxUpdated = product.updated_at;
      return {
        ...product,
        ...(!cost ? { cost: 0, review_note: null } : {}),
        barcodes: product_barcodes.map((b: { barcode: string }) => b.barcode),
      };
    });
    return send({
      ...meta,
      items: columnar ? toColumnar(items) : items,
      has_more: data.length === pageSize,
      next_cursor: data.length === pageSize ? data[data.length - 1].id : null,
      max_updated_at: maxUpdated,
    });
  } catch {
    return NextResponse.json(
      { error: "อ่านแคตตาล็อกกลางไม่สำเร็จ" },
      { status: 503 },
    );
  }
}
