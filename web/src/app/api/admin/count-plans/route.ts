// =====================================================================
// /api/admin/count-plans — ตารางนับสต๊อกตามรอบ (0144) ฝั่งหัวหน้า/หลังบ้าน
//   GET  ?from=YYYY-MM-DD&to=YYYY-MM-DD   (ค่าเริ่มต้น วันนี้−7 .. วันนี้+21)
//        → { plans, runs (มี diff/match ของรอบที่ส่งตรวจแล้ว), meta:{branches(+brand_id แบรนด์หลัก),categories,brands}, can, today }
//   GET  ?run_id=<uuid>[&ow=1]  → รายละเอียดรอบเดียว (หัว · รูปหลักฐาน · รายสินค้า · Blind ตามกฎ) / ยอดคลังกลาง — 403 ถ้าสาขานอกขอบเขต
//        หน้าปฏิทินส่งช่วงที่เห็นบนจอ (ตาราง 6 สัปดาห์ = 42 วัน) · ช่วงยาวสุด 120 วัน   สิทธิ์ inventory.count_plan หรือ inventory.count_approve
//   POST (สิทธิ์ inventory.count_plan · ต้อง same-origin)
//     {action:"plan_save", plan:{id?, version?, name, branch_ids, count_kind, scope_type, scope, mode, blind, thr, freq, every, weekdays, monthdays,
//                                start_date, end_date, start_time, window_min, require_photo, note}}
//     {action:"plan_toggle", id, active}
//     {action:"plan_delete", id}                         มีรอบที่เริ่มนับแล้ว → ปิดตารางแทนการลบ
//     {action:"run_reschedule", run_id, starts_at, due_at, note}   เริ่มนับแล้ว → เปลี่ยนได้เฉพาะเวลาที่ต้องเสร็จ (= ขยายเวลา)
//     {action:"run_extend", run_id, minutes, note}
//     {action:"run_cancel", run_id, reason}
//     {action:"run_restore", run_id, note?}
//     {action:"ai_analyze", run_id}   AI สืบหาสาเหตุผลต่าง (0146) — สิทธิ์ inventory.count_ai + สาขาในขอบเขต · ไม่ต้องมี count_plan
//   GET ?run_id=&ai=1 → ผลวิเคราะห์ที่เก็บไว้ (stale = รอบเปลี่ยนหลังวิเคราะห์) + can_run
//   ทุกการเปลี่ยนรอบ → ต่อท้าย pos_count_runs.history + audit_logs · การเปลี่ยนตาราง → audit_logs
//   ผู้ที่เห็นบางสาขา: ดู/แก้ได้เฉพาะตารางที่ทุกสาขาอยู่ในขอบเขตของตัวเอง
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID, object } from "@/lib/server/sale-validation";
import { ensureRuns, loadRuns, loadRunDetail, runBranch } from "@/lib/server/count-runs";
import { owCentral } from "@/lib/server/count-central";
import { analyzeCount, cachedCountAi } from "@/lib/server/count-ai";
import { onlyAssigned } from "@/lib/server/job-people";
import { bkkToday, dayNum, dayStr, matchesDate, slotTimes, type SchedulePlan } from "@/lib/count-schedule";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withCompression } from "@/lib/server/with-compression";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
/** รอบที่ระบบข้ามเอง (ตั้งตารางหลังเวลารอบนั้นผ่านไปแล้ว) — ไม่แสดงในรายการ */
const AUTO_SKIP = "auto_skip";

type Ctx = { email: string; actor: string | null; name: string; can: { plan: boolean; approve: boolean; ai: boolean }; branches: string[] | null };

async function ctx(req: NextRequest): Promise<Ctx> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) throw new PosError("ไม่มีสิทธิ์", 403);
  const can = { plan: hasPerm(profile.email, authz, "inventory.count_plan"), approve: hasPerm(profile.email, authz, "inventory.count_approve"), ai: hasPerm(profile.email, authz, "inventory.count_ai") };
  return { email: profile.email, actor: authz.employee_id ?? null, name: profile.name || profile.email, can, branches: await visibleBranchIds(authz) };
}

