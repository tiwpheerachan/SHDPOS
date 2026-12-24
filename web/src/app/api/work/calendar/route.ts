// /api/work/calendar?from=&to=[&person=<id>] — ปฏิทินงานรายคน (0184)
//   ไม่ระบุ person = งานของฉัน: แบบฟอร์ม + รอบนับ + งานทั่วไปที่มอบให้ฉัน (ใช้ได้ทุกคนที่ล็อกอิน)
//   ระบุ person = หัวหน้าดูของลูกทีม: ต้องมี form.plan หรือ form.review · เห็นเฉพาะคนและงานในสาขาที่ตัวเองดูแล
import { NextRequest, NextResponse } from "next/server";
import { PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { dayNum } from "@/lib/count-schedule";
import { formsReady, loadFormRuns, scopeIds, storeCtx } from "@/lib/server/forms";
import { loadRuns } from "@/lib/server/count-runs";
import { cards, peopleReady, staffOf } from "@/lib/server/job-people";
import { loadTasks } from "@/lib/server/board-tasks";
import type { CalendarData } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams, from = sp.get("from") ?? "", to = sp.get("to") ?? "", ask = sp.get("person") ?? "";
    if (!c.actor) throw new PosError("บัญชีนี้ยังไม่ได้ผูกกับพนักงาน", 403);
    if (!DATE.test(from) || !DATE.test(to) || to < from || dayNum(to) - dayNum(from) > 62) throw new PosError("ช่วงวันที่ไม่ถูกต้อง");
    if (ask && !UUID.test(ask)) throw new PosError("ระบุคนไม่ถูกต้อง");
    const lead = c.can.plan || c.can.review, other = ask && ask !== c.actor ? ask : null, who = other ?? c.actor, scope = scopeIds(c), ready = (await formsReady(sb)) && (await peopleReady(sb));
    if (other && !lead) throw new PosError("ไม่มีสิทธิ์ดูปฏิทินของคนอื่น", 403);
    const team = lead && ready ? await staffOf(sb, scope) : null;
    if (other && !team?.some((p) => p.id === other)) throw new PosError("คนนี้อยู่นอกสาขาที่คุณดูแล", 403);
    // งานของตัวเองเห็นครบทุกสาขา · งานของคนอื่นเห็นเฉพาะสาขาในขอบเขต
    const limit = other ? scope : null;
    const rows: { form_run_id: string | null; count_run_id: string | null }[] = [];
    if (ready) for (let off = 0; off < 5000; off += 1000) {
      let q = sb.from("pos_job_people").select("id,form_run_id,count_run_id").eq("employee_id", who).gte("run_date", from).lte("run_date", to).order("id").range(off, off + 999); if (limit) q = q.in("branch_id", limit);
      const r = await q; if (r.error) throw Error(r.error.message); rows.push(...((r.data ?? []) as typeof rows)); if ((r.data ?? []).length < 1000) break;
    }
    const f = rows.flatMap((r) => r.form_run_id ?? []), n = rows.flatMap((r) => r.count_run_id ?? []), chunk = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / 200) }, (_, i) => a.slice(i * 200, i * 200 + 200));
    const [forms, counts, tasks, me] = await Promise.all([Promise.all(chunk(f).map((ids) => loadFormRuns(sb, c, { branches: null, ids }))), Promise.all(chunk(n).map((runIds) => loadRuns(sb, { runIds }))), loadTasks(sb, { branches: limit, from, to, person: who }), cards(sb, [who])]);
    const out: CalendarData = { ready, from, to, me: c.actor, person: me.get(who) ? { id: who, ...me.get(who)! } : null, forms: forms.flat(), counts: counts.flat().map((r) => ({ ...r, history: [], diff: c.can.review || c.can.plan ? r.diff : null, result: null })), tasks: tasks.filter((t) => t.status !== "cancelled"), team };
    return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "อ่านปฏิทินไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 503 }); }
}
export const GET = withCompression(getHandler);
