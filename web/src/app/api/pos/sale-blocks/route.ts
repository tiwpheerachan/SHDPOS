// หน้าร้าน: สินค้าที่ถูกระงับขายในสาขานี้ตอนนี้ (แสดงป้าย/กันใส่ตะกร้า — เซิร์ฟเวอร์บล็อกจริงตอนจองสต๊อกอยู่แล้ว)
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const branch = req.nextUrl.searchParams.get("branch_id") ?? "";
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง");
    await posContext(req, "pos.sell", branch);
    const now = new Date().toISOString();
    const r = await supabaseAdmin().from("pos_product_sale_blocks").select("product_id,reason,ends_at")
      .eq("active", true).lte("starts_at", now).or(`ends_at.is.null,ends_at.gt.${now}`).or(`branch_id.is.null,branch_id.eq.${branch}`).limit(5000);
    if (r.error) throw new PosError("อ่านรายการระงับขายไม่สำเร็จ", 503);
    return NextResponse.json({ blocks: r.data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "ผิดพลาด" }, { status: e instanceof PosError ? e.status : 503 }); }
}
