// /api/pos/ow-sn-pending — บิล "รอแก้ SN" ของสาขา (หน้าร้าน) · สิทธิ์ transfer.request_sn ที่สาขานั้น
//   GET  ?branch=                                  → รายการบิลรอแก้ SN + ผลวินิจฉัยล่าสุด
//   POST { action:"check", branch, id }            → ตรวจตอนนี้ (พร้อมครบ = ส่งแก้บิลให้เลย)
//   POST { action:"request", branch, id, sn, sku, from_warehouse_id, from_warehouse_name? } → ขอโอน SN ที่อยู่คลังอื่นเข้าสาขา
//   POST { action:"fix", branch, id, line, old_sn?, new_sn, reason }  → เปลี่ยน/เติม SN (สิทธิ์ pos.sn_fix)
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID } from "@/lib/server/sale-validation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owConfig } from "@/lib/server/ow-gateway";
import { fixOneSerial, healSnPending, listSnPending } from "@/lib/server/ow-sn-pending";
import { requestSnTransfer, SnTransferError } from "@/lib/server/ow-sn-transfer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError || e instanceof SnTransferError ? e.status : 500);

export async function GET(req: NextRequest) {
  try {
    const branch = req.nextUrl.searchParams.get("branch") ?? "";
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง", 400);
    await posContext(req, "transfer.request_sn", branch);
    let source: string; try { source = owConfig().source; } catch { return reply({ rows: [] }); }
    return reply({ rows: await listSnPending(source, branch) });
  } catch (e) { return fail(e); }
}

/** บิลต้องเป็นของสาขานี้ */
async function eventOfBranch(id: string, branch: string) {
  const ev = await supabaseAdmin().from("pos_integration_events").select("id,aggregate_id,response").eq("id", id).maybeSingle();
  if (!ev.data) throw new PosError("ไม่พบบิล", 404);
  const o = await supabaseAdmin().from("orders").select("branch_id,order_no").eq("client_uuid", ev.data.aggregate_id).maybeSingle();
  if (o.data?.branch_id !== branch) throw new PosError("บิลนี้ไม่ใช่ของสาขานี้", 403);
  return { order_no: o.data.order_no as string, sale_id: ((ev.data.response as { sale?: { id?: string } } | null)?.sale?.id) ?? null };
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const branch = String(b.branch ?? ""), id = String(b.id ?? ""), action = String(b.action ?? "");
    if (!UUID.test(branch) || !UUID.test(id)) throw new PosError("ข้อมูลไม่ถูกต้อง", 400);
    if (action === "fix") {
      const { actorId } = await posContext(req, "pos.sn_fix", branch);
      await eventOfBranch(id, branch);
      const line = Number(b.line), newSn = String(b.new_sn ?? "").trim().slice(0, 64), reason = String(b.reason ?? "").trim().slice(0, 300);
      if (!Number.isInteger(line) || line < 0 || !/^[A-Za-z0-9._\-/]{1,64}$/.test(newSn)) throw new PosError("SN ไม่ถูกต้อง", 400);
      const r = await fixOneSerial(id, actorId, line, b.old_sn ? String(b.old_sn) : null, newSn, reason);
      return r.ok ? reply(r) : reply({ error: `คลังกลางไม่รับการแก้ SN: ${r.error?.message ?? r.error?.code ?? ""}` }, 422);
    }
    const { actorId } = await posContext(req, "transfer.request_sn", branch);
    const { order_no, sale_id } = await eventOfBranch(id, branch);
    if (action === "check") return reply({ diag: await healSnPending(id) });
    if (action === "request") {
      const sn = String(b.sn ?? "").trim(), sku = String(b.sku ?? "").trim(), from = String(b.from_warehouse_id ?? "").trim();
      if (!sn || !sku || !from) throw new PosError("ข้อมูลไม่ครบ", 400);
      const row = await requestSnTransfer({ branchId: branch, actorId, sku, serialNo: sn, fromWarehouseId: from, fromWarehouseName: b.from_warehouse_name ? String(b.from_warehouse_name).slice(0, 120) : null, priority: "urgent", note: `ขายแล้ว บิล ${order_no} รอแก้ SN`, excludeSaleId: sale_id });
      return reply({ row, diag: await healSnPending(id).catch(() => null) });
    }
    throw new PosError("action ไม่ถูกต้อง", 400);
  } catch (e) { return fail(e); }
}
