// /api/forms/responses — คำตอบทั้งหมดของแบบฟอร์มหนึ่ง (0185): งานของสาขา + ลิงก์สาธารณะ + ที่เจ้าของกรอกเอง
//   GET ?form=&days=30     สิทธิ์ดูผล และอยู่ในรายชื่อคนดูของฟอร์ม · งานสาขาจำกัดตามสาขาในขอบเขต
//   GET ?form=&photos=<คำตอบ>  ลิงก์รูปของคำตอบจากลิงก์สาธารณะ (0188)
//   POST fill {form_id, client_id, form_version, answers}   เจ้าของฟอร์มกรอกเอง ไม่ผูกสาขา · hide {id} เอาคำตอบขยะออก (คนที่แก้ฟอร์มได้)
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { linkPhotosReady } from "@/lib/server/public-form";
import { FORM_BUCKET, editsTpl, formAccess, loadFormRuns, must, namePeople, namesOf, scopeIds, seesTpl, shareReady, storeCtx, type StoreCtx } from "@/lib/server/forms";
import { staffOf } from "@/lib/server/job-people";
import { aclAny, aclFor } from "@/lib/sso/access";
import { compute, forBranch, moneyFields } from "@/lib/form-calc";
import { cleanAnswers, missing, scoreOf, type Answers, type FormField, type FormResponse } from "@/lib/forms";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
type Form = { id: string; name: string; brand_id: string | null; fields: FormField[]; pass_pct: number; version: number; active: boolean; visibility?: string; created_by?: string | null; access?: unknown };
async function open(req: NextRequest, id: unknown) {
  const c = await storeCtx(req), sb = supabaseAdmin(), f = UUID.test(String(id)) ? ((await sb.from("pos_forms").select("*").eq("id", String(id)).maybeSingle()).data as unknown as Form | null) : null;
  if (!f || !seesTpl(c, f)) throw new PosError("ไม่พบแบบฟอร์ม", 404);
  return { c, sb, f };
}
/** ดูคำตอบของฟอร์มนี้ได้ไหม */
const reads = (c: StoreCtx, f: Form) => { if (!formAccess(c, f).view || !(c.can.results || mine(c, f) || editsTpl(c, f))) throw new PosError("ไม่มีสิทธิ์ดูคำตอบของแบบฟอร์มนี้", 403); };
const mine = (c: StoreCtx, f: Form) => !!c.actor && f.created_by === c.actor;

