// =====================================================================
// /api/admin/sale-controls — ระงับขายรายสินค้า (ทุกสาขา/บางสาขา) + กันสต๊อก
//   GET  ?kind=blocks|holds [&product_id] [&branch_id]  → รายการที่ยังมีผล (+ ที่จบแล้วล่าสุด)
//   POST {action:"block_create", product_ids, branch_ids([]=ทุกสาขา), reason, ends_at?}   สิทธิ์ product.sale_block
//   POST {action:"block_release", id, note?}
//   POST {action:"hold_create", branch_id, product_id, qty, reason, expires_at?}         สิทธิ์ inventory.hold
//   POST {action:"hold_release", id, note?}
//   ผู้ที่เห็นเฉพาะบางสาขา: ระงับ/กันได้เฉพาะสาขาตัวเอง (ระงับทุกสาขาต้องระดับบริษัท)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID, object } from "@/lib/server/sale-validation";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
const ERR: Record<string, string> = { hold_invalid_qty: "จำนวนไม่ถูกต้อง", hold_invalid_expiry: "วันหมดอายุต้องเป็นเวลาในอนาคต", hold_not_active: "รายการนี้ถูกปล่อยหรือหมดอายุแล้ว" };
const human = (m: string) => m.startsWith("hold_exceeds_available") ? `กันเกินยอดที่ขายได้ (ขายได้ ${Number(m.split(":")[1]) || 0} ชิ้น)` : ERR[m] ?? m;

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id) throw new PosError("ไม่มีสิทธิ์", 403);
  const can = { block: hasPerm(profile.email, authz, "product.sale_block"), hold: hasPerm(profile.email, authz, "inventory.hold") };
  return { actor: authz.employee_id, can, branches: await visibleBranchIds(authz) };
}
const isoOrNull = (v: unknown) => { if (v == null || v === "") return null; const d = new Date(String(v)); if (Number.isNaN(d.getTime())) throw new PosError("วันที่ไม่ถูกต้อง"); return d.toISOString(); };

