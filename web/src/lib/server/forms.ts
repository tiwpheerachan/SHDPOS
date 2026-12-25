// แบบฟอร์มประเมินสาขาตามตาราง (0181) — สิทธิ์ · สร้างงานล่วงหน้า · โหลดงาน/รายละเอียด · ตัวเลขที่ระบบเติมให้
//   สิทธิ์: form.fill กรอก · form.manage สร้างแม่แบบ · form.plan ตั้งตาราง · form.review ตรวจผล/ดูผล  (ทุกอย่างจำกัดตามสาขาและแบรนด์ที่เห็นได้)
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import type { AppAuthz } from "@/lib/sso/types";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
import { aclAny, aclFor, type Acl } from "@/lib/sso/access";
import { PosError } from "@/lib/server/pos-context";
import { bkkToday, dayNum, dayStr, matchesDate, slotTimes, type SchedulePlan } from "@/lib/count-schedule";
import { cleanAccess, mayFill, mayView, type FormViewer } from "@/lib/form-access";
import { prefillOf, reportReady, salesMath } from "@/lib/server/daily-sales";
import { metricsOf } from "@/lib/daily-report";
import { compute, forBranch, moneyFields, needsMetrics, refsOf } from "@/lib/form-calc";
import { REPORT_METRICS, asks, given, runPhase, type FormLayout, type FormStyle, type Answers, type FormField, type FormFile, type FormRun, type FormRunDetail } from "@/lib/forms";
import { onlyAssigned, peopleOf, staffOf } from "@/lib/server/job-people";
import { dayCells, sumCells, type SalesCell, type TrafficRow } from "@/lib/traffic";

export const FORM_BUCKET = "form-evidence";
const NONE = ["00000000-0000-0000-0000-000000000000"];
export type StoreCtx = { email: string; authz: AppAuthz; actor: string | null; name: string; branches: string[] | null; brands: string[] | null; can: { fill: boolean; manage: boolean; plan: boolean; review: boolean; log: boolean; view: boolean; /** เปิดฟอร์มเป็นลิงก์สาธารณะ */ publish: boolean; /** ดูผล/รายงานอย่างเดียว */ results: boolean; /** ตั้งเป้ายอดขาย */ target: boolean; /** แชร์ใบผลลัพธ์เป็นลิงก์ */ share: boolean; /** เลือกคนรับผลเพิ่มเอง + ชุดคนรับของสาขา */ send: boolean } };

export async function storeCtx(req: NextRequest): Promise<StoreCtx> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) throw new PosError("ไม่มีสิทธิ์ใช้งาน", 403);
  const h = (k: Parameters<typeof hasPerm>[2]) => hasPerm(profile.email, authz, k), emp = !!authz.employee_id;
  return { email: profile.email, authz, actor: authz.employee_id ?? null, name: profile.name || profile.email, branches: await visibleBranchIds(authz), brands: visibleBrandIds(authz),
    can: { fill: emp && h("form.fill"), manage: emp && h("form.manage"), plan: emp && h("form.plan"), review: emp && h("form.review"), log: emp && h("traffic.log"), view: h("traffic.view"), publish: emp && h("form.publish"), results: h("form.view") || h("form.review"), target: emp && h("sales.target"), share: emp && h("report.share"), send: emp && h("form.fill") && h("form.send") } };
}
export const seesBranch = (c: StoreCtx, id: string) => c.branches === null || c.branches.includes(id);
export const needBranch = (c: StoreCtx, id: string) => { if (!seesBranch(c, id)) throw new PosError("สาขานี้อยู่นอกขอบเขตของคุณ", 403); };
export const scopeIds = (c: StoreCtx) => (c.branches === null ? null : c.branches.length ? c.branches : NONE);
/** เห็นแม่แบบได้: แบรนด์ในขอบเขต หรือแม่แบบกลาง · แก้ได้: แม่แบบกลางแก้ได้เฉพาะคนที่ดูแลทุกแบรนด์ */
export const seesForm = (c: StoreCtx, brand: string | null) => !brand || c.brands === null || c.brands.includes(brand);
export const editsForm = (c: StoreCtx, brand: string | null) => c.can.manage && (brand ? c.brands === null || c.brands.includes(brand) : c.brands === null);

