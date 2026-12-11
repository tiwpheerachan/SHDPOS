// =====================================================================
// /api/admin/pending-sku — คิว "สินค้ารอผูก SKU" (0161) · สิทธิ์ product.pending_map · เห็นเฉพาะสาขาในขอบเขต
//   GET  ?history=1           → บรรทัดรอผูก (ใบรอปิด) หรือประวัติ (ใบที่ปิดบิลแล้ว)
//   GET  ?q=คำค้น             → ค้นสินค้าจริงให้เลือกผูก (SKU / ชื่อ / บาร์โค้ด)
//   POST {action:"map", sale_id, version, line, product_id, serials?, note?}
//   POST {action:"map_bulk", targets:[{sale_id,line}], product_id, note?}  (ชื่อเดียวกันหลายบิล — ไม่ใส่ SN · SN เติมตอนปิดบิล)
//   ผูกแล้ว: กันสต๊อก+SN ทันที · ปิดบิลจริงที่ "บิลรอปิด" (บิลจริง → สมุดสต๊อก → คิว JST)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID, object } from "@/lib/server/sale-validation";
import { listPendingLines } from "@/lib/server/pending-sku";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const MSG: Record<string, string> = {
  deferred_version_conflict: "รายการถูกแก้จากอีกเครื่อง — โหลดใหม่แล้วลองอีกครั้ง",
  deferred_not_pending: "บิลนี้ปิดหรือยกเลิกแล้ว",
  deferred_not_found: "ไม่พบรายการ",
  pending_line_already_mapped: "บรรทัดนี้ผูก SKU ไปแล้ว",
  invalid_pending_line: "บรรทัดไม่ถูกต้อง",
  product_not_found: "ไม่พบสินค้า",
  serial_count_mismatch: "จำนวน SN มากกว่าจำนวนสินค้า",
  serial_not_tracked: "สินค้านี้ไม่ได้ติดตาม SN — ไม่ต้องใส่ SN",
  serial_not_available: "SN ไม่อยู่ในสาขานี้ / ไม่ใช่ของสินค้านี้ / ไม่พร้อมขาย",
  serial_reserved: "SN ถูกจองในบิลอื่น",
  duplicate_serial: "SN ซ้ำ",
  invalid_serial: "SN ไม่ถูกต้อง",
  employee_access_revoked: "บัญชีผู้ทำรายการไม่ได้ใช้งาน",
};
const human = (m: string) => { const k = Object.keys(MSG).find((x) => m.includes(x)); return k ? MSG[k] : m.slice(0, 200); };

async function access(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id || !hasPerm(profile.email, authz, "product.pending_map")) throw new PosError("ไม่มีสิทธิ์ผูก SKU สินค้ารอผูก", 403);
  return { profile, authz, actorId: authz.employee_id as string, branches: await visibleBranchIds(authz) };
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await access(req), sb = supabaseAdmin();
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
    if (q) {
      if (q.length > 100) throw new PosError("คำค้นยาวเกินไป");
      const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const [byText, byCode] = await Promise.all([
        sb.from("products").select("id,sku,name_th,brand_id,price,is_active,track_serial,image_url,kind").or(["sku", "name_th", "name_en", "short_name"].map((f) => `${f}.ilike.${JSON.stringify(pattern)}`).join(",")).order("sku").limit(30),
        sb.from("product_barcodes").select("product_id").eq("barcode", q).limit(5),
      ]);
      if (byText.error || byCode.error) throw new PosError("ค้นหาสินค้าไม่สำเร็จ", 503);
      const extra = (byCode.data ?? []).map((r) => r.product_id).filter((id) => !(byText.data ?? []).some((p) => p.id === id));
      const more = extra.length ? (await sb.from("products").select("id,sku,name_th,brand_id,price,is_active,track_serial,image_url,kind").in("id", extra)).data ?? [] : [];
      const rows = [...more, ...(byText.data ?? [])];
      const brandIds = [...new Set(rows.map((p) => p.brand_id).filter(Boolean))] as string[];
      const brands = brandIds.length ? (await sb.from("brands").select("id,name").in("id", brandIds)).data ?? [] : [];
      return reply({ products: rows.map((p) => ({ ...p, price: Number(p.price ?? 0), brand_name: brands.find((b) => b.id === p.brand_id)?.name ?? null, barcode_hit: extra.includes(p.id) })) });
    }
    const lines = await listPendingLines(sb, ctx.branches, req.nextUrl.searchParams.get("history") === "1");
    return reply({ lines, at: new Date().toISOString() });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, e instanceof PosError ? e.status : 500);
  }
}

