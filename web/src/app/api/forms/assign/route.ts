// /api/forms/assign — มอบงานสาขาเป็นรายคน (0184)
//   GET  ?from=&to=     งานทั่วไปบนตาราง + รายชื่อคนที่มอบงานได้ + หมวดสินค้า       (สิทธิ์ดูตารางงานสาขา)
//   POST {action:"assign", cells:[{branch_id, day}], tasks:[แบบฟอร์ม | นับสต๊อก | งานทั่วไป]}   หลายช่อง × หลายงานในครั้งเดียว
//        แบบฟอร์มและงานทั่วไป: form.plan · นับสต๊อก: inventory.count_plan · ส่งซ้ำไม่เบิ้ล (งานเดิมมีอยู่ = เพิ่มชื่อคนให้งานเดิม)
//   POST {action:"people", kind:"form"|"count", run_id, people:[id]}   เปลี่ยนคนทำของงานที่มีอยู่
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { dayNum } from "@/lib/count-schedule";
import { cleanAccess, mayFill } from "@/lib/form-access";
import { formsReady, must, scopeIds, seesBranch, seesTpl, storeCtx } from "@/lib/server/forms";
import { assignJobs, checkPeople, readCells, rights } from "@/lib/server/job-assign";
import { peopleReady, staffOf } from "@/lib/server/job-people";
import { loadTasks } from "@/lib/server/board-tasks";
import { mins, type AssignTask } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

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
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req), sb = supabaseAdmin(), b = object(await req.json());
    if (!c.actor || (!c.can.plan && !rights(c).count)) throw new PosError("ไม่มีสิทธิ์มอบงานสาขา", 403);
    if (!(await formsReady(sb)) || !(await peopleReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้การมอบงานรายคน (0184)", 503);
    if (b.action === "assign") return reply({ ok: true, ...(await assignJobs(sb, c, readCells(b.cells), readTasks(b.tasks))) });
    if (b.action === "people") {
      const kind = b.kind === "count" ? "count" : "form", id = String(b.run_id), people = [...new Set(Array.isArray(b.people) ? b.people.map(String) : [])];
      if (!UUID.test(id) || people.length > 30 || people.some((x) => !UUID.test(x))) throw new PosError("ข้อมูลไม่ถูกต้อง");
      if (!rights(c)[kind]) throw new PosError(kind === "count" ? "ไม่มีสิทธิ์ตั้งตารางนับสต๊อก" : "ไม่มีสิทธิ์มอบงานสาขา", 403);
      const r = (await sb.from(kind === "form" ? "pos_form_runs" : "pos_count_runs").select("*").eq("id", id).maybeSingle()).data as { branch_id: string; form_id?: string; plan_id?: string } | null;
      if (!r || !seesBranch(c, r.branch_id)) throw new PosError("ไม่พบงานนี้", 404);
      const staff = new Map((await staffOf(sb, [r.branch_id])).map((p) => [p.id, p])); checkPeople(people, staff, [r.branch_id]);
      const src = (await sb.from(kind === "form" ? "pos_forms" : "pos_count_plans").select("*").eq("id", (kind === "form" ? r.form_id : r.plan_id)!).maybeSingle()).data as { name: string; brand_id?: string | null; access?: unknown; visibility?: string; created_by?: string | null } | null;
      if (kind === "form") { if (!src || !seesTpl(c, { ...src, brand_id: src.brand_id ?? null })) throw new PosError("ไม่พบงานนี้", 404); const a = cleanAccess(src.access); for (const x of people) { const p = staff.get(x)!; if (!mayFill(a, { id: x, role: p.role, manages: p.role === "owner" })) throw new PosError(`${p.name} กรอกแบบฟอร์มนี้ไม่ได้ แบบฟอร์มนี้กำหนดคนกรอกไว้`); } }
      const s = await sb.rpc("pos_job_people_set", { p_actor: c.actor, p_rows: [{ kind, run: id, people, title: src?.name ?? "" }], p_replace: true }); if (s.error) throw new PosError("บันทึกคนทำไม่สำเร็จ ลองอีกครั้ง", 503);
      await sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: r.branch_id, ref_table: "pos_job_people", ref_id: id, before_data: null, after_data: { event: "job_people", kind, people } });
      return reply({ ok: true });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
