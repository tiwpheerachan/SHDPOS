// /api/forms — แบบฟอร์มประเมินสาขา + ตารางงาน (0181)
//   GET ?part=store&branch_id=      งานของสาขา (14 วันก่อน–14 วันหน้า) + แม่แบบที่เปิดกรอกเองได้        สิทธิ์ form.fill
//   GET ?part=admin&from=&to=       งานทุกสาขาในขอบเขต + แม่แบบ + ตาราง + ตัวเลือก                  สิทธิ์ form.manage / form.plan / form.review
//   GET ?part=fails&from=&to=       หัวข้อที่ไม่ผ่านบ่อย (นับจากผลที่ส่งแล้ว)                          สิทธิ์ form.review
//   GET ?run=<id>                   งานเดียว: คำถาม คำตอบ รูป คะแนน
//   run_assign {form_id, branch_ids, day}  ส่งงานให้สาขาทำครั้งเดียว วันนี้/ล่วงหน้า/ย้อนหลังไม่เกิน 31 วัน (สิทธิ์ form.plan)
//   POST form_save (visibility me/team/public) · form_link เปลี่ยนลิงก์สาธารณะ · form_active · plan_save · plan_active · run_new · run_extend · run_cancel · run_restore · submit {to: คนที่พนักงานเลือกส่งให้เพิ่ม} · send {to} ส่งผลเดิมให้คนเพิ่ม · review
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { cleanAccess, isOpen } from "@/lib/form-access";
import { forBranch } from "@/lib/form-calc";
import { reportReady } from "@/lib/server/daily-sales";
import { randomBytes } from "node:crypto";
import { ASSET, LAYOUTS, SCORED, STYLES, VISIBILITY, asks, wantsPhoto, cleanAnswers, cleanFields, cleanPublicOpts, missing, photoNeed, scoreOf, takesPhoto, type Answers, type FormField, type FormLayout, type FormStyle, type Visibility } from "@/lib/forms";
import { checkTo, fixedTo, logSends, sentTo } from "@/lib/server/form-send";
import { newRun } from "@/lib/server/form-open";
import { linkPhotosReady } from "@/lib/server/public-form";
import { givenValues, styleReady, editsForm, editsTpl, ensureFormRuns, formAccess, formRunDetail, formsReady, loadFormRuns, must, needBranch, rebuildRuns, namePeople, namesOf, scopeIds, seesBranch, seesTpl, shareReady, storeCtx, type StoreCtx } from "@/lib/server/forms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const uuid = (v: unknown, what: string) => { if (typeof v !== "string" || !UUID.test(v)) throw new PosError(`${what}ไม่ถูกต้อง`); return v; };
const text = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
type FormRow = { id: string; brand_id: string | null; name: string; description: string; fields: FormField[]; pass_pct: number; active: boolean; version: number; updated_at: string; layout?: FormLayout; access?: unknown; visibility?: Visibility; created_by?: string | null; public_token?: string | null; public_opts?: unknown; cover?: string | null; style?: FormStyle; copied_from?: string | null };

async function audit(sb: SupabaseClient, c: StoreCtx, event: string, table: string, id: string, branch: string | null, after: Record<string, unknown>, before?: unknown) {
  await sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: branch, ref_table: table, ref_id: id, before_data: before ?? null, after_data: { event, ...after } });
}

