// /api/pos/quotations — ใบเสนอราคาส่วนกลาง (0177) ทุกเครื่องในสาขาเห็นตรงกัน · สิทธิ์ pos.quotation + สาขา
//   GET  ?branch_id=                                → 500 ใบล่าสุดของสาขา
//   POST { action:"save", branch_id, quotation }    → บันทึก (ส่งซ้ำ id เดิม = ไม่ซ้ำ · รับรหัสจากเครื่องรุ่นเก่า)
//   POST { action:"status", branch_id, id, status } → เปลี่ยนสถานะ (ปิดเป็นบิล/ยกเลิกแล้วเปลี่ยนต่อไม่ได้)
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { legacyUuid } from "@/lib/server/legacy-ids";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const STATUS = ["draft", "sent", "accepted", "converted", "expired", "cancelled"];
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const money = (v: unknown, label: string) => { const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 1e9) throw new PosError(`${label}ไม่ถูกต้อง`); return Math.round(n * 100) / 100; };

export async function GET(req: NextRequest) {
  try {
    const branch = req.nextUrl.searchParams.get("branch_id") ?? "";
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง");
    await posContext(req, "pos.quotation", branch);
    const r = await supabaseAdmin().from("quotations")
      .select("id,quotation_no,branch_id,customer_name,customer_phone,status,grand_total,valid_until,created_at,quotation_items(product_id,sku,name,qty,unit_price,line_total,sort_order)")
      .eq("branch_id", branch).order("created_at", { ascending: false }).limit(500);
    if (r.error) throw new PosError("อ่านใบเสนอราคาไม่สำเร็จ", 503);
    return reply({ quotations: (r.data ?? []).map(({ quotation_items, ...q }) => ({ ...q, grand_total: Number(q.grand_total),
      items: [...(quotation_items ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ product_id: i.product_id, sku: i.sku ?? "", name: i.name, qty: Number(i.qty), unit_price: Number(i.unit_price), line_total: Number(i.line_total) })) })) });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b || !UUID.test(String(b.branch_id))) throw new PosError("ข้อมูลไม่ถูกต้อง");
    const branch = String(b.branch_id), ctx = await posContext(req, "pos.quotation", branch), sb = supabaseAdmin();
    if (b.action === "status") {
      const id = String(legacyUuid("quotation", b.id)), status = String(b.status);
      if (!UUID.test(id) || !STATUS.includes(status)) throw new PosError("ข้อมูลไม่ถูกต้อง");
      const r = await sb.from("quotations").update({ status, updated_at: new Date().toISOString() }).eq("id", id).eq("branch_id", branch).not("status", "in", "(converted,cancelled)").select("id");
      if (r.error) throw new PosError("เปลี่ยนสถานะไม่สำเร็จ", 503);
      if (!r.data?.length) throw new PosError("ใบนี้ปิดไปแล้วหรือไม่อยู่ในสาขานี้ กรุณาโหลดใหม่", 409);
      return reply({ ok: true });
    }
    if (b.action !== "save") throw new PosError("คำสั่งไม่ถูกต้อง");
    const q = b.quotation as Record<string, unknown> | null;
    if (!q || !Array.isArray(q.items) || !q.items.length || q.items.length > 200) throw new PosError("รายการสินค้าไม่ถูกต้อง");
    const id = String(legacyUuid("quotation", q.id));
    if (!UUID.test(id) || !/^QT-[A-Za-z0-9_-]{4,40}$/.test(String(q.quotation_no)) || !STATUS.includes(String(q.status))) throw new PosError("ข้อมูลใบเสนอราคาไม่ถูกต้อง");
    const items = (q.items as Record<string, unknown>[]).map((i) => {
      const qty = Number(i.qty), unit = money(i.unit_price, "ราคา");
      if (!Number.isFinite(qty) || qty <= 0 || qty > 10000) throw new PosError("จำนวนไม่ถูกต้อง");
      return { product_id: UUID.test(String(i.product_id ?? "")) ? i.product_id : null, sku: text(i.sku, 100), name: text(i.name, 300) || "-", qty, unit_price: unit, line_total: Math.round(qty * unit * 100) / 100 };
    });
    const total = Math.round(items.reduce((s, i) => s + i.line_total, 0) * 100) / 100;
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(String(q.valid_until ?? "")) ? q.valid_until : null;
    const created = typeof q.created_at === "string" && !Number.isNaN(Date.parse(q.created_at)) ? new Date(q.created_at).toISOString() : null;
    const r = await sb.rpc("pos_quotation_save", { p_actor: ctx.actorId, p_branch: branch, p_q: { id, quotation_no: q.quotation_no, status: q.status, customer_name: text(q.customer_name, 200), customer_phone: text(q.customer_phone, 40), grand_total: total, valid_until: valid, created_at: created, items } });
    if (r.error) throw new PosError(r.error.message.includes("quotation_conflict") ? "เลขใบเสนอราคานี้อยู่สาขาอื่น" : "บันทึกใบเสนอราคาไม่สำเร็จ", 409);
    return reply({ id: r.data });
  } catch (e) { return fail(e); }
}
