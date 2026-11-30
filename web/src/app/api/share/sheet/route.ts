// =====================================================================
// /api/share/sheet?token= — ลิงก์สาธารณะของมุมมองตารางยอดขาย (ไม่ต้องล็อกอิน · เห็นเฉพาะมุมมองนี้)
//   share_links: ปิดใช้/หมดอายุ/นับการเปิด · ภาพนิ่ง = ข้อมูล ณ ตอนแชร์ · สด = ตามช่วงวันที่ของมุมมอง
//   ส่งเฉพาะสาขาที่มุมมองแสดง · ไม่มีต้นทุน/ข้อมูลลูกค้า
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadSalesData } from "@/lib/server/sales-data";
import { openShareLink, viewScope } from "@/lib/server/share-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(req: NextRequest) {
  const sb = supabaseAdmin();
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "sheet_view");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  const vr = await sb.from("pos_report_views").select("id,name,state").eq("id", link.target_id).maybeSingle();
  if (!vr.data) return reply({ error: "มุมมองนี้ถูกลบแล้ว" }, 404);
  if (link.mode === "snapshot" && link.snapshot) {
    const snap = link.snapshot as { state?: unknown };
    return reply({ view: { name: vr.data.name, state: snap.state ?? vr.data.state }, mode: "snapshot", snapshot_at: link.snapshot_at, snapshot: link.snapshot });
  }
  try {
    const sc = await viewScope(sb, link.branches, vr.data.state as never);
    const data = await loadSalesData(sb, { from: sc.from, to: sc.to, allowed: sc.allowed, showCost: false, own: null, legacy: sc.src !== "pos", publicView: true, acl: (o.link as { access?: { sales?: import("@/lib/sso/access").Acl } }).access?.sales ?? undefined, hidden: (o.link as { access?: { fields?: Record<string, string[]> } }).access?.fields?.sales ?? [] });
    return reply({ view: { name: vr.data.name, state: vr.data.state }, mode: "live", range: { from: sc.from, to: sc.to }, data });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}