/** คนเปิดคนนี้ กรอก/ดูผลแบบฟอร์มนี้ได้ไหม — สิทธิ์ก่อน แล้วค่อยดูรายชื่อที่ตั้งไว้ในแบบฟอร์ม */
export type FormOwn = { brand_id: string | null; visibility?: string; created_by?: string | null };
/** ฟอร์ม "เฉพาะฉัน" เห็นและแก้ได้เฉพาะคนสร้าง (0185) */
const privateTo = (c: StoreCtx, f: FormOwn) => (f.visibility === "me" ? !!c.actor && f.created_by === c.actor : null);
export const seesTpl = (c: StoreCtx, f: FormOwn) => privateTo(c, f) ?? seesForm(c, f.brand_id);
export const editsTpl = (c: StoreCtx, f: FormOwn) => { const p = privateTo(c, f); return p === null ? editsForm(c, f.brand_id) : p && c.can.manage; };
export const formAccess = (c: StoreCtx, f: FormOwn & { access?: unknown }) => { const own = privateTo(c, f); if (own !== null) return { fill: own, view: own }; const a = cleanAccess(f.access), w: FormViewer = { id: c.actor, role: c.authz.role, manages: c.authz.isSuperadmin || editsForm(c, f.brand_id) }; return { fill: c.can.fill && mayFill(a, w), view: mayView(a, w) }; };

/** ฐานลง 0185 แล้ว (ฟอร์มเฉพาะฉัน/สาธารณะ · เทมเพลตงาน) */
let share = false, shareAt = 0;
export async function shareReady(sb: SupabaseClient): Promise<boolean> {
  if (share || Date.now() - shareAt < 30_000) return share;
  share = !(await sb.from("pos_job_templates").select("id").limit(1)).error; shareAt = Date.now();
  return share;
}
/** เติมชื่อให้คำตอบชนิดพนักงาน และปฏิเสธรหัสที่ไม่มีจริง */
export async function namePeople(sb: SupabaseClient, fields: FormField[], a: Answers) {
  const want = fields.filter((f) => f.type === "person" && a[f.id]?.v); if (!want.length) return;
  const names = await namesOf(sb, want.map((f) => String(a[f.id].v)));
  for (const f of want) { const t = names.get(String(a[f.id].v)); if (!t) throw new PosError(`ข้อ “${f.label}”: ไม่พบพนักงานคนนี้ เลือกใหม่`); a[f.id].t = t; }
}

// ฐานข้อมูลยังไม่ลง 0181 → หน้าเดิมทั้งหมดใช้ได้ปกติ ส่วนใหม่ขึ้นข้อความว่ายังไม่เปิด (ถามซ้ำทุก 30 วินาที)
let up = false, upAt = 0;
export async function formsReady(sb: SupabaseClient): Promise<boolean> {
  if (up || Date.now() - upAt < 30_000) return up;
  const r = await sb.from("pos_traffic_days").select("day").limit(1);
  if (r.error && !/PGRST205|42P01/.test((r.error as { code?: string }).code ?? "") && !/does not exist|schema cache/i.test(r.error.message)) throw Error(r.error.message);
  up = !r.error; upAt = Date.now();
  return up;
}
export function must<T>(r: { data: T | null; error: { message: string } | null }, what: string): NonNullable<T> {
  if (r.error) { console.error(`[forms] ${what}: ${r.error.message}`); throw new PosError(`${what}ไม่สำเร็จ`, 503); }
  return (r.data ?? []) as NonNullable<T>;
}

