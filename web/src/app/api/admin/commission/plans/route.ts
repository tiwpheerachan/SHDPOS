// =====================================================================
// /api/admin/commission/plans — แผนค่าคอมมิชชัน (0154) · หน้าดู + นำชีตไปใช้ + ย้อน
//   GET ?view=list                         → แผนปัจจุบัน (ตามแบรนด์ที่เห็น) + ความคืบหน้า/ค่าคอมถึงวันนี้ + คาดการณ์สิ้นรอบ
//   GET ?view=plan&code=&from=&to=          → รายละเอียด: เป้า/ขั้น/เงื่อนไข/ส่วนแบ่ง · ผลรายหน่วย/รายคน · รุ่นทั้งหมด · การนำไปใช้
//   GET ?view=mine                          → ค่าคอมที่คาดว่าจะได้ของฉัน (commission.self หรือ commission.view)
//   GET ?view=goals&brand=<id|ชื่อ>&from=&to= (YYYY-MM-DD รวมวันสุดท้าย) → เป้ายอดขายของสาขาในแบรนด์นั้น (ดูประกอบการตั้งค่าคอม · อ่านอย่างเดียว)
//   POST {action:"check_sheet", id}         → ตรวจชีตที่บันทึกแล้ว: แผนที่จะสร้าง/อัปเดต · ข้อผิด/คำเตือน (ไม่เขียน)
//        {action:"apply_sheet", id, reason} → ตรวจซ้ำ → pos_commission_apply (รุ่นใหม่ · เก็บรุ่นเดิม) + ประวัติชีต (applied) + audit
//        {action:"restore", code, version, expect} · {action:"set_status", code, status, expect} · {action:"revert_batch", batch_id}
//   สิทธิ์: ดู = commission.view | commission.manage (ขอบเขต own = ของตัวเอง · สาขาจำกัด = เห็นเฉพาะสาขาตัวเอง) · ของตัวเอง = commission.self
//          แก้ = commission.manage + แบรนด์ของแผนอยู่ในสิทธิ์ (ACL sales.view ∩ ขอบเขตแบรนด์) · นำชีตไปใช้ = + sheet.apply + สิทธิ์แก้ไฟล์
//          กำไรขั้นต้น/ต้นทุน = report.cost ของแบรนด์นั้น (ไม่มี = ซ่อนตัวเลขกำไร)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { permAnyBrand } from "@/lib/sso/access";
import { visibleBranchIds } from "@/lib/sso/scope";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { costAccess } from "@/lib/server/cost-access";
import { asWorkbook, collabCtx, loadRow, needAccess } from "@/lib/server/sheet-collab";
import { PLAN_COLS, asPlan, branchTargets, canManageBrand, commissionCtx, computePlans, currentPlans, factsFor, loadPeople, namesFor } from "@/lib/server/commission";
import { goalMissing, goalMonths, goalSum } from "@/lib/commission/goals";
import { addDays, bkkMidnight, computePlan, projectFacts, type Facts, type Plan, type PlanResult } from "@/lib/commission/engine";
import { analyzeCommission, applicablePlans } from "@/lib/commission/sheet";
import { parseBinding, resolveTemplate } from "@/lib/sheets/templates";
import { withCompression } from "@/lib/server/with-compression";
import { overlapCheck } from "@/lib/server/commission-overlaps";
import { commissionBrands } from "@/lib/server/commission";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ERR: [string, string][] = [
  ["commission_version_conflict", "มีคนนำแผนนี้ไปใช้/แก้ไปก่อนแล้ว — เปิดชีตใหม่จากหน้าค่าคอมแล้วลองอีกครั้ง"], ["commission_plan_duplicate_code", "รหัสแผนซ้ำกันในชีต"],
  ["commission_owner_required", "ทุกแผนต้องมีผู้รับผิดชอบ"], ["commission_plan_not_found", "ไม่พบแผน"], ["commission_batch_reverted", "ชุดนี้ถูกย้อนไปแล้ว"], ["commission_batch_not_found", "ไม่พบการนำไปใช้ชุดนี้"],
  ["commission_invalid_status", "สถานะไม่ถูกต้อง"], ["violates check constraint", "ข้อมูลแผนไม่ครบ (รหัส/ชื่อ/วันที่/รายการ)"], ["actor_inactive", "บัญชีผู้ใช้ไม่ได้ใช้งาน"],
];
const friendly = (m: string) => ERR.find(([k]) => m.includes(k))?.[1] ?? m;