async function mapOne(sb: any, ctx: Awaited<ReturnType<typeof access>>, saleId: string, line: number, productId: string, version: number | null, serials: string[], note: string | null) {
  const cur = await sb.from("pos_deferred_sales").select("id,branch_id,version,state").eq("id", saleId).maybeSingle();
  if (cur.error) throw new PosError("อ่านรายการไม่สำเร็จ", 503);
  if (!cur.data) throw new PosError("ไม่พบรายการ", 404);
  if (ctx.branches && !ctx.branches.includes(cur.data.branch_id)) throw new PosError("ไม่มีสิทธิ์ในสาขานี้", 403);
  const r = await sb.rpc("pos_map_deferred_pending_line", { p_id: saleId, p_actor: ctx.actorId, p_version: version ?? cur.data.version, p_line: line, p_product: productId, p_serials: serials, p_note: note });
  if (r.error) throw new PosError(human(r.error.message), 409);
  return r.data;
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const ctx = await access(req), sb = supabaseAdmin();
    const b = object(await req.json());
    if (!UUID.test(b.product_id)) throw new PosError("กรุณาเลือกสินค้าที่จะผูก");
    const note = typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 500) : null;
    if (b.action === "map") {
      if (!UUID.test(b.sale_id) || !Number.isInteger(b.line) || !Number.isSafeInteger(b.version)) throw new PosError("ข้อมูลรายการไม่ถูกต้อง");
      const serials = Array.isArray(b.serials) ? b.serials.filter((s: unknown) => typeof s === "string" && s.trim()).map((s: string) => s.trim().toUpperCase()) : [];
      if (serials.length > 1000) throw new PosError("SN มากเกินไป");
      const item = await mapOne(sb, ctx, b.sale_id, b.line, b.product_id, b.version, serials, note);
      return reply({ ok: true, item: { id: item.id, version: item.version, state: item.state } });
    }
    if (b.action === "map_bulk") {
      const targets = Array.isArray(b.targets) ? b.targets : [];
      if (!targets.length || targets.length > 50) throw new PosError("เลือกได้ 1–50 บรรทัดต่อครั้ง");
      const results: { sale_id: string; line: number; ok: boolean; error?: string }[] = [];
      // ทีละบรรทัด (อ่าน version ล่าสุดทุกครั้ง) — บรรทัดที่ไม่ผ่านไม่กระทบบรรทัดอื่น
      for (const t of targets) {
        const sid = t?.sale_id, line = t?.line;
        if (!UUID.test(sid) || !Number.isInteger(line)) { results.push({ sale_id: String(sid), line: Number(line), ok: false, error: "ข้อมูลไม่ถูกต้อง" }); continue; }
        try { await mapOne(sb, ctx, sid, line, b.product_id, null, [], note); results.push({ sale_id: sid, line, ok: true }); }
        catch (e) { results.push({ sale_id: sid, line, ok: false, error: e instanceof Error ? e.message : "ไม่สำเร็จ" }); }
      }
      return reply({ ok: results.every((r) => r.ok), results });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "ดำเนินการไม่สำเร็จ" }, e instanceof PosError ? e.status : 500);
  }
}
