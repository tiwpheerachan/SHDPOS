// /api/forms/assign — มอบงานสาขาเป็นรายคน (0184)
//   GET  ?from=&to=     งานทั่วไปบนตาราง + รายชื่อคนที่มอบงานได้ + หมวดสินค้า       (สิทธิ์ดูตารางงานสาขา)
//   POST {action:"assign", cells:[{branch_id, day}], tasks:[แบบฟอร์ม | นับสต๊อก | งานทั่วไป]}   หลายช่อง × หลายงานในครั้งเดียว
//        แบบฟอร์มและงานทั่วไป: form.plan · นับสต๊อก: inventory.count_plan · ส่งซ้ำไม่เบิ้ล (งานเดิมมีอยู่ = เพิ่มชื่อคนให้งานเดิม)
//   POST {action:"people", kind:"form"|"count", run_id, people:[id]}   เปลี่ยนคนทำของงานที่มีอยู่
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { bkkToday, dayNum } from "@/lib/count-schedule";
import { cleanAccess, mayFill } from "@/lib/form-access";
import { hasPerm } from "@/lib/sso/guard";
import { formsReady, must, needBranch, scopeIds, seesBranch, seesForm, storeCtx, type StoreCtx } from "@/lib/server/forms";
import { peopleReady, staffOf } from "@/lib/server/job-people";
import { loadTasks } from "@/lib/server/board-tasks";
import { mins, worksAt, type AssignCell, type AssignResult, type AssignTask, type SkipWhy, type StaffRow } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const rights = (c: StoreCtx) => ({ form: c.can.plan, task: c.can.plan, count: !!c.actor && hasPerm(c.email, c.authz, "inventory.count_plan") });

async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams;
    if (!c.can.manage && !c.can.plan && !c.can.review && !c.can.results) throw new PosError("ไม่มีสิทธิ์ดูตารางงานสาขา", 403);
    if (!(await peopleReady(sb))) return reply({ ready: false, tasks: [], people: [], categories: [], can: { form: false, count: false, task: false } });
    const from = sp.get("from") ?? "", to = sp.get("to") ?? "", ids = scopeIds(c);
    if (!DATE.test(from) || !DATE.test(to) || to < from || dayNum(to) - dayNum(from) > 92) throw new PosError("ช่วงวันที่ไม่ถูกต้อง");
    const [tasks, people, cats] = await Promise.all([loadTasks(sb, { branches: ids, from, to, manualOnly: true }), staffOf(sb, ids), sb.from("categories").select("id,name_th").eq("is_active", true).order("name_th").limit(500)]);
    return reply({ ready: true, tasks: tasks.filter((t) => t.status !== "cancelled" && (!t.own || t.people[0].by === c.actor)), people, categories: (must(cats, "อ่านหมวด") as { id: string; name_th: string }[]).map((x) => ({ id: x.id, name: x.name_th })), can: rights(c) });
  } catch (e) { return fail(e); }
}
export const GET = withCompression(getHandler);

