// =====================================================================
// /api/share/dashboard?token= — ลิงก์สาธารณะของแดชบอร์ด AI (ไม่ต้องล็อกอิน · เห็นเฉพาะแดชบอร์ดนี้)
//   ภาพนิ่ง = ผลรวมของแต่ละการ์ด ณ ตอนแชร์ (ไม่มีข้อมูลรายบิลเลย)
//   สด = ยอดขายตามช่วง/มุมมองของแดชบอร์ด (เฉพาะสาขาในขอบเขต · ไม่มีต้นทุน/ข้อมูลลูกค้า) → หน้าเว็บคำนวณการ์ดเอง
//        สต๊อก/ลูกค้าไม่ส่งในลิงก์สด (ใช้ภาพนิ่งถ้าต้องการ)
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
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "ai_dashboard");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  const d = (await sb.from("ai_dashboards").select("id,name,spec,sources").eq("id", link.target_id).maybeSingle()).data;
  if (!d) return reply({ error: "แดชบอร์ดนี้ถูกลบแล้ว" }, 404);
  if (link.mode === "snapshot" && link.snapshot) return reply({ name: d.name, mode: "snapshot", snapshot_at: link.snapshot_at, snapshot: link.snapshot });

  const src = (d.sources ?? {}) as { keys?: string[]; range?: string; viewId?: string | null };
  const view = src.viewId ? (await sb.from("pos_report_views").select("id,name,state").eq("id", src.viewId).maybeSingle()).data : null;
  try {
    const sc = await viewScope(sb, link.branches, (view?.state ?? null) as never, src.range ?? "30d");
    const all = (view?.state as { page?: { filter?: { range?: string } } } | undefined)?.page?.filter?.range === "all" || (!view && src.range === "all");
    const len = +sc.to - +sc.from;
    const loadFrom = all ? sc.from : new Date(+sc.from - len - 1);
    const wantSales = (src.keys ?? []).some((k) => k.startsWith("sales"));
    const data = wantSales ? await loadSalesData(sb, { from: loadFrom, to: sc.to, allowed: sc.allowed, showCost: false, own: null, legacy: sc.src !== "pos", publicView: true, acl: (o.link as { access?: { sales?: import("@/lib/sso/access").Acl } }).access?.sales ?? undefined, hidden: (o.link as { access?: { fields?: Record<string, string[]> } }).access?.fields?.sales ?? [] }) : null;
    return reply({ name: d.name, mode: "live", spec: d.spec, sources: { ...src, keys: (src.keys ?? []).filter((k) => k.startsWith("sales")) }, view, range: { from: sc.from, to: sc.to, all }, data });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}