type PlanRow = SchedulePlan & { id: string; form_id: string; name: string; branch_ids: string[]; note: string | null; active: boolean; version: number; updated_at: string };
const AHEAD = 21, BACK = 14;
let made = 0;
/** สร้างงานล่วงหน้าตามตาราง (เรียกซ้ำได้ ไม่เบิ้ล) · ข้ามรอบที่ครบกำหนดไปแล้วก่อนตั้ง/แก้ตาราง */
export async function ensureFormRuns(sb: SupabaseClient, force = false) {
  if (!force && Date.now() - made < 5 * 60_000) return;
  const plans = must(await sb.from("pos_form_plans").select("*").eq("active", true).limit(1000), "อ่านตารางงาน") as unknown as PlanRow[];
  const t = dayNum(bkkToday()), rows: Record<string, unknown>[] = [];
  for (const p of plans) for (let d = t - BACK; d <= t + AHEAD; d++) {
    const day = dayStr(d); if (!matchesDate(p, day)) continue;
    const s = slotTimes(p, day); if (Date.parse(s.due_at) <= Date.parse(p.updated_at)) continue;
    for (const b of p.branch_ids) rows.push({ plan_id: p.id, form_id: p.form_id, branch_id: b, run_date: day, ...s });
  }
  for (let i = 0; i < rows.length; i += 500) must(await sb.from("pos_form_runs").upsert(rows.slice(i, i + 500), { onConflict: "plan_id,branch_id,run_date", ignoreDuplicates: true }), "สร้างงานตามตาราง");
  made = Date.now();
}
/** ตารางเปลี่ยน/ปิด: เอางานที่ยังไม่มีใครทำออก แล้วสร้างใหม่ (งานที่มีคำตอบ รูป หรือหัวหน้าเคยเลื่อน/ยกเลิก เก็บไว้) */
export async function rebuildRuns(sb: SupabaseClient, plan: PlanRow) {
  const runs = must(await sb.from("pos_form_runs").select("id,branch_id,run_date,starts_at,history").eq("plan_id", plan.id).gte("run_date", bkkToday()).limit(20000), "อ่านงานเดิม") as { id: string; branch_id: string; run_date: string; starts_at: string; history: unknown[] }[];
  // งานที่มอบคนไว้แล้วและยังตรงตาราง: เก็บชื่อคนไว้ แค่เลื่อนเวลาตามตารางใหม่ (ถ้ายังไม่ถึงเวลา)
  const keep = plan.active ? runs.filter((r) => onlyAssigned(r.history) && plan.branch_ids.includes(r.branch_id) && matchesDate(plan, r.run_date)) : [], kept = new Set(keep.map((r) => r.id));
  for (const r of keep) if (Date.parse(r.starts_at) > Date.now()) must(await sb.from("pos_form_runs").update(slotTimes(plan, r.run_date)).eq("id", r.id).select("id"), "ปรับเวลางาน");
  const free = runs.filter((r) => !kept.has(r.id) && (!r.history?.length || onlyAssigned(r.history)) && (!plan.active || Date.parse(r.starts_at) > Date.now())).map((r) => r.id);
  for (let i = 0; i < free.length; i += 200) {
    const ids = free.slice(i, i + 200), [s, f] = await Promise.all([sb.from("pos_form_submissions").select("run_id").in("run_id", ids), sb.from("pos_form_files").select("run_id").in("run_id", ids)]);
    const used = new Set([...must(s, "ตรวจงานเดิม"), ...must(f, "ตรวจงานเดิม")].map((x) => (x as { run_id: string }).run_id)), del = ids.filter((x) => !used.has(x));
    if (del.length) must(await sb.from("pos_form_runs").delete().in("id", del), "ปรับงานตามตาราง");
  }
  if (plan.active) await ensureFormRuns(sb, true);
}

const nameOf = (e: { first_name?: string | null; last_name?: string | null; nickname?: string | null }) => e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ") || "—";
export async function namesOf(sb: SupabaseClient, ids: (string | null | undefined)[]) {
  const u = [...new Set(ids.filter(Boolean))] as string[];
  if (!u.length) return new Map<string, string>();
  return new Map((must(await sb.from("employees").select("id,first_name,last_name,nickname").in("id", u), "อ่านชื่อพนักงาน") as ({ id: string } & Parameters<typeof nameOf>[0])[]).map((e) => [e.id, nameOf(e)]));
}