async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams;
    if (!c.can.fill && !c.can.manage && !c.can.plan && !c.can.review && !c.can.results) throw new PosError("ไม่มีสิทธิ์ใช้แบบฟอร์มสาขา", 403);
    if (!(await formsReady(sb))) return reply({ ready: false });
    const run = sp.get("run");
    if (run) return reply({ ready: true, ...(await formRunDetail(sb, c, uuid(run, "รหัสงาน"))) });
    await ensureFormRuns(sb);
    const today = bkkToday(), t = dayNum(today);
    if (sp.get("part") === "store") {
      if (!c.can.fill) throw new PosError("ไม่มีสิทธิ์กรอกแบบฟอร์ม", 403);
      const b = uuid(sp.get("branch_id"), "สาขา"); needBranch(c, b);
      const [runs, forms, bb] = await Promise.all([loadFormRuns(sb, c, { branches: [b], from: dayStr(t - 14), to: dayStr(t + 14) }), sb.from("pos_forms").select("*").eq("active", true).order("name").limit(300), branchBrandMap([b])]);
      const sold = bb.map[b] ?? [];
      return reply({ ready: true, today, runs, forms: (must(forms, "อ่านแบบฟอร์ม") as unknown as FormRow[]).filter((f) => seesTpl(c, f) && formAccess(c, f).fill && (!f.brand_id || !sold.length || sold.includes(f.brand_id))).map((f) => ({ id: f.id, name: f.name, brand_id: f.brand_id, description: f.description, questions: f.fields.filter(asks).length, photos: f.fields.filter(wantsPhoto).length, layout: f.layout ?? "standard" })), can: c.can });
    }
    if (!c.can.manage && !c.can.plan && !c.can.review && !c.can.results) throw new PosError("ไม่มีสิทธิ์ดูตารางงานสาขา", 403);
    const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : dayStr(t - 6), to = DATE.test(sp.get("to") ?? "") ? sp.get("to")! : today;
    if (to < from || dayNum(to) - dayNum(from) > 92) throw new PosError("เลือกช่วงวันที่ได้ไม่เกิน 92 วัน");
    const ids = scopeIds(c);
    if (sp.get("part") === "fails") {
      if (!c.can.results) throw new PosError("ไม่มีสิทธิ์ดูผลประเมิน", 403);
      const done = (await loadFormRuns(sb, c, { branches: ids, from, to })).filter((r) => r.mine.view && (r.phase === "submitted" || r.phase === "reviewed")).slice(-3000), byRun = new Map(done.map((r) => [r.id, r]));
      const m = new Map<string, { label: string; form: string; n: number; total: number; branches: Set<string> }>();
      for (let i = 0; i < done.length; i += 200) for (const s of must(await sb.from("pos_form_submissions").select("run_id,fields,answers").neq("status", "returned").in("run_id", done.slice(i, i + 200).map((r) => r.id)), "อ่านผลประเมิน") as unknown as { run_id: string; fields: FormField[]; answers: Answers }[]) {
        const r = byRun.get(s.run_id)!, bad = new Set(scoreOf(s.fields, s.answers, 0).failed);
        for (const f of s.fields) { const v = s.answers[f.id]?.v; if (!SCORED.includes(f.type) || v == null || v === "na") continue; const k = `${r.form_id}|${f.id}`, x = m.get(k) ?? { label: f.label, form: r.form_name, n: 0, total: 0, branches: new Set<string>() }; x.total++; if (bad.has(f.id)) { x.n++; x.branches.add(r.branch_name); } m.set(k, x); }
      }
      return reply({ ready: true, items: [...m.values()].filter((x) => x.n).sort((a, b) => b.n - a.n || b.n / b.total - a.n / a.total).slice(0, 12).map((x) => ({ ...x, branches: [...x.branches] })) });
    }
    let bq = sb.from("branches").select("id,code,name,name_th,is_active,brand_id").neq("branch_type", "warehouse").order("code").limit(2000); if (ids) bq = bq.in("id", ids);
    const [ready2, E, runs, F, P, B, R, bb] = await Promise.all([reportReady(sb), c.can.manage ? sb.from("employees").select("id,first_name,last_name,nickname,role").eq("status", "active").order("first_name").limit(2000) : Promise.resolve({ data: [], error: null }), loadFormRuns(sb, c, { branches: ids, from, to }), sb.from("pos_forms").select("*").order("updated_at", { ascending: false }).limit(500), sb.from("pos_form_plans").select("*").order("created_at", { ascending: false }).limit(1000), bq, sb.from("brands").select("id,name,name_th,logo_url").order("name"), branchBrandMap(c.branches)]);
    const brands = (must(R, "อ่านแบรนด์") as { id: string; name: string; name_th: string | null; logo_url: string | null }[]).filter((x) => c.brands === null || c.brands.includes(x.id)), bn = new Map(brands.map((x) => [x.id, x.name_th || x.name]));
    const forms = (must(F, "อ่านแบบฟอร์ม") as unknown as FormRow[]).filter((f) => seesTpl(c, f)), plans = (must(P, "อ่านตาราง") as unknown as { form_id: string; branch_ids: string[]; active: boolean }[]).filter((p) => p.branch_ids.some((b) => seesBranch(c, b)));
    const fn = new Map(forms.map((f) => [f.id, f.name])), [ready5, owners] = await Promise.all([shareReady(sb), namesOf(sb, forms.map((f) => f.created_by))]);
    const got = new Map((ready5 && forms.length ? (must(await sb.rpc("pos_form_response_counts", { p_forms: forms.map((f) => f.id) }), "นับคำตอบ") as unknown as { form_id: string; n: number }[]) : []).map((x) => [x.form_id, x.n]));
    return reply({ ready: true, report: ready2, share: ready5, today, from, to, can: { ...c.can, central: c.brands === null }, runs,
      forms: forms.map((f) => ({ id: f.id, brand_id: f.brand_id, brand_name: f.brand_id ? bn.get(f.brand_id) ?? null : null, name: f.name, description: f.description, fields: editsTpl(c, f) ? f.fields : forBranch(f.fields, null), style: f.style ?? "form", from: f.copied_from ? fn.get(f.copied_from) ?? null : null, pass_pct: f.pass_pct, active: f.active, version: f.version, updated_at: f.updated_at, editable: editsTpl(c, f), visibility: f.visibility ?? "team", cover: f.cover ?? null, public_opts: cleanPublicOpts(f.public_opts), public_token: editsTpl(c, f) ? f.public_token ?? null : null, owner: owners.get(f.created_by ?? "") ?? null, mine: !!c.actor && f.created_by === c.actor, responses: got.get(f.id) ?? 0, layout: f.layout ?? "standard", access: cleanAccess(f.access), used: plans.filter((p) => p.active && p.form_id === f.id).length })),
      plans: plans.map((p) => ({ ...p, form_name: fn.get(p.form_id) ?? "—", editable: c.can.plan && p.branch_ids.every((b) => seesBranch(c, b)), branch_ids: p.branch_ids.filter((b) => seesBranch(c, b)) })),
      meta: { branches: (must(B, "อ่านสาขา") as { id: string; code: string; name: string; name_th: string | null; is_active: boolean; brand_id: string | null }[]).map((b) => ({ id: b.id, code: b.code, name: b.name_th || b.name, active: b.is_active, brand_id: b.brand_id, brands: bb.map[b.id] ?? [] })), brands: brands.map((b) => ({ id: b.id, name: b.name_th || b.name, logo: b.logo_url })), categories: [],
        people: (must(E, "อ่านรายชื่อ") as { id: string; first_name: string | null; last_name: string | null; nickname: string | null; role: string }[]).map((e) => ({ id: e.id, name: [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname || "—", role: e.role })) } });
  } catch (e) { return fail(e); }
}
export const GET = withCompression(getHandler);

