// =====================================================================
// /api/admin/costs — นำเข้าต้นทุนสินค้า (Excel) · ตรวจก่อนบันทึก · ประวัติ · ย้อนกลับทั้งชุด
//   GET  ?kind=batches                      → ประวัติการนำเข้า
//   GET  ?kind=template&scope=stocked|all   → รายการสินค้าสำหรับแม่แบบ (SKU · ชื่อ · ต้นทุนปัจจุบัน · คงเหลือรวม)
//   POST {action:"preview", rows:[{sku,cost}]}  → จับคู่ SKU · ต้นทุนเดิม→ใหม่ · SKU ไม่พบ · ค่าไม่ถูกต้อง
//   POST {action:"apply", rows:[{product_id,cost}], file_name, reason}
//   POST {action:"revert", batch_id, reason}
//   สิทธิ์: report.cost + product.cost_manage · แบรนด์ = สิทธิ์รายแบรนด์ report.cost ∩ ขอบเขตแบรนด์ (ถูกจำกัดแบรนด์ → ไม่เห็น/แก้สินค้าที่ไม่มีแบรนด์)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { aclBrands, aclFor } from "@/lib/sso/access";
import { visibleBrandIds } from "@/lib/sso/scope";
import { matchCostRows } from "@/lib/server/cost-match";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id || !hasPerm(profile.email, authz, "report.cost") || !hasPerm(profile.email, authz, "product.cost_manage")) throw new PosError("ต้องมีสิทธิ์ดูต้นทุนและนำเข้าต้นทุน", 403);
  const a = aclBrands(await aclFor(profile.email, authz, "report.cost")), sc = visibleBrandIds(authz);
  const brands = a === null ? sc : sc === null ? a : a.filter((b) => sc.includes(b));
  return { actor: authz.employee_id, brands, okBrand: (b: string | null) => brands === null || (!!b && brands.includes(b)) };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; ; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}

export async function GET(req: NextRequest) {
  try {
    const c = await ctx(req);
    const sb = supabaseAdmin(), kind = req.nextUrl.searchParams.get("kind");
    if (kind === "template") {
      const prods = await pageAll<{ id: string; sku: string; name_th: string; cost: number | null; is_active: boolean; brand_id: string | null }>((f, t) => sb.from("products").select("id,sku,name_th,cost,is_active,brand_id").order("sku").range(f, t));
      const lv = await pageAll<{ product_id: string; qty_on_hand: number }>((f, t) => sb.from("stock_levels").select("product_id,qty_on_hand").neq("qty_on_hand", 0).order("product_id").range(f, t));
      const oh = new Map<string, number>(); for (const l of lv) oh.set(l.product_id, (oh.get(l.product_id) ?? 0) + Number(l.qty_on_hand));
      const stocked = req.nextUrl.searchParams.get("scope") !== "all";
      const brands = new Map(((await sb.from("brands").select("id,name")).data ?? []).map((b) => [b.id, b.name]));
      return reply({ rows: prods.filter((p) => c.okBrand(p.brand_id) && (!stocked || oh.has(p.id) || p.is_active)).map((p) => ({ sku: p.sku, name: p.name_th, brand: p.brand_id ? brands.get(p.brand_id) ?? "" : "", cost: Number(p.cost ?? 0), on_hand: oh.get(p.id) ?? 0 })) });
    }
    const r = await sb.from("pos_cost_batches").select("id,title,file_name,reason,rows,changed,status,created_at,reverted_at,revert_result,creator:employees!pos_cost_batches_created_by_fkey(first_name,last_name,nickname)").order("created_at", { ascending: false }).limit(50);
    if (r.error) throw Error(r.error.message);
    return reply({ batches: r.data });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await ctx(req), sb = supabaseAdmin();
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (b.action === "preview") {
      const rows = Array.isArray(b.rows) ? (b.rows as { sku?: unknown; cost?: unknown }[]).slice(0, 20000) : [];
      if (!rows.length) throw new PosError("ไม่มีแถวข้อมูล");
      const found = await pageAll<{ id: string; sku: string; name_th: string; cost: number | null; brand_id: string | null }>((f, t) => sb.from("products").select("id,sku,name_th,cost,brand_id").order("id").range(f, t));
      // ตัวจับคู่กลาง (ใช้ร่วมกับพรีวิวชีตแม่แบบต้นทุน) — SKU ไม่สนตัวพิมพ์ · นอกแบรนด์ที่มีสิทธิ์ = เหมือนไม่พบ (ไม่เปิดเผยต้นทุนเดิม)
      const { matched, unknown, invalid, unchanged } = matchCostRows(found, c.okBrand, rows);
      return reply({ matched, unknown, invalid, unchanged });
    }
    if (b.action === "apply") {
      const rows = Array.isArray(b.rows) ? (b.rows as { product_id?: unknown; cost?: unknown }[]).filter((r) => UUID.test(String(r.product_id)) && Number.isFinite(Number(r.cost))).map((r) => ({ product_id: r.product_id, cost: Number(r.cost) })) : [];
      if (!rows.length) throw new PosError("ไม่มีรายการที่จะบันทึก");
      const reason = String(b.reason ?? "").trim();
      if (reason.length < 3) throw new PosError("กรุณาระบุเหตุผล/ที่มาของต้นทุน");
      if (c.brands !== null) {
        const ids = [...new Set(rows.map((r) => String(r.product_id)))];
        for (let i = 0; i < ids.length; i += 500) {
          const pr = await sb.from("products").select("id,brand_id").in("id", ids.slice(i, i + 500));
          if (pr.error) throw Error(pr.error.message);
          if ((pr.data ?? []).some((p) => !c.okBrand(p.brand_id as string | null))) throw new PosError("มีสินค้านอกแบรนด์ที่คุณมีสิทธิ์ดูต้นทุน", 403);
        }
      }
      const r = await sb.rpc("pos_import_costs", { p_actor: c.actor, p_meta: { title: `นำเข้าต้นทุน: ${reason}`.slice(0, 200), file_name: String(b.file_name ?? "").slice(0, 200), reason }, p_rows: rows });
      if (r.error) throw new PosError("บันทึกต้นทุนไม่สำเร็จ: " + r.error.message, 409);
      return reply(r.data);
    }
    if (b.action === "revert") {
      if (!UUID.test(String(b.batch_id))) throw new PosError("รายการไม่ถูกต้อง");
      const r = await sb.rpc("pos_revert_cost_batch", { p_actor: c.actor, p_batch: b.batch_id, p_reason: String(b.reason ?? "").slice(0, 500) || null });
      if (r.error) throw new PosError(r.error.message === "cost_batch_already_reverted" ? "ชุดนี้ย้อนกลับไปแล้ว" : "ย้อนกลับไม่สำเร็จ: " + r.error.message, 409);
      return reply(r.data);
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