async function who(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) throw new PosError("ไม่มีสิทธิ์", 403);
  const can = (k: Parameters<typeof hasPerm>[2]) => (k.startsWith("commission.") ? permAnyBrand(profile.email, authz, k) : hasPerm(profile.email, authz, k));
  return { profile, authz, w: { email: profile.email, authz }, can, key: profile.email.toLowerCase(), name: profile.name || profile.email };
}
type Who = Awaited<ReturnType<typeof who>>;
const nowIso = () => new Date().toISOString();
const clampWindow = (p: Plan, from?: string | null, to?: string | null) => {
  const f = from && Date.parse(from) > Date.parse(p.starts_at) ? from : p.starts_at;
  const end = to && Date.parse(to) < Date.parse(p.ends_at) ? to : p.ends_at;
  const t = Date.parse(end) > Date.now() ? nowIso() : end;
  return { from: f, to: Date.parse(t) > Date.parse(f) ? t : f };
};
/** ตัดผลให้เห็นเฉพาะที่มีสิทธิ์: own = ของตัวเอง · สาขาจำกัด = หน่วย/คนในสาขาที่เห็น (ยอดรวมแผนซ่อน) */
function restrict(r: PlanResult, me: string, own: boolean, vb: string[] | null, cost: boolean): PlanResult & { restricted: boolean } {
  const lines = r.lines.map((l) => ({ ...l, units: l.units.map((u) => (cost ? u : { ...u, margin: null })) }));
  if (!own && vb === null) return { ...r, lines, restricted: false };
  const payouts = r.payouts.filter((p) => (own ? p.person === me : p.person === me || (p.branch != null && vb!.includes(p.branch))));
  const keep = new Set(payouts.map((p) => p.person));
  return {
    ...r, restricted: true, payouts, byPerson: r.byPerson.filter((x) => keep.has(x.person)), total: Math.round(payouts.reduce((a, p) => a + p.amount, 0) * 100) / 100, sales: 0, unassigned: 0,
    lines: lines.map((l) => ({ ...l, pool: 0, sales: 0, unitsSold: 0, unassigned: 0, paid: Math.round(payouts.filter((p) => p.line === l.key).reduce((a, p) => a + p.amount, 0) * 100) / 100,
      units: l.units.filter((u) => (own ? false : u.branch != null && vb!.includes(u.branch))) })),
  };
}
/** กำไรขั้นต้นซ่อนเมื่อไม่มีสิทธิ์ต้นทุน — แผนที่วัดจากกำไร แสดงเป็น % ของเป้าเท่านั้น */
function hideMargin(r: PlanResult, plan: Plan, cost: boolean): PlanResult {
  if (cost) return r;
  return { ...r, lines: r.lines.map((l) => { const pl = plan.lines.find((x) => x.key === l.key); const m = pl?.metric === "margin"; return { ...l, units: l.units.map((u) => ({ ...u, margin: null, ...(m ? { value: NaN, next: null, gap: null, target: null } : {}) })) }; }) };
}
const jsonSafe = (x: unknown) => JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === "number" && !Number.isFinite(v) ? null : v)));

async function sheetAnalysis(sb: ReturnType<typeof supabaseAdmin>, req: NextRequest, u: Who, id: string, want: "view" | "edit") {
  const c = await collabCtx(req, sb);
  const row = await loadRow(sb, id, true);
  needAccess(c, row, want);
  const b = parseBinding(row.template), t = resolveTemplate(b);
  if (!b || !t || t.id !== "commission") throw new PosError("ไฟล์นี้ไม่ได้ผูกแม่แบบแผนค่าคอม");
  const wb = asWorkbook(row.data);
  const ctx = await commissionCtx(sb, u.w, { wb, t, b });
  const a = analyzeCommission(wb, t, b, ctx);
  return { row, a, ctx, c };
}