const inScope = (c: Ctx, ids: string[]) => c.branches === null || ids.every((x) => c.branches!.includes(x));
const seesAny = (c: Ctx, ids: string[]) => c.branches === null || ids.some((x) => c.branches!.includes(x));

async function audit(sb: SupabaseClient, c: Ctx, a: { action: string; branch_id?: string | null; ref_table: string; ref_id: string; ref_no?: string | null; before?: unknown; after?: unknown }) {
  await sb.from("audit_logs").insert({
    action: a.action, actor_id: c.actor, actor_name: c.name, branch_id: a.branch_id ?? null, ref_table: a.ref_table, ref_id: a.ref_id,
    ref_no: a.ref_no ?? null, before_data: a.before ?? null, after_data: a.after ?? null,
  });
}

// ── ตรวจและจัดรูปตาราง ─────────────────────────────────────────────
function cleanPlan(raw: unknown) {
  const p = object(raw);
  const name = String(p.name ?? "").trim();
  if (name.length < 2 || name.length > 120) throw new PosError("ชื่อตารางนับต้องยาว 2–120 ตัวอักษร");
  const branch_ids = Array.isArray(p.branch_ids) ? [...new Set(p.branch_ids.map(String))] : [];
  if (!branch_ids.length || branch_ids.length > 500 || branch_ids.some((x) => !UUID.test(x))) throw new PosError("เลือกสาขาอย่างน้อย 1 สาขา (ไม่เกิน 500)");
  const count_kind = String(p.count_kind ?? "choose");
  if (!["qty", "sn", "choose"].includes(count_kind)) throw new PosError("แบบนับไม่ถูกต้อง");
  const scope_type = String(p.scope_type ?? "full");
  if (!["full", "category", "brand"].includes(scope_type)) throw new PosError("ขอบเขตสินค้าไม่ถูกต้อง");
  const sc = p.scope && typeof p.scope === "object" ? (p.scope as Record<string, unknown>) : {};
  let scope: Record<string, string> = {};
  if (scope_type === "category") { const v = String(sc.category_id ?? ""); if (!UUID.test(v)) throw new PosError("กรุณาเลือกหมวดหมู่"); scope = { category_id: v }; }
  if (scope_type === "brand") { const v = String(sc.brand_id ?? ""); if (!UUID.test(v)) throw new PosError("กรุณาเลือกแบรนด์"); scope = { brand_id: v }; }
  const mode = p.mode === "freeze" ? "freeze" : p.mode === "cutoff" || p.mode == null ? "cutoff" : null;
  if (!mode) throw new PosError("โหมดไม่ถูกต้อง");
  const t = p.thr && typeof p.thr === "object" ? (p.thr as Record<string, unknown>) : {};
  const nn = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0; };
  const thr = { qty: nn(t.qty), pct: nn(t.pct), value: nn(t.value), recount_other: t.recount_other !== false };
  const freq = String(p.freq ?? "weekly");
  if (!["daily", "weekly", "monthly"].includes(freq)) throw new PosError("ความถี่ไม่ถูกต้อง");
  const every = Number(p.every ?? 1);
  if (!Number.isInteger(every) || every < 1 || every > 52) throw new PosError("ทุกกี่รอบ ต้องเป็น 1–52");
  const ints = (v: unknown, lo: number, hi: number) => Array.isArray(v) ? [...new Set(v.map(Number))].filter((x) => Number.isInteger(x) && x >= lo && x <= hi).sort((a, b) => a - b) : [];
  const weekdays = freq === "weekly" ? ints(p.weekdays, 0, 6) : [];
  const monthdays = freq === "monthly" ? ints(p.monthdays, 0, 31) : [];
  if (freq === "weekly" && !weekdays.length) throw new PosError("เลือกวันในสัปดาห์อย่างน้อย 1 วัน");
  if (freq === "monthly" && !monthdays.length) throw new PosError("เลือกวันที่ของเดือนอย่างน้อย 1 วัน");
  const start_date = String(p.start_date ?? "");
  if (!DATE.test(start_date) || Number.isNaN(dayNum(start_date))) throw new PosError("วันเริ่มใช้ไม่ถูกต้อง");
  const end_date = p.end_date ? String(p.end_date) : null;
  if (end_date && (!DATE.test(end_date) || Number.isNaN(dayNum(end_date)))) throw new PosError("วันสิ้นสุดไม่ถูกต้อง");
  if (end_date && end_date < start_date) throw new PosError("วันสิ้นสุดต้องไม่ก่อนวันเริ่มใช้");
  const start_time = String(p.start_time ?? "");
  if (!TIME.test(start_time)) throw new PosError("เวลาเริ่มไม่ถูกต้อง");
  const window_min = Number(p.window_min);
  if (!Number.isInteger(window_min) || window_min < 15 || window_min > 10080) throw new PosError("ช่วงเวลาที่ต้องเสร็จต้องเป็น 15 นาที – 7 วัน");
  const note = typeof p.note === "string" && p.note.trim() ? p.note.trim().slice(0, 500) : null;
  return {
    id: typeof p.id === "string" && UUID.test(p.id) ? p.id : null, version: Number(p.version) || null,
    row: { name, branch_ids, count_kind, scope_type, scope, mode, blind: p.blind !== false, thr, freq, every, weekdays, monthdays,
      start_date, end_date, start_time: start_time.slice(0, 5), window_min, require_photo: !!p.require_photo, yield_to_sn: count_kind === "qty" && !!p.yield_to_sn, note },
  };
}