/** แจ้งเตือนคนรับผล: ที่ตั้งไว้ในฟอร์ม + ที่พนักงานเลือกเพิ่ม — ส่งไม่ได้ก็ไม่กระทบผลที่ส่งแล้ว · คนที่เคยได้ใบนี้แล้วไม่แจ้งซ้ำ */
async function tell(sb: SupabaseClient, c: StoreCtx, f: FormRow, run: { id: string; branch_id: string; run_date: string }, sub: string, picked: string[], extra = false): Promise<number> {
  const fixed = extra ? [] : (await fixedTo(sb, f.access, run)).map((p) => p.id).filter((x) => x !== c.actor), to = [...new Set([...fixed, ...picked])]; if (!to.length) return 0;
  const b = (await sb.from("branches").select("name,name_th").eq("id", run.branch_id).maybeSingle()).data as { name: string; name_th: string | null } | null, title = `ผลฟอร์ม: ${f.name} · ${b?.name_th || b?.name || ""} ${run.run_date.slice(8, 10)}/${run.run_date.slice(5, 7)}`.slice(0, 300);
  const told = must(await sb.from("pos_work_notifications").upsert(to.map((id) => ({ recipient_id: id, event_key: `form:${sub}`, title, href: `/pos/forms/${run.id}` })), { onConflict: "recipient_id,event_key", ignoreDuplicates: true }).select("id"), "แจ้งคนรับผล") as unknown[];
  await logSends(sb, c, { sub, form: f.id, branch: run.branch_id, fixed, picked }); return told.length;
}

