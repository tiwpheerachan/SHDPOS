// ยอดขาย × เป้า รายสาขา-วัน และใบรายงานขายประจำวัน (0183) — สูตรอยู่ที่ lib/daily-report.ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { aclAny, aclFor, aclOk, type Acl } from "@/lib/sso/access";
import { PosError } from "@/lib/server/pos-context";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { dayNum, dayStr } from "@/lib/count-schedule";
import { convRate, dayMath, monthOf, type DailyReport, type DayMath, type Slot } from "@/lib/daily-report";
import type { Answers, FormField, FormRun } from "@/lib/forms";
import { dayCells, outcomeText, reasonText, sumCells, type SalesCell, type TrafficRow } from "@/lib/traffic";
import { loadFormRuns, must, trafficRows, type StoreCtx } from "@/lib/server/forms";

const NONE = ["00000000-0000-0000-0000-000000000000"];
// ยังไม่ลง 0183: ฟอร์มเดิมใช้ได้ครบ เฉพาะส่วนใหม่ที่ขึ้นว่ายังไม่เปิด (ถามซ้ำทุก 30 วินาที)
let up = false, upAt = 0;
export async function reportReady(sb: SupabaseClient): Promise<boolean> {
  if (up || Date.now() - upAt < 30_000) return up;
  const r = await sb.from("pos_sales_targets").select("month").limit(1);
  if (r.error && !/PGRST205|42P01/.test((r.error as { code?: string }).code ?? "") && !/does not exist|schema cache/i.test(r.error.message)) throw Error(r.error.message);
  up = !r.error; upAt = Date.now();
  return up;
}

export type SalesDay = { math: DayMath; bills: number };
export const salesAcl = async (c: StoreCtx): Promise<Acl | "none"> => { const acl = await aclFor(c.email, c.authz, "sales.view"); return !aclAny(acl) || (c.authz.data_scope === "own" && !c.authz.isSuperadmin) ? "none" : acl; };
/** ยอดขาย × เป้า ของทุกสาขา-วันในช่วง (null = ผู้ดูไม่มีสิทธิ์ยอดขาย) */
export async function salesMath(sb: SupabaseClient, c: StoreCtx, branches: string[] | null, from: string, to: string): Promise<Map<string, SalesDay> | null> {
  const acl = await salesAcl(c); if (acl === "none") return null;
  const first = monthOf(from), rows: { branch_id: string; day: string; online: boolean; bills: number; amount: number }[] = [];
  for (let off = 0; ; off += 1000) {
    const d = must(await sb.rpc("pos_daily_sales", { p_from: first, p_to: to, p_branches: branches, p_acl: acl }).order("day").order("branch_id").order("online").range(off, off + 999), "อ่านยอดขาย") as unknown as typeof rows;
    rows.push(...d.map((x) => ({ ...x, amount: Number(x.amount) }))); if (d.length < 1000) break;
  }
  let q = sb.from("pos_sales_targets").select("branch_id,month,amount").gte("month", first).lte("month", monthOf(to)).limit(5000);
  if (branches) q = q.in("branch_id", branches.length ? branches : NONE);
  const goals = must(await q, "อ่านเป้ายอดขาย") as { branch_id: string; month: string; amount: number }[], goal = new Map(goals.map((g) => [`${g.branch_id}|${g.month}`, Number(g.amount)]));
  const by = new Map<string, { walkin: number; col: number; bills: number }>(), ids = new Set<string>([...(branches ?? []), ...goals.map((g) => g.branch_id)]);
  for (const r of rows) { const k = `${r.branch_id}|${r.day}`, x = by.get(k) ?? { walkin: 0, col: 0, bills: 0 }; if (r.online) x.col += r.amount; else x.walkin += r.amount; x.bills += r.bills; by.set(k, x); ids.add(r.branch_id); }
  const out = new Map<string, SalesDay>();
  for (const b of ids) {
    let before = 0;
    for (let i = dayNum(first); i <= dayNum(to); i++) {
      const day = dayStr(i), x = by.get(`${b}|${day}`) ?? { walkin: 0, col: 0, bills: 0 }; if (day.endsWith("-01")) before = 0;
      if (day >= from) out.set(`${b}|${day}`, { math: dayMath({ day, target: goal.get(`${b}|${monthOf(day)}`) ?? null, before, walkin: x.walkin, col: x.col }), bills: x.bills });
      before += x.walkin + x.col;
    }
  }
  return out;
}

const pc = (v: number | null) => (v === null ? null : Math.round(v * 10000) / 100);
/** ค่าของชนิดคำถาม "ระบบเติมให้" ชุดเป้า/สะสม */
export const metricsOf = (m: DayMath | null): Record<string, number | null> => ({ target: m?.target ?? null, mtd: m?.mtd ?? null, mtd_ach: pc(m?.ach ?? null), mtd_gap: m?.gap ?? null, avg: m?.avg ?? null, forecast: m?.forecast ?? null, forecast_ach: pc(m?.forecastAch ?? null), today_target: m?.todayTarget ?? null, today_ach: pc(m?.todayAch ?? null), today_gap: m?.todayGap ?? null, walkin_sales: m?.walkin ?? null, col_sales: m?.col ?? null });