type SubRow = { id: string; run_id: string; status: string; pct: number | null; passed: boolean | null; fails: number; filled_by: string; submitted_at: string; review_note: string | null };
/** งานตามสาขา · ตัดงานของแบบฟอร์มที่ทั้งกรอกและดูไม่ได้ และปิดผลของคนอื่นถ้ากรอกได้อย่างเดียว */
export async function loadFormRuns(sb: SupabaseClient, c: StoreCtx, o: { branches: string[] | null; from?: string; to?: string; id?: string; ids?: string[]; form?: string }): Promise<FormRun[]> {
  let q = sb.from("pos_form_runs").select("id,plan_id,form_id,branch_id,run_date,starts_at,due_at,cancelled_at,cancel_reason").order("starts_at", { ascending: true }).limit(10000);
  if (o.id) q = q.eq("id", o.id);
  if (o.ids) q = q.in("id", o.ids.length ? o.ids : NONE);
  if (o.form) q = q.eq("form_id", o.form);
  if (o.from) q = q.gte("run_date", o.from);
  if (o.to) q = q.lte("run_date", o.to);
  if (o.branches) q = q.in("branch_id", o.branches.length ? o.branches : NONE);
  const runs = must(await q, "อ่านงานประเมิน") as { id: string; plan_id: string | null; form_id: string; branch_id: string; run_date: string; starts_at: string; due_at: string; cancelled_at: string | null; cancel_reason: string | null }[];
  if (!runs.length) return [];
  const ids = runs.map((r) => r.id), uniq = (k: "plan_id" | "form_id" | "branch_id") => [...new Set(runs.map((r) => r[k]).filter(Boolean))] as string[];
  const subsP = Promise.all(Array.from({ length: Math.ceil(ids.length / 200) }, (_, i) => sb.from("pos_form_submissions").select("id,run_id,status,pct,passed,fails,filled_by,submitted_at,review_note").in("run_id", ids.slice(i * 200, i * 200 + 200)).order("submitted_at", { ascending: true })));
  const plans = uniq("plan_id");
  const [subs, P, F, B] = await Promise.all([subsP, plans.length ? sb.from("pos_form_plans").select("id,name,note").in("id", plans) : Promise.resolve({ data: [], error: null }),
    sb.from("pos_forms").select("*").in("id", uniq("form_id")), sb.from("branches").select("id,name,name_th").in("id", uniq("branch_id"))]);
  const live = new Map<string, SubRow>(), back = new Map<string, SubRow>();
  for (const s of subs.flatMap((r) => must(r, "อ่านผลประเมิน") as unknown as SubRow[])) (s.status === "returned" ? back : live).set(s.run_id, s);
  const [names, crew] = await Promise.all([namesOf(sb, [...live.values()].map((s) => s.filled_by)), peopleOf(sb, "form", ids)]);
  const pm = new Map((must(P, "อ่านตารางงาน") as { id: string; name: string; note: string | null }[]).map((x) => [x.id, x])), fm = new Map((must(F, "อ่านแบบฟอร์ม") as unknown as { id: string; name: string; brand_id: string | null; fields: FormField[]; layout?: FormLayout; access?: unknown; visibility?: string; created_by?: string | null }[]).map((x) => [x.id, { ...x, mine: formAccess(c, x) }])),
    bm = new Map((must(B, "อ่านสาขา") as { id: string; name: string; name_th: string | null }[]).map((x) => [x.id, x.name_th || x.name]));
  return runs.filter((r) => { const m = fm.get(r.form_id)?.mine; return !!m && (m.view || m.fill); }).map((r) => {
    const s = live.get(r.id) ?? null, f = fm.get(r.form_id), seen = !!f?.mine.view || (!!s && s.filled_by === c.actor), phase = runPhase(r, s, back.has(r.id));
    return { id: r.id, plan_id: r.plan_id, plan_name: r.plan_id ? pm.get(r.plan_id)?.name ?? null : null, note: r.plan_id ? pm.get(r.plan_id)?.note ?? null : null, form_id: r.form_id, form_name: f?.name ?? "—", brand_id: f?.brand_id ?? null,
      questions: (f?.fields ?? []).filter(asks).length, layout: f?.layout ?? "standard", mine: { fill: !!f?.mine.fill, view: seen }, branch_id: r.branch_id, branch_name: bm.get(r.branch_id) ?? "—", run_date: r.run_date, starts_at: r.starts_at, due_at: r.due_at, phase,
      late: s ? Date.parse(s.submitted_at) > Date.parse(r.due_at) : phase === "overdue" || (phase === "returned" && Date.now() > Date.parse(r.due_at)), pct: seen ? s?.pct ?? null : null, passed: seen ? s?.passed ?? null : null, fails: seen ? s?.fails ?? 0 : 0,
      by: s ? names.get(s.filled_by) ?? null : null, at: s?.submitted_at ?? null, return_note: phase === "returned" ? back.get(r.id)?.review_note ?? null : null, cancel_reason: r.cancel_reason, people: crew.get(r.id) ?? [] };
  });
}

