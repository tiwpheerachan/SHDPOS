// =====================================================================
// /api/share/price-sheet?token= — ลิงก์สาธารณะของตารางตั้งราคา (ไม่ต้องล็อกอิน · ดูอย่างเดียว)
//   สด = คำนวณจากร่างล่าสุด + ราคาปัจจุบันทุกครั้งที่เปิด · ภาพนิ่ง = ข้อมูล ณ ตอนแชร์
//   ไม่มีต้นทุน · เห็นไม่เกินแบรนด์ที่ผู้แชร์เห็น "ตอนนี้" · ปิด/หมดอายุ/ผู้แชร์ถูกปิดบัญชี = เปิดไม่ได้
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openShareLink } from "@/lib/server/share-scope";
import { aclBrands } from "@/lib/sso/access";
import { buildSharedSheet, type SheetDraft } from "@/lib/server/price-sheet-share";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(req: NextRequest) {
  const sb = supabaseAdmin();
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "price_sheet");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  if (link.mode === "snapshot" && link.snapshot) return reply({ mode: "snapshot", snapshot_at: link.snapshot_at, sheet: link.snapshot });
  const dr = (await sb.from("price_sheet_drafts").select("id,name,edits,product_ids,updated_at,version,owner_id,status").eq("id", link.target_id).maybeSingle()).data as (SheetDraft & { status: string }) | null;
  if (!dr || dr.status === "archived") return reply({ error: "ร่างนี้ถูกลบแล้ว" }, 404);
  try {
    const sheet = await buildSharedSheet(sb, dr, aclBrands(link.access?.sales ?? null), false, link.access?.fields?.pricing ?? []);
    return reply({ mode: "live", sheet });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503); }
}