export const GET = withCompression(getHandler);
async function getHandler(req: NextRequest) {
  try {
    const u = await who(req);
    const view = req.nextUrl.searchParams.get("view") ?? "list";
    const canView = u.can("commission.view") || u.can("commission.manage"), canSelf = u.can("commission.self");
    if (!canView && !(canSelf && view === "mine")) throw new PosError("ไม่มีสิทธิ์ดูค่าคอม", 403);
    const sb = supabaseAdmin();
    if (view === "goals") return reply(await branchGoals(sb, u, req.nextUrl.searchParams));
    // ถามขนานรอบเดียว: ขอบเขตสาขา · สิทธิ์ต้นทุน · คน+สาขา (จำต่อคำขอ) · แผนปัจจุบันตามสิทธิ์แบรนด์
    const code0 = String(req.nextUrl.searchParams.get("code") ?? "").trim();
    const [vb, cost, pe, plansSeen] = await Promise.all([visibleBranchIds(u.authz), costAccess(u.w), loadPeople(sb, u.w),
      view === "mine" ? currentPlans(sb, null) : view === "plan" ? currentPlans(sb, u.w, { code: code0 }) : currentPlans(sb, u.w)]);
    const own = u.authz.data_scope === "own" && !u.authz.isSuperadmin;
    const meKey = u.authz.employee_id ? pe.empKey.get(u.authz.employee_id) ?? u.key : u.key;
    const perms = { view: canView, manage: u.can("commission.manage"), self: canSelf, apply: u.can("commission.manage") && u.can("sheet.apply"), cost: cost.any, own, restricted: own || vb !== null };

    if (view === "mine") {
      const plans = plansSeen.filter((p) => p.status === "active" && Date.parse(p.starts_at) <= Date.now() && Date.parse(p.ends_at) > Date.now() - 35 * 86400000);
      const { results } = await computePlans(sb, plans, { window: (p) => clampWindow(p), memo: u.w });
      const mine = plans.map((p) => { const r = results.get(p.code)!; const pay = r.payouts.filter((x) => x.person === meKey); return { code: p.code, name: p.name, starts_at: p.starts_at, ends_at: p.ends_at, amount: Math.round(pay.reduce((a, x) => a + x.amount, 0) * 100) / 100, payouts: pay }; }).filter((x) => x.payouts.length);
      return reply({ me: meKey, plans: mine, total: Math.round(mine.reduce((a, x) => a + x.amount, 0) * 100) / 100, generated_at: nowIso() });
    }

    if (view === "plan") {
      const cur = plansSeen[0];
      if (!cur) throw new PosError("ไม่พบแผน หรือแผนอยู่นอกแบรนด์ที่คุณเห็น", 404);
      const win = clampWindow(cur, req.nextUrl.searchParams.get("from"), req.nextUrl.searchParams.get("to"));
      const names = namesFor(pe);
      // ยอดขายทั้งแบรนด์ (ไม่มีเงื่อนไข) คู่กับยอดที่เข้าเงื่อนไข — ใช้เทียบในมุมมองรายคน/รายสาขา
      const allPlan: Plan = { ...cur, code: "__ALL", lines: [{ ...cur.lines[0], key: "all", name: "all", scope: "brand", brand_id: cur.brand_id, category_id: null, product_ids: [], branch_ids: [], min_price: null, no_discount: false, deduct_returns: true, channel: "all", new_cust: false }] };
      const refIds = { cats: [...new Set(cur.lines.map((l) => l.category_id).filter(Boolean))] as string[], prods: [...new Set(cur.lines.flatMap((l) => l.product_ids))], brs: [...new Set([...cur.branch_ids, ...cur.lines.flatMap((l) => l.branch_ids)])] };
      // ถามขนานรอบเดียว: รุ่น · ชุดนำไปใช้ · ยอด · ชื่ออ้างอิง · ชีตต้นทาง · สิทธิ์แก้แบรนด์นี้
      const [versions, batches, facts, cats, prods, brs, brand, sheetRow, manageThis] = await Promise.all([
        sb.from("pos_commission_plans").select(PLAN_COLS).eq("code", cur.code).order("version", { ascending: false }).limit(100),
        sb.from("pos_commission_apply_batches").select("id,sheet_id,sheet_version,by_name,reason,at,items,reverted_at,reverted_by_name").order("at", { ascending: false }).limit(200),
        factsFor(sb, [{ plan: cur, window: win }, { plan: allPlan, window: win }]),
        refIds.cats.length ? sb.from("categories").select("id,name_th").in("id", refIds.cats) : Promise.resolve({ data: [] }),
        refIds.prods.length ? sb.from("products").select("id,sku,name_th").in("id", refIds.prods.slice(0, 500)) : Promise.resolve({ data: [] }),
        refIds.brs.length ? sb.from("branches").select("id,code,name,name_th").in("id", refIds.brs) : Promise.resolve({ data: [] }),
        cur.brand_id ? sb.from("brands").select("id,name").eq("id", cur.brand_id).maybeSingle() : Promise.resolve({ data: null }),
        cur.source_sheet_id ? sb.from("app_sheets").select("title").eq("id", cur.source_sheet_id).maybeSingle() : Promise.resolve({ data: null }),
        canManageBrand(u.w, cur.brand_id),
      ]);
      const costOk = cost.ok(cur.brand_id);
      const res = computePlan(cur, facts, { staff: pe.staff, ...names });
      // คาดการณ์สิ้นรอบ (รอบที่ยังไม่จบ)
      const total = Date.parse(cur.ends_at) - Date.parse(cur.starts_at), gone = Date.parse(win.to) - Date.parse(cur.starts_at);
      const ongoing = Date.parse(cur.ends_at) > Date.now() && gone > 86400000;
      const proj = ongoing ? computePlan(cur, projectFacts(facts, total / gone), { staff: pe.staff, ...names }) : null;
      const out = restrict(hideMargin(res, cur, costOk), meKey, own, vb, costOk);
      const breakdown = buildBreakdown(cur, facts, res, proj, names, meKey, own, vb);
      const projOut = proj ? restrict(hideMargin(proj, cur, costOk), meKey, own, vb, costOk) : null;
      const vers = (versions.data ?? []).map((x) => asPlan(x as Record<string, unknown>)).map((v) => ({ version: v.version, is_current: v.is_current, status: v.status, name: v.name, created_at: v.created_at, created_by_name: v.created_by_name, change_reason: v.change_reason, source_sheet_id: v.source_sheet_id, source_sheet_version: v.source_sheet_version, batch_id: v.batch_id, lines: v.lines.length, splits: v.splits.length, starts_at: v.starts_at, ends_at: v.ends_at, owner_name: v.owner_name }));
      const myBatches = (batches.data ?? []).filter((b) => ((b.items as { code: string }[]) ?? []).some((i) => i.code === cur.code));
      const sheetTitle = ((sheetRow.data as { title?: string } | null)?.title as string | undefined) ?? null;
      return reply(jsonSafe({
        breakdown,
        source: { sheet_id: cur.source_sheet_id, sheet_title: sheetTitle, sheet_version: cur.source_sheet_version, by: cur.created_by_name, at: cur.created_at, version: cur.version, reason: cur.change_reason },
        plan: cur, brand: brand.data ?? null, window: win, ongoing, result: out, projection: projOut, versions: vers, batches: myBatches, perms: { ...perms, cost: costOk, manage_this: manageThis },
        refs: { categories: cats.data ?? [], products: prods.data ?? [], branches: brs.data ?? [] }, generated_at: nowIso(),
      }));
    }

    // รายการแผน + สรุปถึงวันนี้
    const plans = plansSeen;
    const live = plans.filter((p) => p.status !== "cancelled").slice(0, 60);
    // ที่มาของตัวเลข: ชีตต้นทางของรุ่นปัจจุบัน (ชื่อไฟล์ · ผู้นำไปใช้ · เวลา · รุ่น) — ถามขนานกับยอด
    const sids = [...new Set(plans.map((p) => p.source_sheet_id).filter(Boolean))] as string[];
    const [{ results }, bn, stR, legacy] = await Promise.all([
      computePlans(sb, live, { window: (p) => clampWindow(p), memo: u.w }),
      sb.from("brands").select("id,name").limit(2000),
      sids.length ? sb.from("app_sheets").select("id,title").in("id", sids) : Promise.resolve({ data: [] as { id: string; title: string }[] }),
      sb.from("pos_commission_rules").select("id", { count: "exact", head: true }).neq("status", "cancelled"),
    ]);
    const bName = new Map((bn.data ?? []).map((b) => [String(b.id), String(b.name)]));
    const st = stR.data ?? [];
    const sTitle = new Map(st.map((x) => [String(x.id), String(x.title)]));
    const rows = plans.map((p) => {
      const r0 = results.get(p.code);
      const r = r0 ? restrict(hideMargin(r0, p, cost.ok(p.brand_id)), meKey, own, vb, cost.ok(p.brand_id)) : null;
      const units = r ? r.lines.flatMap((l) => l.units) : [];
      const withTarget = units.filter((x) => x.target && Number.isFinite(x.value));
      return { code: p.code, version: p.version, name: p.name, brand_id: p.brand_id, brand: p.brand_id ? bName.get(p.brand_id) ?? null : null, period_type: p.period_type, starts_at: p.starts_at, ends_at: p.ends_at, status: p.status,
        owner_key: p.owner_key, owner_name: p.owner_name, approvers: p.approvers, lines: p.lines.length, splits: p.splits.length, created_at: p.created_at, created_by_name: p.created_by_name,
        source_sheet_id: p.source_sheet_id, source: { sheet_id: p.source_sheet_id, sheet_title: p.source_sheet_id ? sTitle.get(p.source_sheet_id) ?? null : null, sheet_version: p.source_sheet_version, by: p.created_by_name, at: p.created_at, version: p.version, reason: p.change_reason }, total: r?.total ?? 0, sales: r?.sales ?? 0, people: r?.byPerson.length ?? 0, unassigned: r?.unassigned ?? 0, restricted: r?.restricted ?? false,
        progress: withTarget.length ? Math.round((withTarget.reduce((a, x) => a + Math.min(1.5, x.value / (x.target as number)), 0) / withTarget.length) * 1000) / 10 : null,
        reached: units.filter((x) => x.reached).length, units: units.length };
    });
    return reply(jsonSafe({ plans: rows, perms, legacy_rules: legacy.count ?? 0, generated_at: nowIso() }));
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ผิดพลาด" }, e instanceof PosError ? e.status : 503);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const u = await who(req);
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const sb = supabaseAdmin();
    if (!u.can("commission.manage")) throw new PosError("ไม่มีสิทธิ์ตั้งค่าคอม (commission.manage)", 403);
    const actor = u.authz.employee_id ?? null;

    if (b.action === "check_sheet" || b.action === "apply_sheet") {
      if (b.action === "apply_sheet" && !u.can("sheet.apply")) throw new PosError("ไม่มีสิทธิ์นำชีตไปใช้กับระบบ (sheet.apply)", 403);
      const { row, a, ctx, c } = await sheetAnalysis(sb, req, u, String(b.id ?? ""), b.action === "apply_sheet" ? "edit" : "view");
      const ok = applicablePlans(a);
      const errors = a.issues.filter((i) => i.level === "error"), warnings = a.issues.filter((i) => i.level === "warn");
      const brandName = new Map(ctx.brands.map((x) => [x.id, x.name]));
      const exBy = new Map(ctx.existing.map((e) => [e.code.toUpperCase(), e]));
      if (b.action === "check_sheet") {
        const { data: hashes } = ok.length ? await sb.from("pos_commission_plans").select("code,content_hash").eq("is_current", true).in("code", ok.map((p) => p.code)) : { data: [] };
        const hashOf = new Map((hashes ?? []).map((h) => [String(h.code).toUpperCase(), String(h.content_hash)]));
        const sameOf = await Promise.all(ok.map(async (p) => { const h = hashOf.get(p.code.toUpperCase()); if (!h) return false; const r = await sb.rpc("pos_commission_plan_hash", { p: payloadOf(p) }); return r.data === h; }));
        // จ่ายซ้ำ/ซ้อนกับแผนอื่น/กฎเดิม — แสดงก่อน และต้องยืนยันตอนนำไปใช้
        const ov = await overlapCheck(sb, ok, await commissionBrands(u.w));
        return reply({ overlaps: ov.all.filter((o) => o.kind !== "brand_plus_sku"), needs_ack: ov.needAck.map((o) => o.id), plans: ok.map((p, i) => ({ code: p.code, name: p.name, action: !exBy.has(p.code.toUpperCase()) ? "create" : sameOf[i] ? "same" : "update", from_version: exBy.get(p.code.toUpperCase())?.version ?? null, brand: p.brand_id ? brandName.get(p.brand_id) ?? null : null, owner: p.owner_name, lines: p.lines.length, splits: p.splits.length })),
          errors: errors.length, warnings: warnings.length, messages: errors.slice(0, 20).map((i) => ({ level: i.level, text: `${i.sheet}!${i.cell}: ${i.msg.th}` })) });
      }
      if (errors.length) throw new PosError(`ชีตยังมีข้อผิด ${errors.length} จุด เช่น ${errors[0].sheet}!${errors[0].cell}: ${errors[0].msg.th}`, 422);
      if (!ok.length) throw new PosError("ไม่มีแผนที่สมบูรณ์ในชีต", 422);
      for (const p of ok) if (!(await canManageBrand(u.w, p.brand_id))) throw new PosError(`แผน ${p.code}: แบรนด์อยู่นอกสิทธิ์ของคุณ`, 403);
      for (const p of ok) { const ex = exBy.get(p.code.toUpperCase()); if (ex && ex.brand_id && !(await canManageBrand(u.w, ex.brand_id))) throw new PosError(`แผน ${p.code} เดิมเป็นของแบรนด์นอกสิทธิ์ของคุณ`, 403); }
      const reason = String(b.reason ?? "").trim().slice(0, 300);
      if (reason.length < 3) throw new PosError("กรุณาใส่เหตุผลของการเปลี่ยน");
      // ตรวจจ่ายซ้ำซ้ำที่เซิร์ฟเวอร์: มีรายการที่ต้องยืนยัน แต่ไม่ได้ติ๊ก “ยืนยันว่าจ่ายซ้ำได้ตามตั้งใจ” (หรือ “ให้แผนนี้แทนที่”) = ไม่ให้นำไปใช้
      const ovc = await overlapCheck(sb, ok, await commissionBrands(u.w));
      const exclusive = b.exclusive === true;
      if (ovc.needAck.length && b.ack_overlap !== true && !exclusive) return reply({ error: `มีค่าคอมที่อาจจ่ายซ้ำ ${ovc.needAck.length} จุด — ต้องยืนยันก่อนนำไปใช้`, needs_ack: true, overlaps: ovc.needAck }, 409);
      const { data, error } = await sb.rpc("pos_commission_apply", { p_actor: actor, p_actor_key: c.key, p_actor_name: c.name, p_sheet: row.id, p_sheet_version: row.version, p_plans: ok.map(payloadOf), p_reason: reason });
      if (error) throw new PosError(friendly(error.message), 409);
      const res = data as { batch_id: string | null; items: { code: string; name: string; from_version: number | null; to_version: number }[]; unchanged: string[] };
      // ประวัติชีต: applied + บันทึกการนำไปใช้ (ต้องมี 0153 ที่ขยาย CHECK ของ app_sheet_apply_log — ไม่มีก็ไม่ทำให้การนำไปใช้ล้ม)
      if (res.batch_id) {
        // ให้แผนนี้แทนที่: ปิดรอบแผนเดิมที่ซ้อน (รุ่นใหม่ · ย้อนได้) — เฉพาะแผนของแบรนด์ที่ผู้ใช้ตั้งค่าได้
        const closed: string[] = [];
        if (exclusive) {
          const mine = new Set(ok.map((p) => p.code.toUpperCase()));
          const victims = [...new Set(ovc.needAck.flatMap((o) => o.plans).filter((c) => !mine.has(c.toUpperCase())))];
          for (const code of victims) {
            const v = (await currentPlans(sb, null, { code }))[0];
            if (!v || v.status !== "active" || !(await canManageBrand(u.w, v.brand_id))) continue;
            const r = await sb.rpc("pos_commission_restore", { p_code: v.code, p_version: null, p_expect: v.version, p_status: "closed", p_actor: actor, p_actor_key: c.key, p_actor_name: c.name, p_reason: `ปิดเพราะแผนใหม่แทนที่ (ชีต ${row.title.slice(0, 60)})` });
            if (!r.error) closed.push(v.code);
          }
        }
        const detail = { template: "commission", batch_id: res.batch_id, plans: res.items.length, unchanged: res.unchanged.length, reason,
          ...(ovc.needAck.length ? { ack_overlap: b.ack_overlap === true, exclusive, overlaps: ovc.needAck.map((o) => ({ id: o.id, kind: o.kind, plans: o.plans, amount: o.amount })), closed } : {}) };
        await Promise.all([
          sb.from("app_sheet_events").insert({ sheet_id: row.id, kind: "applied", actor_key: c.key, actor_name: c.name, detail }),
          sb.from("audit_logs").insert({ action: "sheet_apply", actor_id: actor, actor_name: c.name, ref_table: "app_sheets", ref_id: row.id, ref_no: row.title.slice(0, 80), after_data: detail }),
          sb.from("app_sheet_apply_log").insert({ sheet_id: row.id, template: "commission", batch_id: res.batch_id, sheet_version: row.version, sheet_name: a.sheets.plan, rows_applied: res.items.length,
            items: res.items.map((x) => ({ sku: x.code, name: x.name, field: "plan_version", old: x.from_version, new: x.to_version })), summary: detail, by_key: c.key, by_name: c.name }),
        ]).catch(() => undefined);
      }
      return reply(res);
    }

    const code = String(b.code ?? "").trim();
    if (b.action === "restore" || b.action === "set_status") {
      const cur = (await currentPlans(sb, u.w, { code }))[0];
      if (!cur) throw new PosError("ไม่พบแผน", 404);
      if (!(await canManageBrand(u.w, cur.brand_id))) throw new PosError("แผนนี้อยู่นอกแบรนด์ที่คุณดูแล", 403);
      const status = b.action === "set_status" ? String(b.status ?? "") : null;
      if (status && !["draft", "active", "closed", "cancelled"].includes(status)) throw new PosError("สถานะไม่ถูกต้อง");
      const version = b.action === "restore" ? Number(b.version) : null;
      if (b.action === "restore") {
        const src = await sb.from("pos_commission_plans").select("brand_id").eq("code", cur.code).eq("version", version).maybeSingle();
        if (!src.data) throw new PosError("ไม่พบรุ่นนี้", 404);
        if (!(await canManageBrand(u.w, (src.data.brand_id as string | null) ?? null))) throw new PosError("รุ่นนี้เป็นแบรนด์นอกสิทธิ์ของคุณ", 403);
      }
      // แหล่งตัวเลขเดียวต่อแบรนด์: เปิดใช้งานแล้วต้องไม่ทับแผนใช้งานอื่น (แบรนด์ + ช่วง + ขอบเขตสินค้า)
      const target = version != null ? asPlan(((await sb.from("pos_commission_plans").select(PLAN_COLS).eq("code", cur.code).eq("version", version).single()).data ?? {}) as Record<string, unknown>) : cur;
      // จ่ายซ้ำ/ซ้อน (แผนแบรนด์อื่น · กฎเดิม · แผนที่ปิดรอบแล้ว) → ต้องยืนยัน
      if ((status ?? target.status) === "active") {
        const ovc = await overlapCheck(sb, [{ ...target, code: cur.code, status: "active" }], await commissionBrands(u.w));
        if (ovc.needAck.length && b.ack_overlap !== true) return reply({ error: `มีค่าคอมที่อาจจ่ายซ้ำ ${ovc.needAck.length} จุด — ต้องยืนยันก่อน`, needs_ack: true, overlaps: ovc.needAck }, 409);
      }
      if ((status ?? target.status) === "active") {
        const others = (await currentPlans(sb, null, { brand: target.brand_id ?? undefined })).filter((o) => o.code !== cur.code && o.status === "active" && Date.parse(o.starts_at) < Date.parse(target.ends_at) && Date.parse(target.starts_at) < Date.parse(o.ends_at));
        const ov = (a: Plan["lines"][number], b2: Plan["lines"][number]) => a.scope === "brand" || b2.scope === "brand" || a.scope !== b2.scope || (a.scope === "category" ? a.category_id === b2.category_id : a.product_ids.some((x) => b2.product_ids.includes(x)));
        const hit = others.find((o) => target.lines.some((a) => o.lines.some((b2) => ov(a, b2))));
        if (hit) throw new PosError(`เปิดใช้งานไม่ได้ — ทับกับแผนใช้งาน ${hit.code} (${hit.name}) ของแบรนด์/ช่วง/สินค้าเดียวกัน (แบรนด์หนึ่งมีแผนใช้งานได้ชุดเดียวต่อรอบ)`, 409);
      }
      const { data, error } = await sb.rpc("pos_commission_restore", { p_code: cur.code, p_version: version, p_expect: Number(b.expect) || null, p_status: status, p_actor: actor, p_actor_key: u.key, p_actor_name: u.name, p_reason: typeof b.reason === "string" && b.reason.trim() ? b.reason.trim().slice(0, 300) : null });
      if (error) throw new PosError(friendly(error.message), 409);
      // ยืนยันจ่ายซ้ำ → บันทึกในประวัติระบบ (ใคร · เมื่อไร · แผนไหน)
      if (b.ack_overlap === true) await sb.from("audit_logs").insert({ action: "commission_overlap_ack", actor_id: actor, actor_name: u.name, ref_table: "pos_commission_plans", ref_no: cur.code, after_data: { action: b.action, status, version } }).then(() => undefined, () => undefined);
      return reply(data);
    }
    if (b.action === "revert_batch") {
      const id = String(b.batch_id ?? "");
      if (!UUID.test(id)) throw new PosError("ไม่พบการนำไปใช้ชุดนี้", 404);
      const bt = await sb.from("pos_commission_apply_batches").select("items").eq("id", id).maybeSingle();
      if (!bt.data) throw new PosError("ไม่พบการนำไปใช้ชุดนี้", 404);
      const codes = ((bt.data.items as { code: string }[]) ?? []).map((x) => x.code);
      const rows = codes.length ? (await sb.from("pos_commission_plans").select("code,brand_id").in("code", codes).eq("is_current", true)).data ?? [] : [];
      for (const r of rows) if (!(await canManageBrand(u.w, (r.brand_id as string | null) ?? null))) throw new PosError(`แผน ${r.code} อยู่นอกแบรนด์ที่คุณดูแล`, 403);
      const { data, error } = await sb.rpc("pos_commission_revert_batch", { p_batch: id, p_actor: actor, p_actor_key: u.key, p_actor_name: u.name });
      if (error) throw new PosError(friendly(error.message), 409);
      await sb.from("app_sheet_apply_log").update({ reverted_by: u.key, reverted_by_name: u.name, reverted_at: nowIso(), revert_result: data }).eq("template", "commission").eq("batch_id", id).then(() => undefined, () => undefined);
      return reply(data);
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ผิดพลาด" }, e instanceof PosError ? e.status : 503);
  }
}

/** เป้ายอดขายของสาขาที่ขายแบรนด์นั้น ในช่วงของแผน · เฉพาะแบรนด์ที่เห็นค่าคอม + สาขาที่เห็น */
async function branchGoals(sb: ReturnType<typeof supabaseAdmin>, u: Who, q: URLSearchParams) {
  const from = String(q.get("from") ?? ""), to = String(q.get("to") ?? ""), brand = String(q.get("brand") ?? "").trim(), D = /^20\d{2}-\d{2}-\d{2}$/;
  if (!D.test(from) || !D.test(to) || !brand) throw new PosError("ต้องระบุแบรนด์และช่วงวันที่");
  const months = goalMonths(bkkMidnight(from), bkkMidnight(addDays(to, 1)));
  if (!months.length || months.length > 24) throw new PosError("ช่วงวันที่ไม่ถูกต้อง");
  if (u.authz.data_scope === "own" && !u.authz.isSuperadmin) return { ready: true, months: months.map((m) => m.month), rows: [] };
  const br = UUID.test(brand) ? await sb.from("brands").select("id,name").eq("id", brand).maybeSingle() : await sb.from("brands").select("id,name").ilike("name", brand.replace(/[%_\\]/g, (m) => `\\${m}`)).limit(1).maybeSingle();
  const seen = await commissionBrands(u.w);
  if (!br.data || (seen !== null && !seen.includes(String(br.data.id)))) throw new PosError("แบรนด์นี้อยู่นอกสิทธิ์ของคุณ", 403);
  const id = String(br.data.id);
  const [vb, B, X, by] = await Promise.all([visibleBranchIds(u.authz), sb.from("branches").select("id,code,name,name_th,brand_id").eq("is_active", true).neq("branch_type", "warehouse").order("code").limit(2000), sb.from("branch_brands").select("branch_id,brand_id").limit(20000), branchTargets(sb, months.map((m) => m.month))]);
  if (B.error || X.error) throw new PosError("อ่านสาขาไม่สำเร็จ", 503);
  if (!by) return { ready: false, months: [], rows: [] };
  const sells = new Map<string, Set<string>>();
  for (const b of B.data ?? []) sells.set(String(b.id), new Set(b.brand_id ? [String(b.brand_id)] : []));
  for (const x of X.data ?? []) sells.get(String(x.branch_id))?.add(String(x.brand_id));
  return { ready: true, brand: br.data, months: months.map((m) => m.month), partial: months.some((m) => m.days < m.of),
    rows: (B.data ?? []).filter((b) => sells.get(String(b.id))!.has(id) && (vb === null || vb.includes(String(b.id)))).map((b) => ({ branch_id: b.id, code: b.code, name: b.name_th || b.name, brands: sells.get(String(b.id))!.size, target: goalSum(months, by[String(b.id)]), missing: goalMissing(months, by[String(b.id)]) })) };
}

/** แผนจากชีต → พารามิเตอร์ pos_commission_apply */
function payloadOf(p: ReturnType<typeof applicablePlans>[number]) {
  return { code: p.code, expect_version: p.expect_version, name: p.name, brand_id: p.brand_id, period_type: p.period_type, starts_at: p.starts_at, ends_at: p.ends_at, status: p.status,
    owner_key: p.owner_key, owner_name: p.owner_name, approvers: p.approvers, branch_ids: p.branch_ids, include_legacy: p.include_legacy, lines: p.lines, splits: p.splits, note: p.note ?? null };
}

/** มุมมองเจาะ: รายคน / รายสาขา — ยอดทั้งแบรนด์ · ยอดเข้าเงื่อนไข · เป้า/ขั้นรายรายการ · ค่าคอมถึงวันนี้/คาดการณ์ · บทบาท (ตัดตามขอบเขตสิทธิ์) */
function buildBreakdown(plan: Plan, facts: Facts, res: PlanResult, proj: PlanResult | null, names: { sellerName: (k: string, f?: string | null) => string; sellerPerson: (k: string) => string; branchName: (id: string | null) => string }, me: string, own: boolean, vb: string[] | null) {
  const qual = facts.rows.filter((r) => r.line.startsWith(`${plan.code}|`)), all = facts.rows.filter((r) => r.line.startsWith("__ALL|"));
  type P = { person: string; name: string; branches: Set<string>; sales_all: number; sales: number; units: number; bills: number; legacy: number; commission: number; projected: number; roles: Set<string>; lines: { line: string; name: string; value: number; target: number | null; pct: number | null; tier: number; rate: number | null; gap: number | null }[] };
  const ppl = new Map<string, P>();
  const getP = (k: string, n: string) => { let o = ppl.get(k); if (!o) { o = { person: k, name: n, branches: new Set(), sales_all: 0, sales: 0, units: 0, bills: 0, legacy: 0, commission: 0, projected: 0, roles: new Set(), lines: [] }; ppl.set(k, o); } return o; };
  type B = { branch: string | null; name: string; sales_all: number; sales: number; units: number; bills: number; commission: number; projected: number; people: Set<string>; lines: { line: string; name: string; value: number; target: number | null; pct: number | null; tier: number; rate: number | null; gap: number | null }[] };
  const brs = new Map<string, B>();
  const getB = (b: string | null) => { const k = b ?? ""; let o = brs.get(k); if (!o) { o = { branch: b, name: names.branchName(b), sales_all: 0, sales: 0, units: 0, bills: 0, commission: 0, projected: 0, people: new Set(), lines: [] }; brs.set(k, o); } return o; };
  for (const r of all) { const k = names.sellerPerson(r.seller); getP(k, names.sellerName(r.seller, r.name)).sales_all += r.sales; getP(k, "").branches.add(names.branchName(r.branch)); getB(r.branch).sales_all += r.sales; }
  for (const r of qual) { const k = names.sellerPerson(r.seller); const p = getP(k, names.sellerName(r.seller, r.name)); p.sales += r.sales; p.units += r.units; p.bills += r.bills; p.legacy += r.legacy; const b = getB(r.branch); b.sales += r.sales; b.units += r.units; b.bills += r.bills; b.people.add(k); }
  // ค่าคอมต่อสาขา: payout ที่ระบุสาขา + payout รายคน (ไม่ระบุสาขา) แบ่งตามสัดส่วนยอดของคนนั้นในแต่ละสาขา
  const share = (person: string) => { const rows = qual.filter((r) => names.sellerPerson(r.seller) === person); const t = rows.reduce((a, r) => a + r.sales, 0); return rows.map((r) => ({ b: r.branch, w: t ? r.sales / t : 1 / rows.length })); };
  const addPay = (list: PlanResult["payouts"], field: "commission" | "projected") => {
    for (const x of list) {
      const p = getP(x.person, x.name); p[field] += x.amount; if (field === "commission") p.roles.add(x.role);
      if (x.branch != null) getB(x.branch)[field] += x.amount;
      else { const sh = share(x.person); if (sh.length) for (const s of sh) getB(s.b)[field] += x.amount * s.w; else getB(null)[field] += x.amount; }
    }
  };
  addPay(res.payouts, "commission"); if (proj) addPay(proj.payouts, "projected");
  for (const l of res.lines) for (const u of l.units) {
    const ln = plan.lines.find((x) => x.key === l.key); const v = { line: l.key, name: l.name, value: u.value, target: u.target, pct: u.pct, tier: u.tier, rate: u.rate, gap: u.gap };
    if (ln?.metric === "margin") { v.value = NaN; v.gap = null; }
    if (u.seller) getP(names.sellerPerson(u.seller), u.label).lines.push(v); else if (u.unit.startsWith("b:")) getB(u.branch).lines.push(v);
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  let people = [...ppl.values()].filter((p) => p.sales || p.commission || p.sales_all);
  let branches = [...brs.values()].filter((b) => b.sales || b.commission || b.sales_all);
  if (own) { people = people.filter((p) => p.person === me); branches = []; }
  else if (vb !== null) { branches = branches.filter((b) => b.branch != null && vb.includes(b.branch)); const ok = new Set(branches.flatMap((b) => [...b.people])); people = people.filter((p) => p.person === me || ok.has(p.person)); }
  return {
    people: people.map((p) => ({ ...p, branches: [...p.branches], roles: [...p.roles], sales_all: r2(p.sales_all), sales: r2(p.sales), legacy: r2(p.legacy), commission: r2(p.commission), projected: r2(p.projected) })).sort((a, z) => z.commission - a.commission || z.sales - a.sales),
    branches: branches.map((b) => ({ ...b, people: b.people.size, sales_all: r2(b.sales_all), sales: r2(b.sales), commission: r2(b.commission), projected: r2(b.projected) })).sort((a, z) => z.sales - a.sales),
  };
}