export async function trafficRows(sb: SupabaseClient, branches: string[] | null, from: string, to: string): Promise<{ rows: TrafficRow[]; closed: { branch_id: string; day: string; note: string | null; closed_by: string }[] }> {
  const rows: (Omit<TrafficRow, "hr" | "by"> & { created_by: string })[] = [];
  for (let off = 0; ; off += 1000) {
    let q = sb.from("pos_traffic").select("id,branch_id,at,day,groups,people,source,outcome,reason,brand_id,interest,note,created_by").is("deleted_at", null).gte("day", from).lte("day", to).order("at", { ascending: true }).order("id", { ascending: true }).range(off, off + 999);
    if (branches) q = q.in("branch_id", branches.length ? branches : NONE);
    const d = must(await q, "อ่านลูกค้าเข้าร้าน") as unknown as typeof rows; rows.push(...d);
    if (d.length < 1000 || rows.length >= 100_000) break;
  }
  let c = sb.from("pos_traffic_days").select("branch_id,day,note,closed_by").gte("day", from).lte("day", to).limit(20000);
  if (branches) c = c.in("branch_id", branches.length ? branches : NONE);
  const names = await namesOf(sb, rows.map((r) => r.created_by));
  return { rows: rows.map(({ created_by, ...r }) => ({ ...r, hr: new Date(Date.parse(r.at) + 7 * 3600_000).getUTCHours(), by: names.get(created_by) ?? null, created_by } as TrafficRow)), closed: must(await c, "อ่านวันที่ยืนยัน") as never };
}
export async function salesCells(sb: SupabaseClient, c: StoreCtx, branches: string[] | null, from: string, to: string): Promise<SalesCell[] | null> {
  const acl: Acl = await aclFor(c.email, c.authz, "sales.view");
  if (!aclAny(acl) || (c.authz.data_scope === "own" && !c.authz.isSuperadmin)) return null; // ไม่มีสิทธิ์ยอดขาย / เห็นเฉพาะบิลตัวเอง → ไม่บอกยอดทั้งสาขา
  const out: SalesCell[] = [];
  for (let off = 0; ; off += 1000) {
    const d = must(await sb.rpc("pos_traffic_sales", { p_from: from, p_to: to, p_branches: branches, p_acl: acl }).order("day").order("branch_id").order("hr").range(off, off + 999), "อ่านยอดขาย") as unknown as SalesCell[];
    out.push(...d.map((x) => ({ ...x, amount: Number(x.amount) })));
    if (d.length < 1000) return out;
  }
}

