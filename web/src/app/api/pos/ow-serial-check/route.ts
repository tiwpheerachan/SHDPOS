// GET /api/pos/ow-serial-check?branch=&sku=&sn=[&exclude_sale=] — ถาม OneWarehouse ว่า SN นี้ขายที่สาขานี้ได้ไหม (อ่านอย่างเดียว)
//   คืน { mode:"checked", result, canRequest } หรือ { mode:"skipped", reason } (สาขาไม่ผูก/OW ยังไม่เปิด API/ล่ม → ใช้การตรวจของ POS เดิม)
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError } from "@/lib/server/pos-context";
import { UUID } from "@/lib/server/sale-validation";
import { checkSerialAtBranch } from "@/lib/server/ow-sn-transfer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const branch = sp.get("branch") ?? "", sku = (sp.get("sku") ?? "").trim().slice(0, 120), sn = (sp.get("sn") ?? "").trim().slice(0, 120);
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง", 400);
    if (!sku || !sn) throw new PosError("ระบุ SKU และ SN", 400);
    await posContext(req, "pos.sell", branch);
    const v = await checkSerialAtBranch(branch, sku, sn, sp.get("exclude_sale"));
    return NextResponse.json(v, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "เช็ก SN ไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 500 });
  }
}