export async function GET(req: NextRequest) {
  try {
    const c = await ctx(req);
    if (!c.can.block && !c.can.hold) throw new PosError("ไม่มีสิทธิ์ดูการระงับขาย/กันสต๊อก", 403);
    const sp = req.nextUrl.searchParams, kind = sp.get("kind") === "holds" ? "holds" : "blocks";
    const pid = sp.get("product_id"), bid = sp.get("branch_id");
    const sb = supabaseAdmin();
    if (kind === "blocks") {
      await sb.from("pos_product_sale_blocks").update({ active: false, release_note: "สิ้นสุดตามกำหนด" }).eq("active", true).lt("ends_at", new Date().toISOString());
      let q = sb.from("pos_product_sale_blocks").select("id,product_id,branch_id,reason,starts_at,ends_at,active,created_at,released_at,release_note,products(sku,name_th),branches(code,name,name_th),creator:employees!pos_product_sale_blocks_created_by_fkey(first_name,last_name,nickname)")
        .order("active", { ascending: false }).order("created_at", { ascending: false }).limit(500);
      if (pid && UUID.test(pid)) q = q.eq("product_id", pid);
      if (bid && UUID.test(bid)) q = q.or(`branch_id.eq.${bid},branch_id.is.null`);
      if (c.branches !== null) q = q.or(`branch_id.in.(${c.branches.join(",") || "00000000-0000-0000-0000-000000000000"}),branch_id.is.null`);
      const r = await q; if (r.error) throw Error(r.error.message);
      return reply({ rows: r.data, can: c.can });
    }
    await sb.rpc("pos_expire_stock_holds", { p_branch: null });
    let q = sb.from("pos_stock_holds").select("id,branch_id,product_id,qty,reason,expires_at,status,created_at,released_at,release_note,products(sku,name_th),branches(code,name,name_th),creator:employees!pos_stock_holds_created_by_fkey(first_name,last_name,nickname)")
      .order("status").order("created_at", { ascending: false }).limit(500);
    if (pid && UUID.test(pid)) q = q.eq("product_id", pid);
    if (bid && UUID.test(bid)) q = q.eq("branch_id", bid);
    if (c.branches !== null) q = q.in("branch_id", c.branches.length ? c.branches : ["00000000-0000-0000-0000-000000000000"]);
    const r = await q; if (r.error) throw Error(r.error.message);
    return reply({ rows: r.data, can: c.can });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await ctx(req), b = object(await req.json()), sb = supabaseAdmin();
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : null;
    const reason = typeof b.reason === "string" ? b.reason.trim() : "";
    switch (b.action) {
      case "block_create": {
        if (!c.can.block) throw new PosError("ไม่มีสิทธิ์ระงับขายสินค้า", 403);
        const pids = Array.isArray(b.product_ids) ? [...new Set(b.product_ids.map(String))] : [];
        const bids = Array.isArray(b.branch_ids) ? [...new Set(b.branch_ids.map(String))] : [];
        if (!pids.length || pids.length > 2000 || pids.some((x) => !UUID.test(x)) || bids.some((x) => !UUID.test(x))) throw new PosError("เลือกสินค้า 1–2,000 รายการ และสาขาให้ถูกต้อง");
        if (reason.length < 3 || reason.length > 500) throw new PosError("กรุณาระบุเหตุผล (อย่างน้อย 3 ตัวอักษร)");
        if (c.branches !== null && (!bids.length || bids.some((x) => !c.branches!.includes(x)))) throw new PosError("ระงับได้เฉพาะสาขาที่คุณดูแล — ระงับทุกสาขาต้องเป็นผู้ดูแลระดับบริษัท", 403);
        const ends = isoOrNull(b.ends_at);
        if (ends && ends <= new Date().toISOString()) throw new PosError("วันสิ้นสุดต้องเป็นเวลาในอนาคต");
        const rows = pids.flatMap((product_id) => (bids.length ? bids : [null]).map((branch_id) => ({ product_id, branch_id, reason, ends_at: ends, created_by: c.actor })));
        for (let i = 0; i < rows.length; i += 1000) { const r = await sb.from("pos_product_sale_blocks").insert(rows.slice(i, i + 1000)); if (r.error) throw new PosError("บันทึกการระงับขายไม่สำเร็จ: " + r.error.message, 409); }
        await sb.from("audit_logs").insert({ action: "sale_block_create", actor_id: c.actor, ref_table: "pos_product_sale_blocks", after_data: { products: pids.length, branches: bids.length || "all", reason, ends_at: ends } });
        return reply({ ok: true, created: rows.length });
      }
      case "block_release": {
        if (!c.can.block) throw new PosError("ไม่มีสิทธิ์ยกเลิกการระงับขาย", 403);
        if (!UUID.test(String(b.id))) throw new PosError("รายการไม่ถูกต้อง");
        const cur = await sb.from("pos_product_sale_blocks").select("branch_id,active").eq("id", b.id).maybeSingle();
        if (!cur.data?.active) throw new PosError("รายการนี้ไม่ได้ระงับอยู่แล้ว", 409);
        if (c.branches !== null && (!cur.data.branch_id || !c.branches.includes(cur.data.branch_id))) throw new PosError("ยกเลิกได้เฉพาะการระงับของสาขาที่คุณดูแล", 403);
        const r = await sb.from("pos_product_sale_blocks").update({ active: false, released_by: c.actor, released_at: new Date().toISOString(), release_note: note }).eq("id", b.id).eq("active", true);
        if (r.error) throw Error(r.error.message);
        await sb.from("audit_logs").insert({ action: "sale_block_release", actor_id: c.actor, ref_table: "pos_product_sale_blocks", ref_id: b.id, after_data: { note } });
        return reply({ ok: true });
      }
      case "hold_create": {
        if (!c.can.hold) throw new PosError("ไม่มีสิทธิ์กันสต๊อก", 403);
        if (!UUID.test(String(b.branch_id)) || !UUID.test(String(b.product_id))) throw new PosError("สาขาหรือสินค้าไม่ถูกต้อง");
        if (c.branches !== null && !c.branches.includes(String(b.branch_id))) throw new PosError("กันสต๊อกได้เฉพาะสาขาที่คุณดูแล", 403);
        if (reason.length < 3 || reason.length > 500) throw new PosError("กรุณาระบุเหตุผล (อย่างน้อย 3 ตัวอักษร)");
        const r = await sb.rpc("pos_stock_hold_create", { p_actor: c.actor, p_branch: b.branch_id, p_product: b.product_id, p_qty: Number(b.qty), p_reason: reason, p_expires: isoOrNull(b.expires_at) });
        if (r.error) throw new PosError(human(r.error.message), 409);
        return reply({ ok: true, hold: r.data });
      }
      case "hold_release": {
        if (!c.can.hold) throw new PosError("ไม่มีสิทธิ์ปล่อยสต๊อกที่กันไว้", 403);
        if (!UUID.test(String(b.id))) throw new PosError("รายการไม่ถูกต้อง");
        const cur = await sb.from("pos_stock_holds").select("branch_id").eq("id", b.id).maybeSingle();
        if (!cur.data) throw new PosError("ไม่พบรายการ", 404);
        if (c.branches !== null && !c.branches.includes(cur.data.branch_id)) throw new PosError("ปล่อยได้เฉพาะสาขาที่คุณดูแล", 403);
        const r = await sb.rpc("pos_stock_hold_release", { p_actor: c.actor, p_id: b.id, p_note: note });
        if (r.error) throw new PosError(human(r.error.message), 409);
        return reply({ ok: true });
      }
      default: throw new PosError("คำสั่งไม่ถูกต้อง");
    }
  } catch (e) { return fail(e); }
}