/** ตัวเลขจากระบบที่ฟอร์มใช้ (ของสาขาในวันที่ของงาน) · ไม่มีสิทธิ์ยอดขาย = null */
export async function formMetrics(sb: SupabaseClient, c: StoreCtx, fields: FormField[], branch: string, day: string): Promise<Record<string, number | null>> {
  if (!needsMetrics(fields)) return {};
  const deep = fields.some((f) => !!f.cell || (f.type === "auto" ? REPORT_METRICS.includes(f.metric!) : f.type === "calc" && refsOf(f.formula ?? "").some((x) => REPORT_METRICS.includes(x.slice(1))))) && (await reportReady(sb));
  const [t, s, m] = await Promise.all([trafficRows(sb, [branch], day, day), salesCells(sb, c, [branch], day, day), deep ? salesMath(sb, c, [branch], day, day) : null]);
  const x = sumCells(dayCells(t.rows, s ?? [], t.closed)), sales = (s ?? []).reduce((a, r) => a + r.amount, 0), bills = (s ?? []).reduce((a, r) => a + r.bills, 0);
  return { sales: s ? Math.round(sales) : null, bills: s ? bills : null, visits: s && x.days ? x.chances + x.service : null, rate: s && x.rate !== null ? Math.round(x.rate * 100) : null, ...metricsOf(m?.get(`${branch}|${day}`)?.math ?? null) };
}
/** ค่าของข้อที่พนักงานไม่ได้กรอก (ระบบเติม · หัวหน้าตั้ง · คำนวณ) — คิดที่เซิร์ฟเวอร์ตอนส่ง ไม่รับจากหน้าเว็บ */
export async function givenValues(sb: SupabaseClient, c: StoreCtx, fields: FormField[], answers: Answers, branch: string, day: string) {
  return compute(fields, answers, { day, metrics: await formMetrics(sb, c, fields, branch, day) }).out;
}
/** ฐานลง 0186 แล้ว (หน้าตาฟอร์มแบบตารางช่อง · ที่มาของเทมเพลต) */
let style = false, styleAt = 0;
export async function styleReady(sb: SupabaseClient): Promise<boolean> {
  if (style || Date.now() - styleAt < 30_000) return style;
  style = !(await sb.from("pos_forms").select("style").limit(1)).error; styleAt = Date.now();
  return style;
}
/** คนที่ตั้งให้รับผลฟอร์มนี้ และเข้าถึงสาขานั้นได้จริง */
export async function resultTo(sb: SupabaseClient, access: unknown, branch: string, assigners: string[]): Promise<{ id: string; name: string }[]> {
  const s = cleanAccess(access).send, want = new Set([...s.people, ...(s.assigner ? assigners : [])]); if (!want.size) return [];
  return (await staffOf(sb, [branch])).filter((p) => want.has(p.id)).map((p) => ({ id: p.id, name: p.name }));
}

