// /api/forms/send — เลือกว่าส่งผลฟอร์มให้ใคร (0187)
//   GET ?run=<id>   คนรับตามที่ตั้งไว้ · คนที่น่าจะส่งให้ (แนะนำ ไม่เลือกให้) · ชุดคนรับของสาขา · รายชื่อที่เลือกได้     สิทธิ์กรอกหรือดูฟอร์มนี้
//   POST {action:"set_save", branch_id, name, people}   บันทึกชุดของสาขา (ชื่อเดิม = แทนชุดเดิม)                    สิทธิ์ form.send
//   POST {action:"set_remove", id}                      เอาชุดออก (เก็บไว้ในฐาน กู้คืนได้)                            สิทธิ์ form.send
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { MAX_TO } from "@/lib/form-send";
import { sendInfo, sendReady } from "@/lib/server/form-send";
import { staffOf } from "@/lib/server/job-people";
import { formAccess, must, needBranch, seesTpl, storeCtx } from "@/lib/server/forms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);

export async function GET(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), id = req.nextUrl.searchParams.get("run") ?? ""; if (!UUID.test(id)) throw new PosError("รหัสงานไม่ถูกต้อง");
    const run = (await sb.from("pos_form_runs").select("id,form_id,branch_id").eq("id", id).maybeSingle()).data as { id: string; form_id: string; branch_id: string } | null; if (!run) throw new PosError("ไม่พบงานนี้", 404);
    needBranch(c, run.branch_id);
    const f = (await sb.from("pos_forms").select("*").eq("id", run.form_id).maybeSingle()).data as { id: string; brand_id: string | null; access?: unknown; visibility?: string; created_by?: string | null } | null; if (!f || !seesTpl(c, f)) throw new PosError("ไม่พบแบบฟอร์ม", 404);
    const sub = (must(await sb.from("pos_form_submissions").select("id,filled_by").eq("run_id", run.id).neq("status", "returned").limit(1), "อ่านผล") as { id: string; filled_by: string }[])[0] ?? null, a = formAccess(c, f);
    const mayUse = sub ? sub.filled_by === c.actor || (a.view && (c.can.fill || c.can.results || c.can.review)) : c.can.fill && a.fill;
    if (!mayUse) throw new PosError("ไม่มีสิทธิ์ดูคนรับผลของงานนี้", 403);
    return reply(await sendInfo(sb, c, f, run, sub?.id ?? null));
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req), sb = supabaseAdmin(), b = object(await req.json()), now = new Date().toISOString();
    if (!c.can.send || !c.actor) throw new PosError("ไม่มีสิทธิ์จัดการชุดคนรับผล", 403);
    if (!(await sendReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้การเลือกคนรับผล (0187)", 503);
    const log = (event: string, id: string, branch: string, x: object) => sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, branch_id: branch, ref_table: "pos_form_send_sets", ref_id: id, before_data: null, after_data: { event, ...x } });
    if (b.action === "set_save") {
      const branch = String(b.branch_id), name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ").slice(0, 60) : "", people = [...new Set(Array.isArray(b.people) ? b.people.map(String) : [])];
      if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง"); needBranch(c, branch);
      if (name.length < 2) throw new PosError("ตั้งชื่อชุดอย่างน้อย 2 ตัวอักษร");
      if (!people.length || people.length > MAX_TO || people.some((x) => !UUID.test(x))) throw new PosError(`ชุดหนึ่งมีได้ 1–${MAX_TO} คน`);
      const ok = new Set((await staffOf(sb, [branch])).map((p) => p.id)); if (people.some((x) => !ok.has(x))) throw new PosError("มีคนที่เข้าถึงสาขานี้ไม่ได้อยู่ในรายชื่อ");
      const all = must(await sb.from("pos_form_send_sets").select("id,name").eq("branch_id", branch).is("archived_at", null).limit(60), "อ่านชุดคนรับ") as { id: string; name: string }[], old = all.find((s) => s.name.toLowerCase() === name.toLowerCase());
      if (!old && all.length >= 20) throw new PosError("สาขานี้มีชุดครบ 20 ชุดแล้ว เอาชุดที่ไม่ใช้ออกก่อน");
      const row = { name, people, updated_by: c.actor, updated_at: now };
      const r = must(old ? await sb.from("pos_form_send_sets").update(row).eq("id", old.id).select("id").single() : await sb.from("pos_form_send_sets").insert({ ...row, branch_id: branch, created_by: c.actor }).select("id").single(), "บันทึกชุดคนรับ") as { id: string };
      await log(old ? "send_set_edit" : "send_set_create", r.id, branch, { name, people }); return reply({ ok: true, id: r.id, replaced: !!old });
    }
    if (b.action === "set_remove") {
      const id = String(b.id), s = UUID.test(id) ? ((await sb.from("pos_form_send_sets").select("id,name,branch_id").eq("id", id).is("archived_at", null).maybeSingle()).data as { id: string; name: string; branch_id: string } | null) : null;
      if (!s) throw new PosError("ไม่พบชุดนี้ อาจถูกเอาออกไปแล้ว", 404); needBranch(c, s.branch_id);
      must(await sb.from("pos_form_send_sets").update({ archived_at: now, updated_by: c.actor, updated_at: now }).eq("id", id).select("id"), "เอาชุดออก"); await log("send_set_remove", id, s.branch_id, { name: s.name }); return reply({ ok: true });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