function readTasks(raw: unknown): AssignTask[] {
  if (!Array.isArray(raw) || !raw.length) throw new PosError("เลือกงานอย่างน้อย 1 งาน");
  if (raw.length > 15) throw new PosError("เพิ่มได้ครั้งละไม่เกิน 15 งาน");
  return raw.map((x, i): AssignTask => {
    const t = object(x), n = `งานที่ ${i + 1}`, people = [...new Set(Array.isArray(t.people) ? t.people.map(String) : [])], start = String(t.start ?? ""), end = String(t.end ?? "");
    if (people.length > 30 || people.some((p) => !UUID.test(p))) throw new PosError(`${n}: รายชื่อคนทำไม่ถูกต้อง (ไม่เกิน 30 คน)`);
    if (!TIME.test(start) || !TIME.test(end) || mins(end) - mins(start) < 15) throw new PosError(`${n}: เวลาที่ต้องเสร็จต้องหลังเวลาเริ่มอย่างน้อย 15 นาที`);
    if (t.kind === "form") { if (!UUID.test(String(t.form_id))) throw new PosError(`${n}: เลือกแบบฟอร์ม`); return { kind: "form", form_id: String(t.form_id), people, start, end }; }
    if (t.kind === "count") {
      const count_kind = String(t.count_kind), scope_type = String(t.scope_type), scope_id = scope_type === "full" ? "" : String(t.scope_id ?? ""), title = text(t.title, 120);
      if (!["qty", "sn", "choose"].includes(count_kind) || !["full", "category", "brand"].includes(scope_type)) throw new PosError(`${n}: แบบนับไม่ถูกต้อง`);
      if (scope_id ? !UUID.test(scope_id) : scope_type !== "full") throw new PosError(`${n}: เลือกแบรนด์หรือหมวดที่จะนับ`);
      return { kind: "count", count_kind: count_kind as "qty", scope_type: scope_type as "full", scope_id, title: title.length >= 2 ? title : "นับสต๊อก", people, start, end };
    }
    if (t.kind === "task") {
      const title = text(t.title, 200), priority = String(t.priority ?? "normal");
      if (title.length < 2) throw new PosError(`${n}: ใส่ชื่องานอย่างน้อย 2 ตัวอักษร`);
      if (!people.length) throw new PosError(`${n}: งานทั่วไปต้องเลือกคนทำอย่างน้อย 1 คน`);
      if (!["low", "normal", "high", "urgent"].includes(priority)) throw new PosError(`${n}: ความสำคัญไม่ถูกต้อง`);
      return { kind: "task", title, description: text(t.description, 2000), priority: priority as "normal", people, start, end };
    }
    throw new PosError(`${n}: ไม่รู้จักชนิดงาน`);
  });
}
type FormRow = { id: string; name: string; brand_id: string | null; active: boolean; access?: unknown };
type PeopleRow = { kind: "form" | "count"; run: string; people: string[]; title: string };

/** คนที่เลือกทุกคนต้องทำงานในสาขาที่เลือกได้อย่างน้อยหนึ่งสาขา */
function checkPeople(ids: string[], staff: Map<string, StaffRow>, branches: string[]) {
  for (const id of ids) { const p = staff.get(id); if (!p || !branches.some((b) => worksAt(p, b))) throw new PosError(p ? `${p.name} ไม่ได้อยู่ในสาขาที่เลือก` : "มีคนที่เลือกไม่ได้ในสาขานี้ โหลดหน้าใหม่แล้วเลือกอีกครั้ง", 403); }
}

