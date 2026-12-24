// /api/forms/templates — คัดลอกงานสาขาตามช่วงวัน + เทมเพลตงาน (0185)      สิทธิ์ form.plan (แบบฟอร์ม/งานทั่วไป) · inventory.count_plan (นับสต๊อก)
//   GET                                  เทมเพลตที่ใช้ได้ (ของฉัน + ที่แชร์ให้ทีม และมีสาขาในขอบเขต) · ?id= รายการงานในเทมเพลต
//   POST preview {source}                งานที่จะถูกคัดลอก
//   POST copy    {source, start, times, branches}      คัดลอกไปวางทันที
//   POST save    {source, name, shared}  เก็บเป็นเทมเพลต · apply {id, start, times, branches} · delete {id}
//   source = {from, to, branches:[], kinds:[], people:true}  (ว่าง = ทั้งหมดในขอบเขต)
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { formsReady, must, namesOf, seesBranch, shareReady, storeCtx, type StoreCtx } from "@/lib/server/forms";
import { peopleReady } from "@/lib/server/job-people";
import { rights } from "@/lib/server/job-assign";
import { branchNames, collect, place, readSource } from "@/lib/server/job-copy";
import type { JobTemplate, TplItem } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
type Row = { id: string; name: string; days: number; items: TplItem[]; shared: boolean; created_by: string; created_at: string };
const uses = (c: StoreCtx, t: Row) => t.created_by === c.actor || (t.shared && t.items.some((x) => seesBranch(c, x.branch_id)));
async function open(req: NextRequest) {
  const c = await storeCtx(req), sb = supabaseAdmin();
  if (!c.actor || (!c.can.plan && !rights(c).count)) throw new PosError("ไม่มีสิทธิ์มอบงานสาขา", 403);
  return { c, sb, ready: (await formsReady(sb)) && (await peopleReady(sb)) && (await shareReady(sb)) };
}
const one = async (sb: ReturnType<typeof supabaseAdmin>, c: StoreCtx, id: unknown) => {
  const t = UUID.test(String(id)) ? ((await sb.from("pos_job_templates").select("*").eq("id", String(id)).is("deleted_at", null).maybeSingle()).data as unknown as Row | null) : null;
  if (!t || !uses(c, t)) throw new PosError("ไม่พบเทมเพลตนี้", 404); return t;
};

export async function GET(req: NextRequest) {
  try {
    const { c, sb, ready } = await open(req); if (!ready) return reply({ ready: false, templates: [] });
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const t = await one(sb, c, id), items = t.items.filter((x) => seesBranch(c, x.branch_id)), fids = [...new Set(items.flatMap((x) => (x.task.kind === "form" ? [x.task.form_id] : [])))];
      const [bn, who, F] = await Promise.all([branchNames(sb, items), namesOf(sb, items.flatMap((x) => x.task.people)), fids.length ? sb.from("pos_forms").select("id,name").in("id", fids) : Promise.resolve({ data: [], error: null })]), fn = new Map((must(F, "อ่านแบบฟอร์ม") as { id: string; name: string }[]).map((f) => [f.id, f.name]));
      return reply({ days: t.days, skipped: [], items: items.map((x) => ({ offset: x.offset, branch_id: x.branch_id, branch_name: bn.get(x.branch_id) ?? "—", kind: x.task.kind, title: x.task.kind === "form" ? fn.get(x.task.form_id) ?? "—" : x.task.title, start: x.task.start, end: x.task.end, people: x.task.people.map((p) => who.get(p) ?? "—") })) });
    }
    const rows = (must(await sb.from("pos_job_templates").select("*").is("deleted_at", null).order("created_at", { ascending: false }).limit(200), "อ่านเทมเพลต") as unknown as Row[]).filter((t) => uses(c, t)), who = await namesOf(sb, rows.map((t) => t.created_by));
    return reply({ ready: true, templates: rows.map((t): JobTemplate => { const it = t.items.filter((x) => seesBranch(c, x.branch_id)); return { id: t.id, name: t.name, days: t.days, items: it.length, branches: new Set(it.map((x) => x.branch_id)).size, kinds: [...new Set(it.map((x) => x.task.kind))], owner: who.get(t.created_by) ?? null, mine: t.created_by === c.actor, shared: t.shared, created_at: t.created_at }; }) });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const { c, sb, ready } = await open(req), b = object(await req.json()); if (!ready) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้การคัดลอกงาน (0185)", 503);
    const to = { start: String(b.start ?? ""), times: Number(b.times ?? 1), branches: [...new Set(Array.isArray(b.branches) ? b.branches.map(String) : [])] };
    const log = (event: string, x: object, id: string | null = null) => sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: null, ref_table: "pos_job_templates", ref_id: id, before_data: null, after_data: { event, ...x } });
    if (b.action === "preview") return reply((await collect(sb, c, readSource(b.source))).preview);
    if (b.action === "copy" || b.action === "save") {
      const src = readSource(b.source), { items, preview } = await collect(sb, c, src); if (!items.length) throw new PosError("ช่วงวันที่เลือกไม่มีงานให้คัดลอก");
      if (b.action === "copy") { const r = await place(sb, c, items, preview.days, to); await log("jobs_copy", { source: src, ...to, added: r.added, joined: r.joined }); return reply({ ok: true, ...r }); }
      const name = String(b.name ?? "").trim().slice(0, 120); if (name.length < 2) throw new PosError("ตั้งชื่อเทมเพลตอย่างน้อย 2 ตัวอักษร");
      if (items.length > 3000) throw new PosError("เก็บเป็นเทมเพลตได้ไม่เกิน 3,000 งาน เลือกสาขาหรือช่วงวันให้น้อยลง");
      const r = must(await sb.from("pos_job_templates").insert({ name, days: preview.days, items, shared: b.shared !== false, created_by: c.actor }).select("id").single(), "บันทึกเทมเพลต") as { id: string };
      await log("job_template_save", { name, source: src, items: items.length }, r.id); return reply({ ok: true, id: r.id });
    }
    if (b.action === "apply") { const t = await one(sb, c, b.id), r = await place(sb, c, t.items, t.days, to); await log("job_template_apply", { name: t.name, ...to, added: r.added, joined: r.joined }, t.id); return reply({ ok: true, ...r }); }
    if (b.action === "delete") {
      const t = await one(sb, c, b.id); if (t.created_by !== c.actor && !c.authz.isSuperadmin) throw new PosError("ลบได้เฉพาะเทมเพลตที่คุณสร้าง", 403);
      must(await sb.from("pos_job_templates").update({ deleted_at: new Date().toISOString() }).eq("id", t.id).select("id"), "ลบเทมเพลต"); await log("job_template_delete", { name: t.name }, t.id); return reply({ ok: true });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
