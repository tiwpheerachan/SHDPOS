// /api/pos/receipt-template?branch= — แม่แบบใบเสร็จที่หน้าร้านใช้ (แบรนด์ของสาขา ← แม่แบบกลาง ← env ← ค่าเริ่มต้น) + โลโก้แบรนด์
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError } from "@/lib/server/pos-context";
import { UUID } from "@/lib/server/sale-validation";
import { resolveBranchReceipt } from "@/lib/server/receipt-template";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const branch = req.nextUrl.searchParams.get("branch") ?? "";
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง", 400);
    await posContext(req, "pos.sell", branch);
    return NextResponse.json(await resolveBranchReceipt(branch), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "อ่านแม่แบบใบเสร็จไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 400 });
  }
}
