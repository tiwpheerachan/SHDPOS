// /api/pos/receipt-template?branch= — แม่แบบใบเสร็จที่หน้าร้านใช้ (แบรนด์ของสาขา ← แม่แบบกลาง ← ค่าเริ่มต้น) + โลโก้แบรนด์
//   ข้อมูลบริษัทเริ่มจาก env (NEXT_PUBLIC_COMPANY_*) เมื่อแม่แบบกลางยังไม่ได้ตั้ง
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { mergeReceipt, sanitizeReceipt } from "@/lib/receipt-template";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const branch = req.nextUrl.searchParams.get("branch") ?? "";
    if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง", 400);
    await posContext(req, "pos.sell", branch);
    const sb = supabaseAdmin();
    const br = (await sb.from("branches").select("brand_id").eq("id", branch).maybeSingle()).data;
    const brandId = br?.brand_id ?? null;
    const [tpl, brand] = await Promise.all([
      sb.from("pos_receipt_templates").select("brand_id,config").or(brandId ? `brand_id.is.null,brand_id.eq.${brandId}` : "brand_id.is.null"),
      brandId ? sb.from("brands").select("id,name,logo_url").eq("id", brandId).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    if (tpl.error) throw new Error(tpl.error.message);
    const envCompany = sanitizeReceipt({
      company_name: process.env.NEXT_PUBLIC_COMPANY_NAME || undefined, tax_id: process.env.NEXT_PUBLIC_COMPANY_TAX_ID || undefined,
      company_address: process.env.COMPANY_ADDRESS || undefined, company_phone: process.env.COMPANY_PHONE || undefined,
    });
    const base = sanitizeReceipt((tpl.data ?? []).find((t) => t.brand_id === null)?.config);
    const own = sanitizeReceipt((tpl.data ?? []).find((t) => t.brand_id === brandId && brandId)?.config);
    const template = mergeReceipt({ ...envCompany, ...base }, own);
    const logo = template.logo_url || (brand.data as { logo_url?: string | null } | null)?.logo_url || null;
    return NextResponse.json({ template, logo_url: template.show_logo ? logo : null, brand: brand.data ? { id: (brand.data as { id: string }).id, name: (brand.data as { name: string }).name } : null },
      { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "อ่านแม่แบบใบเสร็จไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 400 });
  }
}
