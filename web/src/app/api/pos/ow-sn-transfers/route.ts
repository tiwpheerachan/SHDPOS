// /api/pos/ow-sn-transfers — คำขอโอนเข้าสาขาจากการสแกน SN (POS → OneWarehouse) · สิทธิ์ transfer.request_sn ที่สาขานั้น
//   GET  ?branch=[&refresh=1]                         → รายการคำขอของสาขา (refresh = อัปเดตสถานะจาก OW ก่อน)
//   POST { action:"request", branch, sku, sn, product_id?, from_warehouse_id, from_warehouse_name?, priority, note? }
//   POST { action:"cancel", branch, id, reason? }  ·  { action:"retry", branch, id }
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID } from "@/lib/server/sale-validation";
import { cancelSnTransfer, listSnTransfers, refreshSnTransfers, requestSnTransfer, retrySnTransfer, SnTransferError } from "@/lib/server/ow-sn-transfer";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, { status: e instanceof PosError || e instanceof SnTransferError ? e.status : 500 });

export async function GET(req: NextRequest) {
  try {
    const branch = req.nextUrl.searchParams.get("branch") ?? "";
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง", 400);
    await posContext(req, "transfer.request_sn", branch);
    if (req.nextUrl.searchParams.get("refresh") === "1") await refreshSnTransfers(branch).catch(() => {});
    const rows = await listSnTransfers(branch);
    const ids = [...new Set(rows.map((r) => r.created_by).filter(Boolean))] as string[];
    const names = ids.length ? new Map(((await supabaseAdmin().from("employees").select("id,nickname,first_name").in("id", ids)).data ?? []).map((e) => [e.id as string, (e.nickname || e.first_name) as string])) : new Map();
    return NextResponse.json({ rows: rows.map((r) => ({ ...r, created_by_name: r.created_by ? names.get(r.created_by) ?? null : null })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const branch = String(b.branch ?? "");
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง", 400);
    const { actorId } = await posContext(req, "transfer.request_sn", branch);
    const action = String(b.action ?? "");
    if (action === "request") {
      const sku = String(b.sku ?? "").trim().slice(0, 120), sn = String(b.sn ?? "").trim().slice(0, 120), from = String(b.from_warehouse_id ?? "").trim().slice(0, 80);
      if (!sku || !sn || !from) throw new PosError("ข้อมูลไม่ครบ (SKU / SN / คลังต้นทาง)", 400);
      const row = await requestSnTransfer({ branchId: branch, actorId, sku, serialNo: sn, productId: UUID.test(String(b.product_id ?? "")) ? String(b.product_id) : null,
        fromWarehouseId: from, fromWarehouseName: typeof b.from_warehouse_name === "string" ? b.from_warehouse_name.slice(0, 120) : null,
        priority: b.priority === "normal" ? "normal" : "urgent", note: typeof b.note === "string" ? b.note : null });
      return NextResponse.json({ row });
    }
    const id = String(b.id ?? ""); if (!UUID.test(id)) throw new PosError("คำขอไม่ถูกต้อง", 400);
    if (action === "cancel") return NextResponse.json({ row: await cancelSnTransfer(id, branch, typeof b.reason === "string" ? b.reason : "") });
    if (action === "retry") return NextResponse.json({ row: await retrySnTransfer(id, branch) });
    throw new PosError("action ไม่ถูกต้อง", 400);
  } catch (e) { return fail(e); }
}
