// /api/forms/share — แชร์ใบผลลัพธ์ของงานที่ส่งแล้วเป็นลิงก์สาธารณะ (ภาพนิ่ง ลงลายเซ็น หมดอายุ ปิดได้ · ตาราง pos_report_snapshots 0079)
//   GET ?run= ลิงก์ที่ยังใช้ได้ของใบนี้ · POST {run_id, days} สร้าง · DELETE ?id= ปิดลิงก์
//   สิทธิ์: report.share + ต้องเปิดดูใบนั้นได้เอง · เนื้อหาประกอบที่เซิร์ฟเวอร์เท่านั้น ยอดขายตามสิทธิ์ของคนแชร์
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { signDocToken } from "@/lib/server/doc-token";
import { dailyReports, reportReady } from "@/lib/server/daily-sales";
import { formRunDetail, formsReady, loadFormRuns, must, namesOf, needBranch, storeCtx, type StoreCtx } from "@/lib/server/forms";
import { resultRows, type SharedResult } from "@/lib/form-result";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const DAY = 86400_000, key = (run: string) => `form:${run}`;
type Snap = { id: string; report: string; created_by: string; created_at: string; expires_at: string; view_count: number | null; revoked_at: string | null };
const COLS = "id,report,created_by,created_at,expires_at,view_count,revoked_at";

async function ctx(req: NextRequest) {
  const c = await storeCtx(req), sb = supabaseAdmin();
  if (!c.can.share || !c.actor) throw new PosError("ไม่มีสิทธิ์แชร์รายงานเป็นลิงก์", 403);
  if (!(await formsReady(sb))) throw new PosError("ระบบฟอร์มยังไม่เปิดใช้", 409);
  return { c, sb };
}
/** งานที่คนนี้เปิดดูผลได้ */
async function seen(sb: SupabaseClient, c: StoreCtx, id: string | null | undefined) {
  if (!id || !UUID.test(id)) throw new PosError("รหัสงานไม่ถูกต้อง");
  const [r] = await loadFormRuns(sb, c, { branches: null, id }); if (!r) throw new PosError("ไม่พบงานนี้", 404);
  needBranch(c, r.branch_id); if (!r.mine.view) throw new PosError("แบบฟอร์มนี้กำหนดคนดูผลไว้ และไม่มีชื่อคุณ", 403);
  return r;
}
const out = (c: StoreCtx, x: Snap, by: string | null) => ({ id: x.id, url: `/share/result/${signDocToken("form_result", x.id, (Date.parse(x.expires_at) - Date.now()) / DAY)}`, created_at: x.created_at, expires_at: x.expires_at, views: x.view_count ?? 0, by, can_revoke: x.created_by === c.actor || c.can.review });

export async function GET(req: NextRequest) {
  try {
    const { c, sb } = await ctx(req), run = await seen(sb, c, req.nextUrl.searchParams.get("run"));
    const rows = (must(await sb.from("pos_report_snapshots").select(COLS).eq("report", key(run.id)).is("revoked_at", null).gte("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(50), "อ่านลิงก์") as unknown as Snap[]).filter((x) => x.created_by === c.actor || c.can.review);
    const names = await namesOf(sb, rows.map((x) => x.created_by));
    return reply({ links: rows.map((x) => out(c, x, names.get(x.created_by) ?? null)) });
  } catch (e) { return fail(e); }
}
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const { c, sb } = await ctx(req), b = object(await req.json()), run = await seen(sb, c, b.run_id as string), days = Number(b.days ?? 30);
    if (!Number.isInteger(days) || days < 1 || days > 90) throw new PosError("ลิงก์ใช้ได้ 1–90 วัน");
    const d = await formRunDetail(sb, c, run.id); if (!d.submission) throw new PosError("แชร์ได้หลังส่งแบบฟอร์มแล้ว", 409);
    const title = `${run.form_name} · ${run.branch_name} · ${run.run_date}`.slice(0, 120); let payload: SharedResult;
    if (run.layout === "daily_sales" && (await reportReady(sb))) {
      const [r] = await dailyReports(sb, c, { branches: [run.branch_id], from: run.run_date, to: run.run_date, runId: run.id }); if (!r) throw new PosError("ไม่พบใบรายงานของงานนี้", 404);
      // ลิงก์สาธารณะไม่ต้องรู้รหัสภายใน
      payload = { title, kind: "daily", report: { ...r, key: "shared", branch_id: "", brand_id: null, run_id: null, by: null } };
    } else {
      const photos: Record<string, string[]> = {}; for (const f of d.files) (photos[f.field_id] ??= []).push(f.id);
      const s = d.submission, brand = run.brand_id ? ((await sb.from("brands").select("name").eq("id", run.brand_id).maybeSingle()).data as { name: string } | null)?.name ?? null : null;
      payload = { title, kind: "form", result: { form: run.form_name, branch: run.branch_name, brand, day: run.run_date, by: run.by, at: run.at, reviewed_by: s.reviewed_by, score: s.pct === null ? null : { pct: s.pct, score: s.score, max: s.max, passed: s.passed, pass_pct: d.form.pass_pct }, style: d.style, rows: resultRows({ fields: d.fields, answers: d.answers, auto: d.auto, failed: s.failed, photos }) } };
    }
    const x = must(await sb.from("pos_report_snapshots").insert({ report: key(run.id), title, payload, created_by: c.actor, expires_at: new Date(Date.now() + days * DAY).toISOString() }).select(COLS).single(), "สร้างลิงก์") as unknown as Snap;
    await sb.from("audit_logs").insert({ action: "form_result_share", actor_id: c.actor, actor_name: c.name, branch_id: run.branch_id, ref_table: "pos_report_snapshots", ref_id: x.id, before_data: null, after_data: { run_id: run.id, days, expires_at: x.expires_at } });
    return reply({ link: out(c, x, c.name) });
  } catch (e) { return fail(e); }
}
export async function DELETE(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const { c, sb } = await ctx(req), id = req.nextUrl.searchParams.get("id") ?? ""; if (!UUID.test(id)) throw new PosError("รหัสลิงก์ไม่ถูกต้อง");
    const x = must(await sb.from("pos_report_snapshots").select(COLS).eq("id", id).maybeSingle(), "อ่านลิงก์") as unknown as Snap | null;
    if (!x?.report.startsWith("form:")) throw new PosError("ไม่พบลิงก์นี้", 404);
    if (x.created_by !== c.actor) { if (!c.can.review) throw new PosError("ปิดได้เฉพาะลิงก์ที่คุณสร้าง", 403); await seen(sb, c, x.report.slice(5)); }
    must(await sb.from("pos_report_snapshots").update({ revoked_at: new Date().toISOString() }).eq("id", id).select("id"), "ปิดลิงก์");
    await sb.from("audit_logs").insert({ action: "form_result_unshare", actor_id: c.actor, actor_name: c.name, branch_id: null, ref_table: "pos_report_snapshots", ref_id: id, before_data: null, after_data: { run_id: x.report.slice(5) } });
    return reply({ ok: true });
  } catch (e) { return fail(e); }
}
