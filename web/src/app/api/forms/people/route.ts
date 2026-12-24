// /api/forms/people?form= — คนที่เกี่ยวข้องกับแบบฟอร์ม (0186): ใครสั่งงาน ใครถูกสั่ง ส่งแล้วหรือยัง ผลส่งไปให้ใคร ใครดูได้
//   สิทธิ์: สร้าง/มอบงาน/ตรวจ/ดูผล อย่างใดอย่างหนึ่ง · เห็นเฉพาะงานของสาขาในขอบเขต
import { NextRequest, NextResponse } from "next/server";
import { PosError } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { cleanAccess } from "@/lib/form-access";
import { loadFormRuns, must, namesOf, scopeIds, seesBranch, seesTpl, storeCtx, styleReady } from "@/lib/server/forms";
import type { FormPeople, Visibility } from "@/lib/forms";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), id = req.nextUrl.searchParams.get("form") ?? "";
    if (!c.can.manage && !c.can.plan && !c.can.review && !c.can.results) throw new PosError("ไม่มีสิทธิ์ดูคนที่ใช้แบบฟอร์มนี้", 403);
    const f = UUID.test(id) ? ((await sb.from("pos_forms").select("*").eq("id", id).maybeSingle()).data as unknown as { id: string; brand_id: string | null; visibility?: Visibility; created_by: string | null; access?: unknown; copied_from?: string | null } | null) : null;
    if (!f || !seesTpl(c, f)) throw new PosError("ไม่พบแบบฟอร์ม", 404);
    const t = dayNum(bkkToday()), from = dayStr(t - 30), to = dayStr(t + 30), ready = await styleReady(sb), a = cleanAccess(f.access);
    const [P, all, M, src, kids] = await Promise.all([sb.from("pos_form_plans").select("id,name,branch_ids,freq,every,weekdays,monthdays,active,created_by").eq("form_id", id).order("created_at", { ascending: false }).limit(100), loadFormRuns(sb, c, { branches: scopeIds(c), from, to }),
      sb.from("pos_form_runs").select("id,created_by").eq("form_id", id).gte("run_date", from).lte("run_date", to).limit(5000),
      ready && f.copied_from ? sb.from("pos_forms").select("id,name,brand_id,visibility,created_by").eq("id", f.copied_from).maybeSingle() : null, ready ? sb.from("pos_forms").select("id,name,brand_id,visibility,created_by").eq("copied_from", id).limit(200) : null]);
    const plans = (must(P, "อ่านตาราง") as unknown as { id: string; name: string; branch_ids: string[]; freq: "daily"; every: number; weekdays: number[]; monthdays: number[]; active: boolean; created_by: string | null }[]).filter((p) => p.branch_ids.some((b) => seesBranch(c, b)));
    const made = new Map((must(M, "อ่านงาน") as { id: string; created_by: string | null }[]).map((x) => [x.id, x.created_by])), runs = all.filter((r) => r.form_id === id && r.phase !== "cancelled"), pm = new Map(plans.map((p) => [p.id, p.created_by]));
    const names = await namesOf(sb, [f.created_by, ...plans.map((p) => p.created_by), ...made.values(), ...a.send.people, ...a.fill.people, ...a.view.people]), nm = (x: string | null | undefined) => (x ? names.get(x) ?? null : null);
    const tpl = src?.data as unknown as { name: string; brand_id: string | null; visibility?: string; created_by: string | null } | null;
    const out: FormPeople = { owner: nm(f.created_by), from: tpl && seesTpl(c, tpl) ? tpl.name : null, copies: ((kids?.data ?? []) as unknown as { name: string; brand_id: string | null; visibility?: string; created_by: string | null }[]).filter((x) => seesTpl(c, x)).map((x) => x.name),
      plans: plans.map((p) => ({ id: p.id, name: p.name, branches: p.branch_ids.filter((b) => seesBranch(c, b)).length, active: p.active, by: nm(p.created_by), freq: p.freq, every: p.every, weekdays: p.weekdays, monthdays: p.monthdays })),
      jobs: runs.sort((x, y) => y.run_date.localeCompare(x.run_date) || x.branch_name.localeCompare(y.branch_name)).slice(0, 1000).map((r) => { const by = [...new Set((r.people ?? []).map((p) => p.by_name).filter((x): x is string => !!x))]; return { id: r.id, day: r.run_date, branch: r.branch_name, to: (r.people ?? []).map((p) => p.name), by: by.length ? by : [nm(made.get(r.id)) ?? nm(pm.get(r.plan_id ?? ""))].filter((x): x is string => !!x), phase: r.phase, done_by: r.mine.view ? r.by : null, at: r.mine.view ? r.at : null }; }),
      send: { people: a.send.people.map((x) => nm(x) ?? "—"), assigner: a.send.assigner }, fill: { roles: a.fill.roles, people: a.fill.people.map((x) => nm(x) ?? "—") }, view: { roles: a.view.roles, people: a.view.people.map((x) => nm(x) ?? "—") }, visibility: f.visibility ?? "team" };
    return reply(out);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }, e instanceof PosError ? e.status : 400); }
}
export const GET = withCompression(getHandler);
