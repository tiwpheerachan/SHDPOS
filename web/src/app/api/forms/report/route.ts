// /api/forms/report — ใบรายงานขายประจำวัน (0183) · ยอดขายดึงจากบิลจริง ส่วนอื่นมาจากแบบฟอร์มที่สาขาส่ง
//   GET ?from=&to=[&branch_id=]   สิทธิ์ form.view / form.review / traffic.view (หรือ form.fill เมื่อระบุสาขาของตัวเอง)
//   GET ?run=<id>                 ใบของงานเดียว (หน้าร้านเปิดหลังส่ง)
import { NextRequest, NextResponse } from "next/server";
import { PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { bkkToday, dayNum } from "@/lib/count-schedule";
import { formsReady, loadFormRuns, needBranch, scopeIds, storeCtx } from "@/lib/server/forms";
import { dailyReports, reportReady } from "@/lib/server/daily-sales";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams, today = bkkToday(), wide = c.can.results || c.can.view;
    if (!wide && !c.can.fill) throw new PosError("ไม่มีสิทธิ์ดูรายงานขายประจำวัน", 403);
    if (!(await formsReady(sb)) || !(await reportReady(sb))) return reply({ ready: false });
    const run = sp.get("run");
    if (run) {
      if (!UUID.test(run)) throw new PosError("รหัสงานไม่ถูกต้อง");
      const [r] = await loadFormRuns(sb, c, { branches: null, id: run }); if (!r) throw new PosError("ไม่พบงานนี้", 404);
      needBranch(c, r.branch_id); if (!r.mine.view && r.by) throw new PosError("แบบฟอร์มนี้กำหนดคนดูผลไว้ และไม่มีชื่อคุณ", 403);
      return reply({ ready: true, can_share: c.can.share, today, reports: await dailyReports(sb, c, { branches: [r.branch_id], from: r.run_date, to: r.run_date, runId: run }) });
    }
    const branch = sp.get("branch_id"); if (branch) { if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง"); needBranch(c, branch); } else if (!wide) throw new PosError("ไม่มีสิทธิ์ดูรายงานทุกสาขา", 403);
    const from = sp.get("from") ?? today, to = sp.get("to") ?? from;
    if (![from, to].every((x) => DATE.test(x) && !Number.isNaN(dayNum(x))) || to < from) throw new PosError("วันที่ไม่ถูกต้อง");
    return reply({ ready: true, can_share: c.can.share, today, from, to, reports: await dailyReports(sb, c, { branches: branch ? [branch] : scopeIds(c), from, to: to > today ? today : to }) });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "โหลดรายงานไม่สำเร็จ" }, e instanceof PosError ? e.status : 400); }
}
export const GET = withCompression(getHandler);