/** คนที่สั่งงานนี้ (คนกดมอบ หรือคนตั้งตาราง) */
export async function makerOf(sb: SupabaseClient, run: string): Promise<string[]> {
  const r = (await sb.from("pos_form_runs").select("created_by,plan_id").eq("id", run).maybeSingle()).data as { created_by: string | null; plan_id: string | null } | null; if (r?.created_by || !r?.plan_id) return r?.created_by ? [r.created_by] : [];
  const p = (await sb.from("pos_form_plans").select("created_by").eq("id", r.plan_id).maybeSingle()).data as { created_by: string | null } | null; return p?.created_by ? [p.created_by] : [];
}
export async function formRunDetail(sb: SupabaseClient, c: StoreCtx, id: string): Promise<FormRunDetail> {
  const [run] = await loadFormRuns(sb, c, { branches: null, id });
  if (!run) throw new PosError("ไม่พบงานนี้ อาจถูกลบหรือตารางเปลี่ยน", 404);
  needBranch(c, run.branch_id);
  if (!c.can.fill && !c.can.review && !c.can.plan && !c.can.results) throw new PosError("ไม่มีสิทธิ์ดูแบบฟอร์มนี้", 403);
  const [F, S, X] = await Promise.all([sb.from("pos_forms").select("*").eq("id", run.form_id).single(),
    sb.from("pos_form_submissions").select("*").eq("run_id", id).order("submitted_at", { ascending: false }).limit(1),
    sb.from("pos_form_files").select("id,field_id,path,file_name,created_by,created_at").eq("run_id", id).is("deleted_at", null).order("created_at", { ascending: true })]);
  const form = must(F, "อ่านแบบฟอร์ม") as unknown as { fields: FormField[]; version: number; pass_pct: number; description: string; cover?: string | null; style?: FormStyle; access?: unknown }, last = (must(S, "อ่านผลประเมิน") as unknown as (SubRow & { fields: FormField[]; answers: Answers; score: number; max_score: number; reviewed_by: string | null; reviewed_at: string | null })[])[0];
  const files = must(X, "อ่านรูป") as { id: string; field_id: string; path: string; file_name: string | null; created_by: string; created_at: string }[];
  const names = await namesOf(sb, [...files.map((f) => f.created_by), last?.reviewed_by]);
  const signed = files.length ? (await sb.storage.from(FORM_BUCKET).createSignedUrls(files.map((f) => f.path), 3600)).data ?? [] : [];
  const live = last && last.status !== "returned" ? last : null, fields = live ? live.fields : forBranch(form.fields, run.branch_id);
  if (last && !run.mine.view && (live || last.filled_by !== c.actor)) throw new PosError(live ? "มีคนส่งงานนี้แล้ว แบบฟอร์มนี้กำหนดคนดูผลไว้ และไม่มีชื่อคุณ" : "งานนี้ถูกส่งกลับให้คนที่กรอกแก้ แบบฟอร์มนี้กำหนดคนดูผลไว้", 403);
  const answers: Answers = { ...(last?.answers ?? {}) }, auto: FormRunDetail["auto"] = {}; let metrics: Record<string, number | null> | undefined;
  if (live) {
    const sales = aclAny(await aclFor(c.email, c.authz, "sales.view")) && c.authz.data_scope !== "own";
    const money = moneyFields(fields);
    for (const f of fields) if (given(f)) { auto[f.id] = sales || !money.has(f.id) ? answers[f.id]?.v ?? null : null; delete answers[f.id]; }
  } else { metrics = await formMetrics(sb, c, fields, run.branch_id, run.run_date).catch(() => ({})); Object.assign(auto, compute(fields, answers, { day: run.run_date, metrics }).out); for (const f of fields) if (given(f)) delete answers[f.id]; }
  const failed = live ? fields.filter((f) => (f.type === "check" && answers[f.id]?.v === "fail") || (f.type === "score" && Number(answers[f.id]?.v ?? 99) / (f.max ?? 5) < 0.5)).map((f) => f.id) : [];
  const prefill: Record<string, string | number> = last ? {} : await prefillOf(sb, fields, run.branch_id, run.run_date).catch(() => ({}));
  for (const f of last ? [] : fields) { if (f.prefill === "today") prefill[f.id] = run.run_date; if (f.prefill === "me" && c.actor) prefill[f.id] = c.actor; }
  const people = !live && fields.some((f) => f.type === "person") ? (await staffOf(sb, [run.branch_id])).map((p) => ({ id: p.id, name: p.name })) : undefined;
  const by = (run.people ?? []).map((p) => p.by), made = by.length ? [] : await makerOf(sb, id), to = await resultTo(sb, form.access, run.branch_id, [...by, ...made]).catch(() => []), makers = made.length ? [...(await namesOf(sb, made)).values()] : [...new Set((run.people ?? []).map((p) => p.by_name).filter((x): x is string => !!x))];
  // ส่งแล้ว: บอกคนที่ได้รับจริง (รวมที่พนักงานเลือกเพิ่ม) · ใบเก่าก่อน 0187 ไม่มีบันทึก ใช้ตามที่ตั้งในฟอร์ม
  const S2 = live ? await sb.from("pos_form_sends").select("recipient_id").eq("submission_id", live.id).order("created_at", { ascending: true }) : null, got = ((S2 && !S2.error ? S2.data : null) ?? []) as { recipient_id: string }[], gn = got.length ? await namesOf(sb, got.map((x) => x.recipient_id)) : null;
  return { run, prefill, people, metrics, style: form.style ?? "form", to: gn ? got.map((x) => gn.get(x.recipient_id) ?? "—") : to.map((p) => p.name), makers, cover: form.cover ?? null, form: { version: form.version, pass_pct: form.pass_pct, description: form.description }, fields, answers, auto,
    files: files.map((f, i): FormFile => ({ id: f.id, field_id: f.field_id, url: signed[i]?.signedUrl ?? null, name: f.file_name, by: names.get(f.created_by) ?? null, at: f.created_at, mine: f.created_by === c.actor })),
    submission: live ? { id: live.id, status: live.status, score: Number(live.score), max: Number(live.max_score), pct: live.pct, passed: live.passed, failed, filled_by_id: live.filled_by, reviewed_by: live.reviewed_by ? names.get(live.reviewed_by) ?? null : null, reviewed_at: live.reviewed_at, review_note: live.review_note } : null,
    can: { fill: run.mine.fill && !live && run.phase !== "cancelled", review: c.can.review && run.mine.view && !!live && live.status === "submitted" && live.filled_by !== c.actor, plan: c.can.plan, share: c.can.share && run.mine.view && !!live } };
}