/** ตั้งต้นคำตอบจากที่พนักงานแตะบันทึกลูกค้าไว้วันนั้น (พนักงานแก้ได้ก่อนส่ง) */
export async function prefillOf(sb: SupabaseClient, fields: FormField[], branch: string, day: string): Promise<Record<string, string | number>> {
  const want = fields.filter((f) => f.prefill && f.prefill !== "today" && f.prefill !== "me"); if (!want.length) return {};
  const t = await trafficRows(sb, [branch], day, day); if (!t.rows.length && !t.closed.length) return {};
  // คนที่ซื้อไม่ได้แตะบันทึก (นับจากบิล) จึงต้องรวมจำนวนบิลด้วย · ใช้แค่จำนวน ไม่ส่งยอดเงินออกไป จึงไม่ขึ้นกับสิทธิ์ดูยอดขาย
  const bills = must(await sb.rpc("pos_traffic_sales", { p_from: day, p_to: day, p_branches: [branch], p_acl: null }), "อ่านจำนวนบิล") as unknown as SalesCell[];
  const x = sumCells(dayCells(t.rows, bills.map((b) => ({ ...b, amount: 0 })), t.closed)), th = (a: string) => a;
  const lost = t.rows.filter((r) => (r.outcome === "looking" || r.outcome === "interested") && (r.reason || r.interest || r.note)).slice(0, 20).map((r) => [outcomeText(r.outcome, th), r.interest, r.reason ? reasonText(r.reason, th) : null, r.note].filter(Boolean).join(" · ")).join("\n");
  const v: Record<string, string | number> = { visits: x.chances, looking: x.looking, lost };
  return Object.fromEntries(want.filter((f) => v[f.prefill!] !== "").map((f) => [f.id, v[f.prefill!]]));
}

type Sub = { run_id: string; fields: FormField[]; answers: Answers; status: string };
const show = (f: FormField, v: unknown) => (f.type === "check" ? ({ pass: "ผ่าน", fail: "ไม่ผ่าน", na: "ไม่เกี่ยว" } as Record<string, string>)[String(v)] ?? "" : f.type === "number" ? `${Number(v).toLocaleString("en-US")}${f.unit ? ` ${f.unit}` : ""}` : f.type === "score" ? `${v}/${f.max ?? 5}` : String(v).split("\n").join(" · "));
/** ใบรายงานของทุกสาขา-วันที่มีฟอร์มรายงาน มียอดขาย หรือมีการบันทึกลูกค้า · ยอดขายคิดสดทุกครั้ง (บิลที่เข้ามาทีหลังไม่ตกหล่น) */
export async function dailyReports(sb: SupabaseClient, c: StoreCtx, o: { branches: string[] | null; from: string; to: string; runId?: string }): Promise<DailyReport[]> {
  if (dayNum(o.to) - dayNum(o.from) > 31) throw new PosError("เลือกช่วงวันที่ของรายงานได้ไม่เกิน 32 วัน");
  let bq = sb.from("branches").select("id,name,name_th,brand_id").eq("is_active", true).neq("branch_type", "warehouse").order("code").limit(2000); if (o.branches) bq = bq.in("id", o.branches.length ? o.branches : NONE);
  const [B, R, runs0, sales, t, bb, acl] = await Promise.all([bq, sb.from("brands").select("id,name"), loadFormRuns(sb, c, { branches: o.branches, from: o.from, to: o.to }), salesMath(sb, c, o.branches, o.from, o.to), trafficRows(sb, o.branches, o.from, o.to), branchBrandMap(o.branches), salesAcl(c)]);
  const branches = must(B, "อ่านสาขา") as { id: string; name: string; name_th: string | null; brand_id: string | null }[], brand = new Map((must(R, "อ่านแบรนด์") as { id: string; name: string }[]).map((x) => [x.id, x.name]));
  const runs = runs0.filter((r) => r.layout === "daily_sales" && r.phase !== "cancelled" && (!o.runId || r.id === o.runId)), ids = runs.filter((r) => r.mine.view && (r.phase === "submitted" || r.phase === "reviewed")).map((r) => r.id), subs = new Map<string, Sub>();
  for (let i = 0; i < ids.length; i += 200) for (const s of must(await sb.from("pos_form_submissions").select("run_id,fields,answers,status").neq("status", "returned").in("run_id", ids.slice(i, i + 200)), "อ่านรายงาน") as unknown as Sub[]) subs.set(s.run_id, s);
  // วันเดียวกันมีหลายใบ (หลายแบรนด์ / กรอกเองซ้ำ): แสดงทุกใบที่ส่งแล้ว · ยังไม่ส่งเลยแสดงใบเดียว
  const by = new Map<string, FormRun[]>(); for (const r of runs) { const k = `${r.branch_id}|${r.run_date}`; by.set(k, [...(by.get(k) ?? []), r]); }
  const cells = new Map(dayCells(t.rows, [], t.closed).map((x) => [`${x.branch_id}|${x.day}`, x])), out: DailyReport[] = [];
  for (const b of branches) for (let i = dayNum(o.to); i >= dayNum(o.from); i--) {
    const day = dayStr(i), k = `${b.id}|${day}`, all = by.get(k) ?? [], sent = all.filter((r) => subs.has(r.id)), s = sales?.get(k) ?? null, cell = cells.get(k);
    if (o.runId && !all.length) continue;
    if (!all.length && !s?.bills && !cell) continue;
    for (const run of sent.length ? sent : [all[0] ?? null]) {
      const sub = run ? subs.get(run.id) : undefined, slots: DailyReport["slots"] = {}, extra: DailyReport["extra"] = [];
      for (const f of sub?.fields ?? []) {
        const v = sub!.answers[f.id]?.v; if (v === undefined || v === null || v === "" || f.type === "section" || f.type === "auto") continue;
        if (f.slot) slots[f.slot as Slot] = v; else extra.push({ label: f.label, value: f.type === "person" ? sub!.answers[f.id].t ?? "—" : show(f, v) });
      }
      const typed = slots.walkins === undefined ? null : Number(slots.walkins), bought = cell?.logged ? cell.bought : 0, purchased = s ? Math.max(s.bills, bought) : cell?.logged ? bought : null;
      const walkins = typed ?? (cell?.logged ? Math.max(purchased ?? 0, cell.bought) + cell.looking + cell.interested : null), sold = bb.map[b.id] ?? [], bid = run?.brand_id ?? b.brand_id;
      out.push({ key: run ? run.id : k, branch_id: b.id, branch_name: b.name_th || b.name, location: b.name, brand: bid ? brand.get(bid) ?? "" : sold.map((x) => brand.get(x)).filter(Boolean).join(" / "), brand_id: bid, day, run_id: run?.id ?? null,
        status: sub ? (sub.status === "reviewed" ? "reviewed" : "sent") : run ? "waiting" : "none", by: sub ? run!.by : null, at: sub ? run!.at : null, sales: s?.math ?? null, partial: !!s && acl !== "none" && acl !== null && !sold.every((x) => aclOk(acl, x, b.id)),
        purchased, walkins, walkins_auto: typed === null && walkins !== null, rate: convRate(walkins, purchased), slots, extra });
    }
  }
  return out;
}