/** ลบรอบที่ยังไม่มีคนเริ่ม (วันนี้เป็นต้นไป) ที่ไม่ตรงตารางแล้ว + รอบที่ยังไม่ถึงเวลาและไม่เคยถูกแก้ (เพื่อรับเวลาใหม่) แล้วสร้างใหม่
 *  รอบที่หัวหน้าเลื่อนเองและยังตรงวันในตาราง / รอบที่เปิดอยู่แล้ว เก็บไว้ */
async function regenerate(sb: SupabaseClient, plan: Record<string, unknown>, opt: { all?: boolean } = {}) {
  const today = bkkToday();
  const r = await sb.from("pos_count_runs").select("id,branch_id,run_date,starts_at,history").eq("plan_id", plan.id as string).eq("status", "scheduled").is("session_id", null).gte("run_date", today);
  if (r.error) throw Error(r.error.message);
  const sp = plan as unknown as SchedulePlan;
  const branches = (plan.branch_ids as string[]) ?? [];
  const drop = (r.data ?? []).filter((x) => opt.all || !plan.active || !branches.includes(x.branch_id as string) || !matchesDate(sp, x.run_date as string)
    || (!((x.history as unknown[]) ?? []).length && Date.parse(x.starts_at as string) > Date.now())).map((x) => x.id as string);
  // มอบคนนับไว้แล้วและยังตรงตาราง: เก็บชื่อคนไว้ แค่เลื่อนเวลาตามตารางใหม่
  const gone = new Set(drop);
  for (const x of r.data ?? []) if (!gone.has(x.id as string) && onlyAssigned(x.history) && Date.parse(x.starts_at as string) > Date.now()) await sb.from("pos_count_runs").update(slotTimes(sp, x.run_date as string)).eq("id", x.id).is("session_id", null);
  for (let i = 0; i < drop.length; i += 200) {
    const d = await sb.from("pos_count_runs").delete().in("id", drop.slice(i, i + 200)).eq("status", "scheduled").is("session_id", null);
    if (d.error) throw Error(d.error.message);
  }
  // รอบนับกล่องที่ถูกข้ามเพราะวันเดียวกันมีรอบ SN (yield_to_sn) — ล้างของวันนี้เป็นต้นไปให้ตัวสร้างคิดใหม่ตามตารางล่าสุด
  //   (ปิดตัวเลือก/ย้ายวันรอบ SN/เอาสาขาออก → รอบนับกล่องกลับมาเอง · ยังมีรอบ SN อยู่ → ถูกข้ามซ้ำตามเดิม)
  //   calendar_cleared = ล้างปฏิทินทั้งชุด (24 ธ.ค. 2026): เพิ่มสาขากลับเข้าตารางแล้วรอบของวันนี้เป็นต้นไปต้องกลับมา
  const yielded = await sb.from("pos_count_runs").select("id,history").eq("status", "cancelled").is("session_id", null).gte("run_date", today);
  const yIds = (yielded.data ?? []).filter((x) => ((x.history as { reason?: string }[]) ?? []).some((h) => h?.reason === "yield_to_sn" || h?.reason === "calendar_cleared")).map((x) => x.id as string);
  for (let i = 0; i < yIds.length; i += 200) await sb.from("pos_count_runs").delete().in("id", yIds.slice(i, i + 200)).eq("status", "cancelled").is("session_id", null);
  if (!plan.active) { if (yIds.length) await ensureRuns(sb); return { removed: drop.length }; }
  const t0 = new Date(Date.now() - 2000).toISOString();
  await ensureRuns(sb);
  // รอบที่เพิ่งสร้างแต่เลยเวลาต้องเสร็จไปแล้ว (ตั้งตารางย้อนหลัง/เวลาวันนี้ผ่านไปแล้ว) → ข้าม ไม่ให้ขึ้นเป็น "เลยกำหนด"
  const late = await sb.from("pos_count_runs").select("id").eq("plan_id", plan.id as string).eq("status", "scheduled").is("session_id", null)
    .gte("created_at", t0).lt("due_at", new Date().toISOString());
  for (const x of late.data ?? []) {
    await sb.from("pos_count_runs").update({ status: "cancelled", cancel_reason: "ตั้งตารางหลังเวลารอบนี้ (ระบบข้ามให้)", updated_at: new Date().toISOString(),
      history: [{ at: new Date().toISOString(), by: null, by_name: "system", event: AUTO_SKIP }] }).eq("id", x.id);
  }
  return { removed: drop.length, skipped: (late.data ?? []).length };
}