function cleanPlan(p: Record<string, unknown>) {
  const name = text(p.name, 120), int = (v: unknown, lo: number, hi: number, m: string) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw new PosError(m); return n; };
  if (name.length < 2) throw new PosError("ตั้งชื่ออย่างน้อย 2 ตัวอักษร");
  const branch_ids = [...new Set(Array.isArray(p.branch_ids) ? p.branch_ids.map(String) : [])];
  if (!branch_ids.length || branch_ids.length > 500 || branch_ids.some((x) => !UUID.test(x))) throw new PosError("เลือกสาขาอย่างน้อย 1 สาขา");
  const freq = String(p.freq); if (!["daily", "weekly", "monthly"].includes(freq)) throw new PosError("ความถี่ไม่ถูกต้อง");
  const list = (v: unknown, hi: number) => (Array.isArray(v) ? [...new Set(v.map(Number))].filter((x) => Number.isInteger(x) && x >= 0 && x <= hi) : []);
  const weekdays = freq === "weekly" ? list(p.weekdays, 6) : [], monthdays = freq === "monthly" ? list(p.monthdays, 31) : [];
  if (freq === "weekly" && !weekdays.length) throw new PosError("เลือกวันในสัปดาห์อย่างน้อย 1 วัน");
  if (freq === "monthly" && !monthdays.length) throw new PosError("เลือกวันที่ของเดือนอย่างน้อย 1 วัน");
  const start_date = String(p.start_date ?? ""), end_date = p.end_date ? String(p.end_date) : null, start_time = String(p.start_time ?? "").slice(0, 5);
  if (!DATE.test(start_date) || Number.isNaN(dayNum(start_date)) || (end_date && (!DATE.test(end_date) || Number.isNaN(dayNum(end_date)) || end_date < start_date))) throw new PosError("วันที่ไม่ถูกต้อง");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start_time)) throw new PosError("เวลาเริ่มไม่ถูกต้อง");
  return { name, form_id: uuid(p.form_id, "แบบฟอร์ม"), branch_ids, freq, every: int(p.every ?? 1, 1, 52, "ทุกกี่รอบ ต้องเป็น 1–52"), weekdays, monthdays, start_date, end_date, start_time, window_min: int(p.window_min, 15, 10080, "ช่วงเวลาที่ต้องเสร็จต้องเป็น 15 นาที – 7 วัน"), note: text(p.note, 500) || null };
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req), sb = supabaseAdmin(), b = object(await req.json()), now = new Date().toISOString();
    if (!(await formsReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้แบบฟอร์มสาขา (0181)", 503);
    const need = (ok: boolean) => { if (!ok || !c.actor) throw new PosError("ไม่มีสิทธิ์ทำรายการนี้", 403); };
    const getForm = async (id: string) => { const f = (await sb.from("pos_forms").select("*").eq("id", id).maybeSingle()).data as unknown as FormRow | null; if (!f || !seesTpl(c, f)) throw new PosError("ไม่พบแบบฟอร์ม", 404); return f; };
    const conflict = () => new PosError("มีคนแก้ไปก่อนหน้านี้ กรุณาโหลดใหม่แล้วแก้อีกครั้ง", 409);

    if (b.action === "form_save") {
      need(c.can.manage);
      const p = object(b.form), brand_id = p.brand_id ? uuid(p.brand_id, "แบรนด์") : null, name = text(p.name, 120), pass = Number(p.pass_pct ?? 80);
      if (!editsForm(c, brand_id)) throw new PosError(brand_id ? "แบรนด์นี้อยู่นอกขอบเขตของคุณ" : "แบบฟอร์มที่ใช้ทุกแบรนด์ สร้างได้เฉพาะคนที่ดูแลทุกแบรนด์", 403);
      if (name.length < 2) throw new PosError("ตั้งชื่อแบบฟอร์มอย่างน้อย 2 ตัวอักษร");
      if (!Number.isInteger(pass) || pass < 0 || pass > 100) throw new PosError("เกณฑ์ผ่านต้องเป็น 0–100");
      const layout = (LAYOUTS as readonly string[]).includes(String(p.layout)) ? (p.layout as FormLayout) : "standard", access = cleanAccess(p.access), plain = layout === "standard" && isOpen(access.fill) && isOpen(access.view) && !access.send.people.length && !access.send.assigner, ready2 = await reportReady(sb);
      if (!plain && !ready2) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้ใบรายงานและการกำหนดคนกรอก/คนดู (0183)", 503);
      const ready5 = await shareReady(sb), visibility = (VISIBILITY as readonly string[]).includes(String(p.visibility)) ? (p.visibility as Visibility) : "team", cover = text(p.cover, 60);
      if (!ready5 && (visibility !== "team" || cover)) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้ฟอร์มเฉพาะฉันและฟอร์มสาธารณะ (0185)", 503);
      if (visibility === "public") { if (!c.can.publish) throw new PosError("ไม่มีสิทธิ์เปิดแบบฟอร์มเป็นลิงก์สาธารณะ", 403); if (layout !== "standard") throw new PosError("Daily Sales Report มียอดขายของร้าน เปิดเป็นสาธารณะไม่ได้"); }
      if (visibility === "public" && Array.isArray(p.fields) && p.fields.some((x) => takesPhoto((x ?? {}) as FormField)) && !(await linkPhotosReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้รูปในลิงก์สาธารณะ (0188)", 503);
      if (cover && !ASSET.test(cover)) throw new PosError("รูปหัวฟอร์มไม่ถูกต้อง");
      const ready6 = await styleReady(sb), style = (STYLES as readonly string[]).includes(String(p.style)) ? (p.style as FormStyle) : "form"; if (!ready6 && style !== "form") throw new PosError("ฐานข้อมูลยังไม่เปิดใช้ฟอร์มแบบตารางช่อง (0186)", 503);
      const token = visibility === "public" ? { public_token: randomBytes(24).toString("base64url") } : {}, shareCols = ready5 ? { visibility, cover: cover || null, public_opts: cleanPublicOpts(p.public_opts) } : {};
      const row = { brand_id, name, description: text(p.description, 500), fields: cleanFields(p.fields, layout, visibility), pass_pct: pass, updated_by: c.actor, updated_at: now, ...(ready2 ? { layout, access } : {}), ...(ready6 ? { style } : {}), ...shareCols };
      if (!p.id) { const src = ready6 && p.from ? await getForm(uuid(p.from, "เทมเพลต")) : null, r = must(await sb.from("pos_forms").insert({ ...row, ...token, ...(src ? { copied_from: src.id } : {}), created_by: c.actor }).select("id").single(), "สร้างแบบฟอร์ม") as { id: string }; await audit(sb, c, "form_create", "pos_forms", r.id, null, { name, brand_id, visibility, from: src?.id }); return reply({ ok: true, id: r.id }); }
      const old = await getForm(uuid(p.id, "แบบฟอร์ม")); if (!editsTpl(c, old)) throw new PosError("ไม่มีสิทธิ์แก้แบบฟอร์มนี้", 403);
      if (visibility === "me" && old.visibility !== "me") {
        if (old.created_by !== c.actor) throw new PosError("ตั้งเป็น “เฉพาะฉัน” ได้เฉพาะคนที่สร้างแบบฟอร์มนี้", 403);
        const [pl, ru] = await Promise.all([sb.from("pos_form_plans").select("id").eq("form_id", old.id).eq("active", true).limit(1), sb.from("pos_form_runs").select("id").eq("form_id", old.id).gte("run_date", bkkToday()).is("cancelled_at", null).limit(1)]);
        if ((must(pl, "ตรวจตาราง") as unknown[]).length || (must(ru, "ตรวจงาน") as unknown[]).length) throw new PosError("แบบฟอร์มนี้มอบให้สาขาอยู่ ปิดตารางและยกเลิกงานที่ค้างก่อน จึงตั้งเป็นเฉพาะฉันได้", 409);
      }
      const r = must(await sb.from("pos_forms").update({ ...row, ...(old.public_token ? {} : token), version: old.version + 1 }).eq("id", old.id).eq("version", Number(p.version)).select("id"), "บันทึกแบบฟอร์ม") as unknown[]; if (!r.length) throw conflict();
      await audit(sb, c, "form_edit", "pos_forms", old.id, null, { name, version: old.version + 1, access, visibility }, { name: old.name, visibility: old.visibility, fields: old.fields, pass_pct: old.pass_pct, access: old.access });
      return reply({ ok: true, id: old.id });
    }
    if (b.action === "form_active") {
      const f = await getForm(uuid(b.id, "แบบฟอร์ม")); need(editsTpl(c, f));
      if (!b.active && (must(await sb.from("pos_form_plans").select("id").eq("form_id", f.id).eq("active", true).limit(1), "ตรวจตาราง") as unknown[]).length) throw new PosError("ยังมีตารางงานที่ใช้แบบฟอร์มนี้อยู่ ปิดตารางก่อน", 409);
      must(await sb.from("pos_forms").update({ active: !!b.active, updated_by: c.actor, updated_at: now }).eq("id", f.id).select("id"), "บันทึก"); await audit(sb, c, "form_active", "pos_forms", f.id, null, { active: !!b.active });
      return reply({ ok: true });
    }
    if (b.action === "form_link") { // เปลี่ยนลิงก์สาธารณะ: ลิงก์เดิมใช้ไม่ได้ทันที
      const f = await getForm(uuid(b.id, "แบบฟอร์ม")); need(editsTpl(c, f) && c.can.publish); if (f.visibility !== "public") throw new PosError("แบบฟอร์มนี้ไม่ได้เปิดเป็นสาธารณะ");
      const public_token = randomBytes(24).toString("base64url"); must(await sb.from("pos_forms").update({ public_token }).eq("id", f.id).select("id"), "เปลี่ยนลิงก์"); await audit(sb, c, "form_link", "pos_forms", f.id, null, {});
      return reply({ ok: true, public_token });
    }
    if (b.action === "plan_save") {
      need(c.can.plan);
      const p = object(b.plan), row = cleanPlan(p), f = await getForm(row.form_id);
      row.branch_ids.forEach((x) => needBranch(c, x));
      if (!f.active) throw new PosError("แบบฟอร์มนี้ปิดใช้อยู่"); if (f.visibility === "me") throw new PosError("แบบฟอร์มนี้ตั้งเป็นเฉพาะคุณ เปลี่ยนเป็น “ทีม” ก่อนมอบให้สาขา");
      if (f.brand_id) { const m = (await branchBrandMap(row.branch_ids)).map; if (row.branch_ids.some((x) => m[x]?.length && !m[x].includes(f.brand_id!))) throw new PosError("มีสาขาที่ไม่ได้ขายแบรนด์ของแบบฟอร์มนี้"); }
      let saved: Record<string, unknown>;
      if (!p.id) saved = must(await sb.from("pos_form_plans").insert({ ...row, created_by: c.actor, updated_by: c.actor, updated_at: now }).select("*").single(), "สร้างตาราง") as never;
      else {
        const old = (await sb.from("pos_form_plans").select("*").eq("id", uuid(p.id, "ตาราง")).maybeSingle()).data as { id: string; branch_ids: string[]; version: number } | null;
        if (!old) throw new PosError("ไม่พบตาราง", 404); old.branch_ids.forEach((x) => needBranch(c, x));
        const r = must(await sb.from("pos_form_plans").update({ ...row, version: old.version + 1, updated_by: c.actor, updated_at: now }).eq("id", old.id).eq("version", Number(p.version)).select("*"), "บันทึกตาราง") as unknown as Record<string, unknown>[]; if (!r.length) throw conflict(); saved = r[0];
      }
      await audit(sb, c, p.id ? "plan_edit" : "plan_create", "pos_form_plans", String(saved.id), null, row); await rebuildRuns(sb, saved as never);
      return reply({ ok: true, id: saved.id });
    }
    if (b.action === "plan_active") {
      need(c.can.plan);
      const old = (await sb.from("pos_form_plans").select("*").eq("id", uuid(b.id, "ตาราง")).maybeSingle()).data as { id: string; branch_ids: string[]; form_id: string; version: number } | null;
      if (!old) throw new PosError("ไม่พบตาราง", 404); old.branch_ids.forEach((x) => needBranch(c, x));
      if (b.active && !(await getForm(old.form_id)).active) throw new PosError("แบบฟอร์มของตารางนี้ปิดใช้อยู่");
      const r = must(await sb.from("pos_form_plans").update({ active: !!b.active, version: old.version + 1, updated_by: c.actor, updated_at: now }).eq("id", old.id).select("*").single(), "บันทึกตาราง");
      await audit(sb, c, "plan_active", "pos_form_plans", old.id, null, { active: !!b.active }); await rebuildRuns(sb, r as never);
      return reply({ ok: true });
    }
    if (b.action === "run_new") {
      need(c.can.fill); const branch = uuid(b.branch_id, "สาขา"); needBranch(c, branch);
      const f = await getForm(uuid(b.form_id, "แบบฟอร์ม")); if (!f.active) throw new PosError("แบบฟอร์มนี้ปิดใช้อยู่"); if (!formAccess(c, f).fill) throw new PosError("แบบฟอร์มนี้กำหนดคนกรอกไว้ และไม่มีชื่อคุณ", 403);
      return reply({ ok: true, id: await newRun(sb, c, f.id, branch) });
    }

    if (b.action === "run_assign") {
      need(c.can.plan); const f = await getForm(uuid(b.form_id, "แบบฟอร์ม")), day = String(b.day ?? ""), t = dayNum(bkkToday()), ids = [...new Set(Array.isArray(b.branch_ids) ? b.branch_ids.map(String) : [])];
      if (!f.active) throw new PosError("แบบฟอร์มนี้ปิดใช้อยู่"); if (f.visibility === "me") throw new PosError("แบบฟอร์มนี้ตั้งเป็นเฉพาะคุณ เปลี่ยนเป็น “ทีม” ก่อนมอบให้สาขา");
      if (!ids.length || ids.length > 500 || ids.some((x) => !UUID.test(x))) throw new PosError("เลือกสาขาอย่างน้อย 1 สาขา"); ids.forEach((x) => needBranch(c, x));
      if (!DATE.test(day) || Number.isNaN(dayNum(day)) || t - dayNum(day) > 31 || dayNum(day) - t > 60) throw new PosError("เลือกวันได้ย้อนหลังไม่เกิน 31 วัน และล่วงหน้าไม่เกิน 60 วัน");
      if (f.brand_id) { const m = (await branchBrandMap(ids)).map; if (ids.some((x) => m[x]?.length && !m[x].includes(f.brand_id!))) throw new PosError("มีสาขาที่ไม่ได้ขายแบรนด์ของแบบฟอร์มนี้"); }
      // กดซ้ำไม่เบิ้ล: สาขาที่มีงานของแบบฟอร์มนี้ในวันนั้นอยู่แล้วข้ามไป
      const has = new Set((must(await sb.from("pos_form_runs").select("branch_id").eq("form_id", f.id).eq("run_date", day).is("cancelled_at", null).in("branch_id", ids), "ตรวจงานเดิม") as { branch_id: string }[]).map((x) => x.branch_id)), add = ids.filter((x) => !has.has(x));
      const starts = `${day}T09:00:00+07:00`, due = new Date(Math.max(Date.parse(`${day}T23:59:00+07:00`), Date.now() + 24 * 3600_000 * Number(dayNum(day) < t))).toISOString();
      if (add.length) { must(await sb.from("pos_form_runs").insert(add.map((x) => ({ form_id: f.id, branch_id: x, run_date: day, starts_at: starts, due_at: due, created_by: c.actor }))).select("id"), "ส่งงานให้สาขา"); await audit(sb, c, "run_assign", "pos_forms", f.id, null, { day, branches: add }); }
      return reply({ ok: true, added: add.length, skipped: has.size });
    }

    const run = (await sb.from("pos_form_runs").select("*").eq("id", uuid(b.run_id, "งาน")).maybeSingle()).data as { id: string; form_id: string; branch_id: string; run_date: string; starts_at: string; due_at: string; cancelled_at: string | null; history: unknown[] } | null;
    if (!run) throw new PosError("ไม่พบงานนี้ ตารางอาจเปลี่ยนไปแล้ว", 404);
    needBranch(c, run.branch_id);
    const live = async () => (must(await sb.from("pos_form_submissions").select("id,client_id,status,filled_by").eq("run_id", run.id).neq("status", "returned").limit(1), "ตรวจงาน") as unknown as { id: string; client_id: string; status: string; filled_by: string }[])[0] ?? null;

    if (b.action === "run_extend" || b.action === "run_cancel" || b.action === "run_restore") {
      need(c.can.plan); if (await live()) throw new PosError("งานนี้ส่งผลแล้ว", 409);
      const log = (event: string, x: object) => [...(run.history ?? []), { at: now, by: c.actor, by_name: c.name, event, ...x }];
      let patch: Record<string, unknown>;
      if (b.action === "run_extend") { const m = Number(b.minutes); if (!Number.isInteger(m) || m < 15 || m > 10080) throw new PosError("เวลาที่ขยายไม่ถูกต้อง"); const due = new Date(Math.max(Date.now(), Date.parse(run.due_at)) + m * 60_000).toISOString(); patch = { due_at: due, history: log("extend", { from: run.due_at, to: due }) }; }
      else if (b.action === "run_cancel") { const why = text(b.reason, 300); if (why.length < 3) throw new PosError("ใส่เหตุผลอย่างน้อย 3 ตัวอักษร"); patch = { cancelled_at: now, cancel_reason: why, history: log("cancel", { note: why }) }; }
      else patch = { cancelled_at: null, cancel_reason: null, history: log("restore", {}) };
      must(await sb.from("pos_form_runs").update(patch).eq("id", run.id).select("id"), "บันทึก"); await audit(sb, c, b.action, "pos_form_runs", run.id, run.branch_id, { ...patch, history: undefined });
      return reply({ ok: true });
    }
    if (b.action === "submit") {
      need(c.can.fill); const cid = uuid(b.client_id, "รหัสการส่ง"), cur = await live();
      if (cur) { if (cur.client_id === cid) return reply({ ok: true, id: cur.id, duplicate: true }); throw new PosError("มีคนส่งงานนี้ไปแล้ว เปิดดูผลได้เลย", 409); }
      if (run.cancelled_at) throw new PosError("หัวหน้ายกเลิกงานนี้แล้ว", 409);
      if (Date.now() < Date.parse(run.starts_at) - 12 * 3600_000) throw new PosError("ยังไม่ถึงเวลา เริ่มกรอกได้ก่อนเวลา 12 ชั่วโมง");
      const f = await getForm(run.form_id); if (!formAccess(c, f).fill) throw new PosError("แบบฟอร์มนี้กำหนดคนกรอกไว้ และไม่มีชื่อคุณ", 403);
      if (Number(b.form_version) !== f.version) throw new PosError("แบบฟอร์มเพิ่งถูกแก้ไข ระบบโหลดคำถามใหม่ให้ คำตอบเดิมยังอยู่ ตรวจแล้วกดส่งอีกครั้ง", 409);
      const fields = forBranch(f.fields, run.branch_id), a = cleanAnswers(fields, b.answers), ids = Object.values(a).flatMap((x) => x.files ?? []);
      if (ids.some((x) => !UUID.test(x))) throw new PosError("รูปไม่ถูกต้อง");
      const files = new Map((ids.length ? (must(await sb.from("pos_form_files").select("id,field_id").eq("run_id", run.id).is("deleted_at", null).in("id", ids), "ตรวจรูป") as { id: string; field_id: string }[]) : []).map((x) => [x.id, x.field_id]));
      for (const [k, x] of Object.entries(a)) if (x.files) { x.files = x.files.filter((i) => files.get(i) === k); if (!x.files.length) delete x.files; }
      const lack = fields.map((q) => [q, missing(q, a)] as const).find(([, m]) => m);
      if (lack) throw new PosError(lack[1] === "photo" ? `รูปข้อ “${lack[0].label}” ยังไม่ครบ ต้องมีอย่างน้อย ${photoNeed(lack[0], a[lack[0].id])} รูป` : `ยังไม่ได้ตอบข้อ “${lack[0].label}”`);
      const picked = await checkTo(sb, c, f, run.branch_id, b.to); await namePeople(sb, fields, a); const s = scoreOf(fields, a, f.pass_pct);
      for (const [k, v] of Object.entries(await givenValues(sb, c, fields, a, run.branch_id, run.run_date))) a[k] = { v };
      const r = await sb.from("pos_form_submissions").insert({ client_id: cid, run_id: run.id, form_version: f.version, fields, answers: a, score: s.score, max_score: s.max, pct: s.pct, passed: s.passed, fails: s.fails, filled_by: c.actor }).select("id").single();
      if (r.error) throw /duplicate|unique/i.test(r.error.message) ? new PosError("มีคนส่งงานนี้ไปแล้ว เปิดดูผลได้เลย", 409) : new PosError("ส่งไม่สำเร็จ คำตอบยังอยู่ในเครื่อง ลองอีกครั้ง", 503);
      await audit(sb, c, "submit", "pos_form_submissions", String(r.data.id), run.branch_id, { run: run.id, pct: s.pct, passed: s.passed, fails: s.fails });
      const sent = await tell(sb, c, f, run, String(r.data.id), picked).catch((e) => { console.error(`[forms] แจ้งคนรับผล: ${(e as Error).message}`); return 0; });
      return reply({ ok: true, id: r.data.id, pct: s.pct, passed: s.passed, fails: s.fails, sent });
    }
    if (b.action === "send") { // ส่งผลที่ส่งแล้วให้คนอื่นเพิ่ม: คนที่กรอก หรือคนที่ดูผลได้
      need(c.can.send); const cur = await live(), f = await getForm(run.form_id); if (!cur) throw new PosError("งานนี้ยังไม่ได้ส่งผล", 409);
      if (cur.filled_by !== c.actor && !formAccess(c, f).view) throw new PosError("แบบฟอร์มนี้กำหนดคนดูผลไว้ และไม่มีชื่อคุณ", 403);
      const had = new Set(await sentTo(sb, cur.id)), to = (await checkTo(sb, c, f, run.branch_id, b.to)).filter((x) => !had.has(x)); if (!to.length) throw new PosError("เลือกคนที่ยังไม่ได้รับผลนี้อย่างน้อย 1 คน");
      const sent = await tell(sb, c, f, run, cur.id, to, true); await audit(sb, c, "send", "pos_form_submissions", cur.id, run.branch_id, { run: run.id, to });
      return reply({ ok: true, sent });
    }
    if (b.action === "review") {
      need(c.can.review); const cur = await live(), back = b.result === "return", note = text(b.note, 1000); if (!formAccess(c, await getForm(run.form_id)).view) throw new PosError("แบบฟอร์มนี้กำหนดคนดูผลไว้ และไม่มีชื่อคุณ", 403);
      if (!cur || cur.status !== "submitted") throw new PosError("งานนี้ถูกตรวจไปแล้ว หรือยังไม่ได้ส่ง", 409);
      if (cur.filled_by === c.actor) throw new PosError("ตรวจงานที่ตัวเองกรอกไม่ได้ ให้คนอื่นตรวจ", 403);
      if (back && note.length < 3) throw new PosError("บอกพนักงานว่าต้องแก้อะไร อย่างน้อย 3 ตัวอักษร");
      const r = must(await sb.from("pos_form_submissions").update({ status: back ? "returned" : "reviewed", reviewed_by: c.actor, reviewed_at: now, review_note: note || null }).eq("id", cur.id).eq("status", "submitted").select("id"), "บันทึกผลตรวจ") as unknown[];
      if (!r.length) throw conflict();
      await audit(sb, c, back ? "return" : "review", "pos_form_submissions", cur.id, run.branch_id, { run: run.id, note });
      return reply({ ok: true });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