/** วันที่สาขาไม่ได้แตะบันทึกลูกค้า แต่ส่งรายงานขายประจำวันแล้ว → ใช้จำนวนลูกค้าในรายงานแทน (ไม่มีรายชั่วโมง/เหตุผล) · หลายใบต่อวันใช้ใบที่มากที่สุด ไม่บวกซ้ำ */
export async function reportTraffic(sb: SupabaseClient, c: StoreCtx, branches: string[] | null, from: string, to: string, t: { rows: TrafficRow[]; closed: { branch_id: string; day: string }[] }, sales: SalesCell[] | null): Promise<TrafficRow[]> {
  if (!(await reportReady(sb))) return [];
  const done = new Set([...t.rows, ...t.closed].map((x) => `${x.branch_id}|${x.day}`)), runs = (await loadFormRuns(sb, c, { branches, from, to })).filter((r) => r.layout === "daily_sales" && r.mine.view && (r.phase === "submitted" || r.phase === "reviewed") && !done.has(`${r.branch_id}|${r.run_date}`));
  if (!runs.length) return [];
  const bills = new Map<string, number>(); for (const s of sales ?? []) { const k = `${s.branch_id}|${s.day}`; bills.set(k, (bills.get(k) ?? 0) + s.bills); }
  const at = new Map(runs.map((r) => [r.id, r])), top = new Map<string, number>(), ids = [...at.keys()];
  for (let i = 0; i < ids.length; i += 200) for (const s of must(await sb.from("pos_form_submissions").select("run_id,fields,answers,status").neq("status", "returned").in("run_id", ids.slice(i, i + 200)), "อ่านรายงาน") as unknown as Sub[]) {
    const f = s.fields.find((x) => x.slot === "walkins"), v = f ? Number(s.answers[f.id]?.v) : NaN, r = at.get(s.run_id)!, k = `${r.branch_id}|${r.run_date}`; if (Number.isFinite(v) && v >= 0) top.set(k, Math.max(top.get(k) ?? 0, v));
  }
  return [...top].map(([k, n]) => { const [branch_id, day] = k.split("|"), groups = Math.max(0, n - (bills.get(k) ?? 0)); return { id: `form:${k}`, branch_id, day, at: `${day}T05:00:00.000Z`, hr: 12, groups, people: groups, source: null, outcome: "looking", reason: null, brand_id: null, interest: null, note: null, by: null, form: true }; });
}
