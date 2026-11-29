// =====================================================================
// /api/share/page?token= — ลิงก์สาธารณะของ "มุมมองหน้า" (มาตรฐาน PageViews) · ไม่ต้องล็อกอิน · เห็นเฉพาะหน้านั้นตามมุมมอง
//   ภาพนิ่ง = ข้อมูล ณ ตอนแชร์ (บิลแบบย่อ ไม่มีลูกค้า/ต้นทุน) · สด = โหลดใหม่ทุกครั้งตามช่วงวันที่ของมุมมอง (ภายในสาขาที่ผู้แชร์เห็น)
//   รองรับ report: dashboard (หน้าอื่นเพิ่มตัวโหลดที่นี่)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadSalesData } from "@/lib/server/sales-data";
import { openShareLink, viewScope } from "@/lib/server/share-scope";
import { getFreshness } from "@/lib/server/data-freshness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(req: NextRequest) {
  const sb = supabaseAdmin();
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "page_view");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  const v = (await sb.from("pos_report_views").select("id,name,report,state").eq("id", link.target_id).maybeSingle()).data;
  if (!v) return reply({ error: "มุมมองนี้ถูกลบแล้ว" }, 404);
  if (link.mode === "snapshot" && link.snapshot) return reply({ report: v.report, name: v.name, mode: "snapshot", snapshot_at: link.snapshot_at, snapshot: link.snapshot });
  if (v.report !== "dashboard") return reply({ error: "หน้านี้ยังไม่รองรับลิงก์ข้อมูลสด" }, 400);

  const st = (v.state ?? {}) as { filter?: { range?: string; from?: string; to?: string; branchIds?: string[] } };
  try {
    // สาขา: ตามที่ผู้แชร์เห็น ∩ สาขาที่มุมมองกรองไว้ (แบรนด์กรองฝั่งหน้าเว็บ เพราะร้านรวมแบรนด์ขายหลายแบรนด์)
    const sc = await viewScope(sb, link.branches, { page: { filter: { range: st.filter?.range, from: st.filter?.from, to: st.filter?.to, branchIds: st.filter?.branchIds } } } as never, "30d");
    const span = +sc.to - +sc.from;
    const now = new Date(Date.now() + 7 * 3600_000);
    const paceFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1) - 7 * 3600_000);
    const yf = new Date(sc.from), yt = new Date(sc.to); yf.setFullYear(yf.getFullYear() - 1); yt.setFullYear(yt.getFullYear() - 1);
    const opt = { allowed: sc.allowed, showCost: false, own: null, legacy: true, publicView: true };
    const [cur, pace, yoy, fresh] = await Promise.all([
      loadSalesData(sb, { ...opt, from: new Date(+sc.from - span), to: sc.to }),
      loadSalesData(sb, { ...opt, from: paceFrom, to: new Date() }),
      loadSalesData(sb, { ...opt, from: yf, to: yt }),
      getFreshness(sb),
    ]);
    return reply({ report: v.report, name: v.name, mode: "live", state: v.state, data: [cur, pace, yoy], fresh });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}