const isAutoSkip = (h: unknown[]) => h.some((e) => (e as Record<string, unknown>)?.event === AUTO_SKIP);

// ── GET ──────────────────────────────────────────────────────────
async function getHandler(req: NextRequest) {
  try {
    const c = await ctx(req);
    if (!c.can.plan && !c.can.approve) throw new PosError("ไม่มีสิทธิ์ดูตารางนับสต๊อก", 403);
    const sp = req.nextUrl.searchParams, today = bkkToday();
    // รายละเอียดรอบเดียว: ?run_id=  (+ &ow=1 = ยอดคลังกลาง) — ตรวจสาขาของรอบกับขอบเขตที่มองเห็นก่อนเสมอ
    const runId = sp.get("run_id");
    if (runId) {
      if (!UUID.test(runId)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
      const sb = supabaseAdmin();
      const br = await runBranch(sb, runId);
      if (!br) throw new PosError("ไม่พบรอบนับ", 404);
      if (!inScope(c, [br])) throw new PosError("รอบนี้อยู่นอกสาขาที่คุณดูแล", 403);
      const d = await loadRunDetail(sb, runId, { actorId: c.actor, canApprove: c.can.approve });
      if (!d) throw new PosError("ไม่พบรอบนับ", 404);
      if (sp.get("ow") === "1") return reply(d.session ? await owCentral(d.session.id, br, !d.hidden) : { linked: false, items: [] });
      if (sp.get("ai") === "1") return reply({ ai: d.session && !d.hidden ? await cachedCountAi(sb, d.session.id) : null, can_run: c.can.ai });
      return reply(d);
    }
    const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : dayStr(dayNum(today) - 7);
    let to = DATE.test(sp.get("to") ?? "") ? sp.get("to")! : dayStr(dayNum(today) + 21);
    if (to < from) throw new PosError("ช่วงวันที่ไม่ถูกต้อง");
    if (dayNum(to) - dayNum(from) > 120) to = dayStr(dayNum(from) + 120);
    const sb = supabaseAdmin();
    await ensureRuns(sb);
    let bq = sb.from("branches").select("id,code,name,name_th,is_active,brand_id").order("code").limit(2000);
    if (c.branches !== null) bq = bq.in("id", c.branches.length ? c.branches : ["00000000-0000-0000-0000-000000000000"]);
    const [plansR, br, cats, brands, runs] = await Promise.all([
      sb.from("pos_count_plans").select("*").order("created_at", { ascending: false }).limit(1000),
      bq,
      sb.from("categories").select("id,name_th").eq("is_active", true).order("name_th"),
      sb.from("brands").select("id,name").order("name"),
      loadRuns(sb, { branchIds: c.branches ?? undefined, from, to }),
    ]);
    if (plansR.error) throw Error(plansR.error.message);
    if (br.error) throw Error(br.error.message);
    const Bname = new Map((br.data ?? []).map((b) => [b.id as string, (b.name_th as string) || (b.name as string)]));
    // ชื่อสาขาของตารางที่อยู่นอกขอบเขต (ไม่ควรเกิด) ยังแสดงได้
    const plans = (plansR.data ?? []).filter((p) => seesAny(c, (p.branch_ids as string[]) ?? []));
    const missing = [...new Set(plans.flatMap((p) => p.branch_ids as string[]).filter((x) => !Bname.has(x)))];
    if (missing.length) for (const b of (await sb.from("branches").select("id,name,name_th").in("id", missing)).data ?? []) Bname.set(b.id as string, (b.name_th as string) || (b.name as string));
    // รอบถัดไปของแต่ละตาราง (ยังไม่เริ่ม + ยังไม่ถึง/อยู่ในช่วง)
    const nowIso = new Date().toISOString();
    const nx = plans.length ? await sb.from("pos_count_runs").select("plan_id,starts_at,due_at").in("plan_id", plans.map((p) => p.id as string))
      .eq("status", "scheduled").is("session_id", null).gte("due_at", nowIso).order("starts_at").limit(5000) : { data: [] as Record<string, unknown>[] };
    const next = new Map<string, { starts_at: string; due_at: string }>();
    for (const x of nx.data ?? []) if (!next.has(x.plan_id as string)) next.set(x.plan_id as string, { starts_at: x.starts_at as string, due_at: x.due_at as string });
    const empIds = [...new Set(plans.flatMap((p) => [p.created_by, p.updated_by]).filter(Boolean) as string[])];
    const emps = empIds.length ? (await sb.from("employees").select("id,first_name,last_name,nickname").in("id", empIds)).data ?? [] : [];
    const E = new Map(emps.map((e) => [e.id as string, (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
    return reply({
      today, from, to, can: c.can,
      plans: plans.map((p) => ({
        ...p, start_time: String(p.start_time ?? "").slice(0, 5),
        branch_names: (p.branch_ids as string[]).map((id) => Bname.get(id) ?? "—"),
        editable: c.can.plan && inScope(c, p.branch_ids as string[]),
        next: next.get(p.id as string) ?? null,
        created_by_name: p.created_by ? E.get(p.created_by as string) ?? null : null, updated_by_name: p.updated_by ? E.get(p.updated_by as string) ?? null : null,
      })),
      runs: runs.filter((r) => !(r.phase === "cancelled" && isAutoSkip(r.history))),
      meta: {
        branches: (br.data ?? []).map((b) => ({ id: b.id, code: b.code, name: (b.name_th as string) || (b.name as string), active: b.is_active !== false, brand_id: (b.brand_id as string | null) ?? null })),
        categories: (cats.data ?? []).map((x) => ({ id: x.id, name: x.name_th })), brands: brands.data ?? [],
      },
    });
  } catch (e) { return fail(e); }
}

// ── POST ─────────────────────────────────────────────────────────
type RunRow = { id: string; plan_id: string; branch_id: string; run_date: string; starts_at: string; due_at: string; status: string; session_id: string | null; history: unknown[]; updated_at: string; cancel_reason: string | null };

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await ctx(req);
    const b = object(await req.json()), sb = supabaseAdmin();
    if (b.action === "ai_analyze") {
      // AI สืบหาสาเหตุผลต่าง — อ่านอย่างเดียว ไม่แตะสต๊อก
      if (!c.can.ai || (!c.can.plan && !c.can.approve)) throw new PosError("ไม่มีสิทธิ์ใช้ AI สืบหาสาเหตุผลต่าง", 403);
      if (typeof b.run_id !== "string" || !UUID.test(b.run_id)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
      const br = await runBranch(sb, b.run_id);
      if (!br) throw new PosError("ไม่พบรอบนับ", 404);
      if (!inScope(c, [br])) throw new PosError("รอบนี้อยู่นอกสาขาที่คุณดูแล", 403);
      const sid = (await sb.from("pos_count_runs").select("session_id").eq("id", b.run_id).single()).data?.session_id as string | null;
      if (!sid) throw new PosError("รอบนี้ยังไม่มีผลนับ");
      try { return reply({ ai: await analyzeCount(sb, sid, c.actor) }); }
      catch (e) { const m = e instanceof Error ? e.message : String(e); throw new PosError(m.includes("count_not_submitted") ? "วิเคราะห์ได้หลังส่งตรวจแล้ว" : m, m.includes("count_not_submitted") ? 409 : 503); }
    }
    if (!c.can.plan) throw new PosError("ไม่มีสิทธิ์ตั้งตารางนับสต๊อก", 403);
    const now = new Date().toISOString();
    const note = typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 500) : null;

    const getPlan = async (id: unknown) => {
      if (typeof id !== "string" || !UUID.test(id)) throw new PosError("ไม่พบตารางนับ", 404);
      const r = await sb.from("pos_count_plans").select("*").eq("id", id).maybeSingle();
      if (r.error) throw Error(r.error.message);
      if (!r.data) throw new PosError("ไม่พบตารางนับ", 404);
      if (!inScope(c, r.data.branch_ids as string[])) throw new PosError("ตารางนี้มีสาขาที่อยู่นอกความรับผิดชอบของคุณ", 403);
      return r.data as Record<string, unknown>;
    };

    switch (b.action) {
      case "plan_save": {
        const { id, version, row } = cleanPlan(b.plan);
        if (!inScope(c, row.branch_ids)) throw new PosError("ตั้งตารางได้เฉพาะสาขาที่คุณดูแล", 403);
        const ex = await sb.from("branches").select("id").in("id", row.branch_ids);
        if (ex.error) throw Error(ex.error.message);
        if ((ex.data ?? []).length !== row.branch_ids.length) throw new PosError("มีสาขาที่ไม่พบในระบบ");
        let saved: Record<string, unknown>, before: Record<string, unknown> | null = null;
        if (id) {
          before = await getPlan(id);
          if (version && Number(before.version) !== version) throw new PosError("ตารางนี้ถูกแก้โดยคนอื่นระหว่างนี้ — โหลดใหม่แล้วลองอีกครั้ง", 409);
          const u = await sb.from("pos_count_plans").update({ ...row, updated_by: c.actor, updated_at: now, version: Number(before.version) + 1 })
            .eq("id", id).eq("version", Number(before.version)).select("*").maybeSingle();
          if (u.error) throw Error(u.error.message);
          if (!u.data) throw new PosError("ตารางนี้ถูกแก้โดยคนอื่นระหว่างนี้ — โหลดใหม่แล้วลองอีกครั้ง", 409);
          saved = u.data;
        } else {
          const i = await sb.from("pos_count_plans").insert({ ...row, created_by: c.actor, updated_by: c.actor }).select("*").single();
          if (i.error) throw Error(i.error.message);
          saved = i.data;
        }
        const gen = await regenerate(sb, saved);
        await audit(sb, c, { action: "count_plan", branch_id: row.branch_ids.length === 1 ? row.branch_ids[0] : null, ref_table: "pos_count_plans", ref_id: saved.id as string,
          ref_no: row.name, before: before ? { ...before, event: "update" } : null, after: { ...row, event: id ? "update" : "create", version: saved.version, runs: gen } });
        return reply({ ok: true, plan: saved, runs: gen });
      }
      case "plan_toggle": {
        const p = await getPlan(b.id), active = !!b.active;
        const u = await sb.from("pos_count_plans").update({ active, updated_by: c.actor, updated_at: now, version: Number(p.version) + 1 }).eq("id", p.id as string).select("*").single();
        if (u.error) throw Error(u.error.message);
        const gen = await regenerate(sb, u.data);
        await audit(sb, c, { action: "count_plan", ref_table: "pos_count_plans", ref_id: p.id as string, ref_no: p.name as string, before: { active: p.active }, after: { active, event: active ? "activate" : "deactivate", runs: gen } });
        return reply({ ok: true, active, runs: gen });
      }
      case "plan_delete": {
        const p = await getPlan(b.id);
        const st = await sb.from("pos_count_runs").select("id", { count: "exact", head: true }).eq("plan_id", p.id as string).or("session_id.not.is.null,status.eq.in_progress");
        if (st.error) throw Error(st.error.message);
        if ((st.count ?? 0) > 0) {
          const u = await sb.from("pos_count_plans").update({ active: false, updated_by: c.actor, updated_at: now, version: Number(p.version) + 1 }).eq("id", p.id as string).select("*").single();
          if (u.error) throw Error(u.error.message);
          const gen = await regenerate(sb, u.data);
          await audit(sb, c, { action: "count_plan", ref_table: "pos_count_plans", ref_id: p.id as string, ref_no: p.name as string, before: { active: p.active }, after: { active: false, event: "deactivate_instead_of_delete", started_runs: st.count, runs: gen } });
          return reply({ ok: true, deleted: false, deactivated: true, started_runs: st.count });
        }
        const d = await sb.from("pos_count_plans").delete().eq("id", p.id as string);
        if (d.error) throw Error(d.error.message);
        await audit(sb, c, { action: "count_plan", ref_table: "pos_count_plans", ref_id: p.id as string, ref_no: p.name as string, before: p, after: { event: "delete" } });
        return reply({ ok: true, deleted: true });
      }
      case "run_reschedule": case "run_extend": case "run_cancel": case "run_restore": {
        if (typeof b.run_id !== "string" || !UUID.test(b.run_id)) throw new PosError("ไม่พบรอบนับ", 404);
        const rr = await sb.from("pos_count_runs").select("*").eq("id", b.run_id).maybeSingle();
        if (rr.error) throw Error(rr.error.message);
        if (!rr.data) throw new PosError("ไม่พบรอบนับ", 404);
        const r = rr.data as RunRow;
        if (!inScope(c, [r.branch_id])) throw new PosError("รอบนี้อยู่นอกสาขาที่คุณดูแล", 403);
        const plan = (await sb.from("pos_count_plans").select("name").eq("id", r.plan_id).maybeSingle()).data;
        type Sess = { status: string; count_no: string };
        const sess: Sess | null = r.session_id ? (((await sb.from("pos_count_sessions").select("status,count_no").eq("id", r.session_id).maybeSingle()).data as Sess | null) ?? null) : null;
        const started = !!sess && sess.status !== "cancelled";
        const ev: Record<string, unknown> = { at: now, by: c.actor, by_name: c.name, note };
        const patch: Record<string, unknown> = { updated_at: now };
        const iso = (v: unknown, label: string) => { const d = new Date(String(v ?? "")); if (!v || Number.isNaN(d.getTime())) throw new PosError(`${label}ไม่ถูกต้อง`); return d.toISOString(); };

        if (b.action === "run_reschedule" || b.action === "run_extend") {
          if (r.status === "cancelled") throw new PosError("รอบนี้ถูกยกเลิกแล้ว — กู้คืนก่อนจึงจะเลื่อนได้");
          if (sess?.status === "approved") throw new PosError("รอบนี้นับและอนุมัติเสร็จแล้ว");
          let starts = r.starts_at, due = r.due_at;
          if (b.action === "run_extend") {
            const m = Number(b.minutes);
            if (!Number.isInteger(m) || m < 5 || m > 43200) throw new PosError("ขยายเวลาได้ 5 นาที – 30 วัน");
            // เลยกำหนดไปแล้ว → นับต่อจากเวลาปัจจุบัน
            due = new Date(Math.max(Date.parse(r.due_at), Date.now()) + m * 60_000).toISOString();
            ev.event = "extend"; ev.minutes = m;
          } else {
            const ns = iso(b.starts_at, "เวลาเริ่ม"), nd = iso(b.due_at, "เวลาที่ต้องเสร็จ");
            if (started && Date.parse(ns) !== Date.parse(r.starts_at)) throw new PosError("รอบนี้เริ่มนับแล้ว — เปลี่ยนได้เฉพาะเวลาที่ต้องเสร็จ");
            starts = started ? r.starts_at : ns; due = nd;
            ev.event = started ? "extend" : "reschedule";
          }
          if (Date.parse(due) <= Date.parse(starts) + 5 * 60_000) throw new PosError("เวลาที่ต้องเสร็จต้องหลังเวลาเริ่มอย่างน้อย 5 นาที");
          if (Date.parse(due) - Date.parse(starts) > 31 * 86400_000) throw new PosError("ช่วงเวลารอบนับยาวได้ไม่เกิน 31 วัน");
          ev.from = { starts_at: r.starts_at, due_at: r.due_at }; ev.to = { starts_at: starts, due_at: due };
          patch.starts_at = starts; patch.due_at = due;
        } else if (b.action === "run_cancel") {
          if (r.status === "cancelled") throw new PosError("รอบนี้ถูกยกเลิกไปแล้ว");
          if (started) throw new PosError(`รอบนี้มีคนเริ่มนับแล้ว (${sess!.count_no}) — ยกเลิกได้ที่หน้าตรวจนับของรอบนั้น`);
          const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 500) : "";
          if (reason.length < 3) throw new PosError("กรุณาระบุเหตุผลที่ยกเลิก (อย่างน้อย 3 ตัวอักษร)");
          ev.event = "cancel"; ev.from = r.status; ev.to = "cancelled"; ev.note = reason;
          patch.status = "cancelled"; patch.cancel_reason = reason;
        } else {
          if (r.status !== "cancelled") throw new PosError("รอบนี้ไม่ได้ถูกยกเลิก");
          const st = started ? "in_progress" : "scheduled";
          ev.event = "restore"; ev.from = "cancelled"; ev.to = st;
          patch.status = st; patch.cancel_reason = null;
        }
        patch.history = [...((r.history as unknown[]) ?? []), ev];
        const u = await sb.from("pos_count_runs").update(patch).eq("id", r.id).eq("updated_at", r.updated_at).select("id").maybeSingle();
        if (u.error) throw Error(u.error.message);
        if (!u.data) throw new PosError("รอบนี้เพิ่งถูกเปลี่ยนโดยคนอื่น — โหลดใหม่แล้วลองอีกครั้ง", 409);
        await audit(sb, c, { action: "count_run", branch_id: r.branch_id, ref_table: "pos_count_runs", ref_id: r.id, ref_no: `${plan?.name ?? ""} ${r.run_date}`.trim(),
          before: { status: r.status, starts_at: r.starts_at, due_at: r.due_at, cancel_reason: r.cancel_reason }, after: ev });
        return reply({ ok: true, event: ev });
      }
      default: throw new PosError("ไม่รู้จักคำสั่ง");
    }
  } catch (e) { return fail(e); }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