async function getHandler(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams, { c, sb, f } = await open(req, sp.get("form")), days = Math.min(90, Math.max(1, Number(sp.get("days")) || 30));
    reads(c, f);
    const one = sp.get("photos");
    if (one) { // รูปของคำตอบเดียวจากลิงก์สาธารณะ
      if (!UUID.test(one)) throw new PosError("ไม่พบคำตอบนี้", 404); if (!(await linkPhotosReady(sb))) return reply({ photos: {} });
      const rows = must(await sb.from("pos_form_response_files").select("field_id,path").eq("response_id", one).eq("form_id", f.id).is("deleted_at", null).order("created_at", { ascending: true }).limit(200), "อ่านรูป") as { field_id: string; path: string }[], urls = rows.length ? (await sb.storage.from(FORM_BUCKET).createSignedUrls(rows.map((x) => x.path), 3600)).data ?? [] : [], photos: Record<string, string[]> = {};
      rows.forEach((x, i) => { const u = urls[i]?.signedUrl; if (u) (photos[x.field_id] ??= []).push(u); }); return reply({ photos });
    }
    const today = bkkToday(), from = dayStr(dayNum(today) - days + 1), rows: FormResponse[] = [];
    const [runs, R, sales] = await Promise.all([loadFormRuns(sb, c, { branches: scopeIds(c), from, to: today }), (await shareReady(sb)) ? sb.from("pos_form_responses").select("id,source,submitted_at,filled_by,pct,passed,answers").eq("form_id", f.id).is("deleted_at", null).gte("submitted_at", `${from}T00:00:00+07:00`).order("submitted_at", { ascending: false }).limit(1000) : Promise.resolve({ data: [], error: null }), aclFor(c.email, c.authz, "sales.view")]);
    const done = new Map(runs.filter((r) => r.form_id === f.id && r.mine.view && (r.phase === "submitted" || r.phase === "reviewed")).map((r) => [r.id, r])), ids = [...done.keys()], money = aclAny(sales) && c.authz.data_scope !== "own", autos = moneyFields(f.fields);
    for (let i = 0; i < ids.length; i += 200) for (const s of must(await sb.from("pos_form_submissions").select("id,run_id,submitted_at,pct,passed,answers,fields").neq("status", "returned").in("run_id", ids.slice(i, i + 200)), "อ่านคำตอบ") as unknown as { id: string; run_id: string; submitted_at: string; pct: number | null; passed: boolean | null; answers: Answers; fields: FormField[] }[]) {
      const r = done.get(s.run_id)!, a = { ...s.answers }; if (!money) for (const k of [...autos, ...moneyFields(s.fields)]) delete a[k]; // ไม่มีสิทธิ์ยอดขาย → ไม่เห็นตัวเลขที่ระบบเติม
      rows.push({ id: s.id, source: "branch", run_id: s.run_id, at: s.submitted_at, by: r.by, branch: r.branch_name, pct: s.pct, passed: s.passed, answers: a });
    }
    const extra = must(R, "อ่านคำตอบ") as unknown as { id: string; source: "public" | "self"; submitted_at: string; filled_by: string | null; pct: number | null; passed: boolean | null; answers: Answers }[], names = await namesOf(sb, extra.map((x) => x.filled_by));
    for (const x of extra) rows.push({ id: x.id, source: x.source, run_id: null, at: x.submitted_at, by: x.filled_by ? names.get(x.filled_by) ?? null : null, branch: null, pct: x.pct, passed: x.passed, answers: x.answers });
    rows.sort((a, b) => b.at.localeCompare(a.at));
    const people = f.fields.some((x) => x.type === "person") ? (await staffOf(sb, scopeIds(c))).map((p) => ({ id: p.id, name: p.name })) : [];
    return reply({ fields: forBranch(f.fields, null), rows, people, can: { hide: editsTpl(c, f), fill: mine(c, f) && f.active } });
  } catch (e) { return fail(e); }
}
export const GET = withCompression(getHandler);

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = object(await req.json()), sb = supabaseAdmin(); if (!(await shareReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้ส่วนนี้ (0185)", 503);
    if (b.action === "fill") {
      const { c, f } = await open(req, b.form_id), cid = String(b.client_id ?? ""); if (!mine(c, f)) throw new PosError("กรอกแบบไม่ผูกสาขาได้เฉพาะเจ้าของฟอร์ม คนอื่นกรอกจากงานที่ได้รับมอบ", 403);
      if (!UUID.test(cid)) throw new PosError("รหัสการส่งไม่ถูกต้อง"); if (!f.active) throw new PosError("แบบฟอร์มนี้ปิดใช้อยู่");
      if (Number(b.form_version) !== f.version) throw new PosError("แบบฟอร์มเพิ่งถูกแก้ไข โหลดใหม่แล้วส่งอีกครั้ง", 409);
      // ไม่ได้ผูกกับงานของสาขา จึงไม่มียอดขายให้เติมและไม่มีที่เก็บรูป: ข้ามข้อชนิดนั้น
      const fields = forBranch(f.fields, null), qs = fields.map((x) => (x.type === "photo" ? { ...x, required: false } : x.photo_on_fail || x.photo_must ? { ...x, photo_on_fail: undefined, photo_must: undefined } : x)), a = cleanAnswers(qs, b.answers); for (const x of Object.values(a)) delete x.files;
      const lack = qs.find((q) => missing(q, a)); if (lack) throw new PosError(`ยังไม่ได้ตอบข้อ “${lack.label}”`);
      await namePeople(sb, qs, a); const s = scoreOf(qs, a, f.pass_pct); for (const x of fields) if (x.type === "fixed" || x.type === "calc") a[x.id] = { v: compute(fields, a, { day: bkkToday(), metrics: {} }).out[x.id] };
      const r = await sb.from("pos_form_responses").insert({ client_id: cid, form_id: f.id, source: "self", form_version: f.version, fields, answers: a, score: s.score, max_score: s.max, pct: s.pct, passed: s.passed, fails: s.fails, filled_by: c.actor }).select("id").single();
      if (r.error && !/duplicate|unique/i.test(r.error.message)) throw new PosError("ส่งไม่สำเร็จ ลองอีกครั้ง", 503);
      return reply({ ok: true });
    }
    if (b.action === "hide") {
      const x = UUID.test(String(b.id)) ? ((await sb.from("pos_form_responses").select("id,form_id").eq("id", String(b.id)).is("deleted_at", null).maybeSingle()).data as { id: string; form_id: string } | null) : null; if (!x) throw new PosError("ไม่พบคำตอบนี้", 404);
      const { c, f } = await open(req, x.form_id); if (!editsTpl(c, f)) throw new PosError("ไม่มีสิทธิ์ลบคำตอบ", 403);
      must(await sb.from("pos_form_responses").update({ deleted_at: new Date().toISOString(), deleted_by: c.actor }).eq("id", x.id).select("id"), "ลบคำตอบ");
      await sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: null, ref_table: "pos_form_responses", ref_id: x.id, before_data: null, after_data: { event: "response_hide", form: f.id } });
      return reply({ ok: true });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