async function assign(sb: SupabaseClient, c: StoreCtx, b: Record<string, unknown>): Promise<AssignResult> {
  const can = rights(c), tasks = readTasks(b.tasks), today = bkkToday(), t0 = dayNum(today), nowMs = Date.now(), nowIso = new Date(nowMs).toISOString();
  const cells = [...new Map((Array.isArray(b.cells) ? b.cells : []).map((x) => { const o = object(x), v: AssignCell = { branch_id: String(o.branch_id), day: String(o.day) }; return [`${v.branch_id}|${v.day}`, v]; })).values()];
  if (!cells.length) throw new PosError("เลือกสาขาและวันอย่างน้อย 1 ช่อง");
  if (cells.length > 400 || cells.length * tasks.length > 1500) throw new PosError("เลือกพร้อมกันมากเกินไป แบ่งทำเป็นหลายครั้ง");
  for (const x of cells) {
    if (!UUID.test(x.branch_id)) throw new PosError("สาขาไม่ถูกต้อง"); needBranch(c, x.branch_id);
    if (!DATE.test(x.day) || Number.isNaN(dayNum(x.day)) || t0 - dayNum(x.day) > 31 || dayNum(x.day) - t0 > 60) throw new PosError("เลือกวันได้ย้อนหลังไม่เกิน 31 วัน และล่วงหน้าไม่เกิน 60 วัน");
  }
  if (tasks.some((t) => !can[t.kind])) throw new PosError(tasks.some((t) => t.kind === "count") && !can.count ? "ไม่มีสิทธิ์ตั้งตารางนับสต๊อก" : "ไม่มีสิทธิ์มอบงานสาขา", 403);

  // ตรวจทุกงานให้ผ่านก่อน แล้วค่อยเริ่มบันทึก
  const branches = [...new Set(cells.map((x) => x.branch_id))], formIds = [...new Set(tasks.flatMap((t) => (t.kind === "form" ? [t.form_id] : [])))];
  const [bb, F, all, B] = await Promise.all([branchBrandMap(branches), formIds.length ? sb.from("pos_forms").select("*").in("id", formIds) : Promise.resolve({ data: [], error: null }), staffOf(sb, branches), sb.from("branches").select("id").in("id", branches)]);
  if ((must(B, "ตรวจสาขา") as unknown[]).length !== branches.length) throw new PosError("มีสาขาที่ไม่พบในระบบ");
  const forms = new Map((must(F, "อ่านแบบฟอร์ม") as unknown as FormRow[]).map((f) => [f.id, f])), staff = new Map(all.map((p) => [p.id, p]));
  for (const t of tasks) {
    checkPeople(t.people, staff, branches);
    if (t.kind === "form") {
      const f = forms.get(t.form_id); if (!f || !seesForm(c, f.brand_id)) throw new PosError("ไม่พบแบบฟอร์ม", 404);
      if (!f.active) throw new PosError(`แบบฟอร์ม “${f.name}” ปิดใช้อยู่`);
      const a = cleanAccess(f.access); for (const id of t.people) { const p = staff.get(id)!; if (!mayFill(a, { id, role: p.role, manages: p.role === "owner" })) throw new PosError(`${p.name} กรอกแบบฟอร์ม “${f.name}” ไม่ได้ แบบฟอร์มนี้กำหนดคนกรอกไว้`); }
    }
    if (t.kind === "count" && t.scope_type === "brand" && c.brands !== null && !c.brands.includes(t.scope_id)) throw new PosError("แบรนด์ที่จะนับอยู่นอกขอบเขตของคุณ", 403);
    if (cells.some((x) => x.day === today) && Date.parse(`${today}T${t.end}:00+07:00`) <= nowMs + 5 * 60_000) throw new PosError(`เวลา ${t.end} ของวันนี้ผ่านไปแล้ว เลือกเวลาที่ต้องเสร็จใหม่`);
  }

  const skip = new Map<SkipWhy, number>(), miss = (w: SkipWhy) => skip.set(w, (skip.get(w) ?? 0) + 1), set: PeopleRow[] = [], days = [...new Set(cells.map((x) => x.day))].sort();
  const here = (ids: string[], branch: string) => ids.filter((id) => worksAt(staff.get(id)!, branch));
  let added = 0, joined = 0;
  const join = (kind: "form" | "count", run: string, branch: string, people: string[], title: string, isNew: boolean) => {
    const who = here(people, branch); if (isNew) added++; else if (who.length) joined++; else miss("exists");
    if (who.length) set.push({ kind, run, people: who, title });
  };
  for (const t of tasks) for (const day of days) {
    let ids = cells.filter((x) => x.day === day).map((x) => x.branch_id);
    const starts = `${day}T${t.start}:00+07:00`, due = `${day}T${t.end}:00+07:00`, past = day < today;
    if (past && t.kind !== "form") { ids.forEach(() => miss("past")); continue; } // นับสต๊อกและงานทั่วไปย้อนหลังไม่ได้
    if (t.kind === "form") {
      const f = forms.get(t.form_id)!;
      ids = ids.filter((x) => { const ok = !f.brand_id || !bb.map[x]?.length || bb.map[x].includes(f.brand_id); if (!ok) miss("brand"); return ok; }); if (!ids.length) continue;
      const old = new Map((must(await sb.from("pos_form_runs").select("id,branch_id").eq("form_id", f.id).eq("run_date", day).is("cancelled_at", null).in("branch_id", ids).order("starts_at", { ascending: false }), "ตรวจงานเดิม") as { id: string; branch_id: string }[]).map((r) => [r.branch_id, r.id])), add = ids.filter((x) => !old.has(x));
      for (const [br, run] of old) join("form", run, br, t.people, f.name, false);
      if (add.length) for (const r of must(await sb.from("pos_form_runs").insert(add.map((x) => ({ form_id: f.id, branch_id: x, run_date: day, starts_at: starts, due_at: past ? new Date(nowMs + 24 * 3600_000).toISOString() : due, created_by: c.actor }))).select("id,branch_id"), "ส่งงานให้สาขา") as { id: string; branch_id: string }[]) join("form", r.id, r.branch_id, t.people, f.name, true);
    } else if (t.kind === "count") {
      if (t.scope_type === "brand") { ids = ids.filter((x) => { const ok = !bb.map[x]?.length || bb.map[x].includes(t.scope_id); if (!ok) miss("brand"); return ok; }); if (!ids.length) continue; }
      const scope: Record<string, string> = t.scope_type === "full" ? {} : { [t.scope_type === "brand" ? "brand_id" : "category_id"]: t.scope_id };
      const runs = must(await sb.from("pos_count_runs").select("id,branch_id,plan_id,status").eq("run_date", day).in("branch_id", ids), "ตรวจรอบนับเดิม") as { id: string; branch_id: string; plan_id: string; status: string }[], live = runs.filter((r) => r.status !== "cancelled"), planIds = [...new Set(live.map((r) => r.plan_id))];
      const same = new Set((planIds.length ? (must(await sb.from("pos_count_plans").select("id,count_kind,scope_type,scope").in("id", planIds), "อ่านตารางนับ") as { id: string; count_kind: string; scope_type: string; scope: Record<string, string> }[]) : []).filter((p) => p.count_kind === t.count_kind && p.scope_type === t.scope_type && Object.values(p.scope ?? {}).join() === Object.values(scope).join()).map((p) => p.id));
      const old = new Map(live.filter((r) => same.has(r.plan_id)).map((r) => [r.branch_id, r.id])), add = ids.filter((x) => !old.has(x));
      for (const [br, run] of old) join("count", run, br, t.people, t.title, false);
      if (!add.length) continue;
      // รอบครั้งเดียว = ตารางนับที่เริ่มและจบวันเดียวกัน (ใช้ขั้นตอนนับและอนุมัติเดิมทั้งหมด)
      const pl = must(await sb.from("pos_count_plans").insert({ name: t.title, branch_ids: add, count_kind: t.count_kind, scope_type: t.scope_type, scope, mode: "cutoff", blind: true, thr: { qty: 0, pct: 0, value: 0, recount_other: true }, freq: "daily", every: 1, start_date: day, end_date: day, start_time: t.start, window_min: mins(t.end) - mins(t.start), created_by: c.actor, updated_by: c.actor }).select("id").single(), "ตั้งรอบนับ") as { id: string };
      const g = await sb.rpc("pos_count_generate", { p_from: day, p_to: day }); if (g.error) throw new PosError("สร้างรอบนับไม่สำเร็จ ลองอีกครั้ง", 503);
      for (const r of must(await sb.from("pos_count_runs").select("id,branch_id").eq("plan_id", pl.id).eq("run_date", day), "อ่านรอบนับ") as { id: string; branch_id: string }[]) join("count", r.id, r.branch_id, t.people, t.title, true);
    } else {
      const old = new Set((must(await sb.from("pos_work_items").select("branch_id,assigned_to").eq("source_kind", "manual").eq("title", t.title).eq("due_at", due).neq("status", "cancelled").in("branch_id", ids), "ตรวจงานเดิม") as { branch_id: string; assigned_to: string }[]).map((x) => `${x.branch_id}|${x.assigned_to}`)), rows: Record<string, unknown>[] = [];
      for (const br of ids) { const who = here(t.people, br); if (!who.length) miss("no_person"); for (const p of who) if (old.has(`${br}|${p}`)) miss("exists"); else rows.push({ id: crypto.randomUUID(), branch_id: br, created_by: c.actor, assigned_to: p, title: t.title, description: t.description, priority: t.priority, due_at: due, source_kind: "manual" }); }
      if (!rows.length) continue;
      must(await sb.from("pos_work_items").insert(rows).select("id"), "สร้างงาน"); added += rows.length;
      const h = await sb.from("pos_work_activity").insert(rows.map((r) => ({ task_id: r.id, actor_id: c.actor, action: "created", body: "มอบจากตารางงานสาขา" }))); if (h.error) console.error("[assign] activity:", h.error.message);
    }
  }
  if (set.length) { const r = await sb.rpc("pos_job_people_set", { p_actor: c.actor, p_rows: set, p_replace: false }); if (r.error) throw new PosError("สร้างงานแล้ว แต่ใส่ชื่อคนทำไม่สำเร็จ กดมอบงานอีกครั้งได้ งานไม่ซ้ำ", 503); }
  await sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: branches.length === 1 ? branches[0] : null, ref_table: "pos_job_people", ref_id: null, before_data: null, after_data: { event: "job_assign", at: nowIso, days, branches, tasks, added, joined } });
  return { added, joined, skipped: [...skip].map(([why, n]) => ({ why, n })) };
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req), sb = supabaseAdmin(), b = object(await req.json());
    if (!c.actor || (!c.can.plan && !rights(c).count)) throw new PosError("ไม่มีสิทธิ์มอบงานสาขา", 403);
    if (!(await formsReady(sb)) || !(await peopleReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้การมอบงานรายคน (0184)", 503);
    if (b.action === "assign") return reply({ ok: true, ...(await assign(sb, c, b)) });
    if (b.action === "people") {
      const kind = b.kind === "count" ? "count" : "form", id = String(b.run_id), people = [...new Set(Array.isArray(b.people) ? b.people.map(String) : [])];
      if (!UUID.test(id) || people.length > 30 || people.some((x) => !UUID.test(x))) throw new PosError("ข้อมูลไม่ถูกต้อง");
      if (!rights(c)[kind]) throw new PosError(kind === "count" ? "ไม่มีสิทธิ์ตั้งตารางนับสต๊อก" : "ไม่มีสิทธิ์มอบงานสาขา", 403);
      const r = (await sb.from(kind === "form" ? "pos_form_runs" : "pos_count_runs").select("*").eq("id", id).maybeSingle()).data as { branch_id: string; form_id?: string; plan_id?: string } | null;
      if (!r || !seesBranch(c, r.branch_id)) throw new PosError("ไม่พบงานนี้", 404);
      const staff = new Map((await staffOf(sb, [r.branch_id])).map((p) => [p.id, p])); checkPeople(people, staff, [r.branch_id]);
      const src = (await sb.from(kind === "form" ? "pos_forms" : "pos_count_plans").select("*").eq("id", (kind === "form" ? r.form_id : r.plan_id)!).maybeSingle()).data as { name: string; brand_id?: string | null; access?: unknown } | null;
      if (kind === "form") { if (!src || !seesForm(c, src.brand_id ?? null)) throw new PosError("ไม่พบงานนี้", 404); const a = cleanAccess(src.access); for (const x of people) { const p = staff.get(x)!; if (!mayFill(a, { id: x, role: p.role, manages: p.role === "owner" })) throw new PosError(`${p.name} กรอกแบบฟอร์มนี้ไม่ได้ แบบฟอร์มนี้กำหนดคนกรอกไว้`); } }
      const s = await sb.rpc("pos_job_people_set", { p_actor: c.actor, p_rows: [{ kind, run: id, people, title: src?.name ?? "" }], p_replace: true }); if (s.error) throw new PosError("บันทึกคนทำไม่สำเร็จ ลองอีกครั้ง", 503);
      await sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: r.branch_id, ref_table: "pos_job_people", ref_id: id, before_data: null, after_data: { event: "job_people", kind, people } });
      return reply({ ok: true });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
