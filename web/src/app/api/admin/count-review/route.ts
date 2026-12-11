// =====================================================================
// /api/admin/count-review — หัวหน้า/ผู้ดูแลสาขาตรวจผลนับสต๊อกที่หลังบ้าน (0163)
//   GET                 → คิว "รออนุมัติการนับ" (สถานะ review) + ที่ส่งกลับให้นับซ้ำ (recount) ของสาขาในขอบเขต
//   GET ?id=<session>   → รายละเอียดเต็ม: หัวรอบ · รายสินค้า (ควรมี/นับได้/ต่าง/มูลค่า/SN) · เหตุผล · บันทึกการสแกนรายชิ้น · ไฟล์แนบ (signed URL 1 ชม.)
//   POST {action:"approve", id, note?}                 อนุมัติ → ปรับสต๊อกตามผลต่าง (pos_count_approve · ครั้งเดียว · ผู้อนุมัติ ≠ ผู้นับ)
//        {action:"recount", id, product_ids[], note}   ส่งกลับให้นับซ้ำเฉพาะรายการที่เลือก (pos_count_request_recount)
//        {action:"reject",  id, note}                  ไม่อนุมัติ = ยกเลิกรอบ ไม่ปรับสต๊อก (pos_count_cancel)
//   สิทธิ์: inventory.count_approve + สาขาอยู่ในขอบเขต · POST ต้อง same-origin · ทุกการกระทำลง audit_logs (ในฟังก์ชัน)
//   Blind ไม่เกี่ยว — รอบที่ถึงคิวนี้ส่งตรวจแล้วเสมอ
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID, object } from "@/lib/server/sale-validation";
import { approvalGate } from "@/lib/count-approval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const BUCKET = "count-evidence";
const MSG: [string, string][] = [
  ["approver_must_differ_from_counter", "ผู้อนุมัติต้องไม่ใช่ผู้ที่นับรายการในรอบนี้"],
  ["count_wrong_status", "สถานะรอบนับเปลี่ยนไปแล้ว — รีเฟรชหน้า"],
  ["count_recount_pick_lines", "เลือกรายการที่ต้องนับซ้ำอย่างน้อย 1 รายการ"],
  ["count_recount_note_required", "ระบุเหตุผลที่ให้นับซ้ำ (อย่างน้อย 3 ตัวอักษร)"],
  ["count_cancel_reason_required", "ระบุเหตุผลที่ไม่อนุมัติ (อย่างน้อย 3 ตัวอักษร)"],
  ["count_negative_result", "ปรับแล้วสต๊อกจะติดลบ — ให้นับซ้ำก่อน"],
  ["count_already_posted", "รอบนี้อนุมัติแล้ว"],
  ["employee_access_revoked", "บัญชีพนักงานถูกระงับ"],
];
const friendly = (m: string) => MSG.find(([k]) => m.includes(k))?.[1] ?? m;

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "inventory.count_approve")) throw new PosError("ต้องมีสิทธิ์อนุมัติผลนับสต๊อก", 403);
  return { actor: authz.employee_id ?? null, branches: await visibleBranchIds(authz) };
}
const nameOf = (e: { first_name?: string | null; last_name?: string | null; nickname?: string | null }) => [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname || "—";

export async function GET(req: NextRequest) {
  try {
    const c = await ctx(req);
    const sb = supabaseAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      if (!UUID.test(id)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
      const s = (await sb.from("pos_count_sessions").select("*").eq("id", id).maybeSingle()).data;
      if (!s) throw new PosError("ไม่พบรอบนับ", 404);
      if (c.branches !== null && !c.branches.includes(s.branch_id)) throw new PosError("สาขานี้อยู่นอกขอบเขตของคุณ", 403);
      const [lines, photos, br, run] = await Promise.all([
        sb.from("pos_count_lines").select("*").eq("session_id", id).order("sku"),
        sb.from("pos_count_photos").select("id,product_id,path,mime,note,taken_by,taken_at,file_name,size_bytes").eq("session_id", id).is("deleted_at", null).order("taken_at"),
        sb.from("branches").select("name,name_th,code").eq("id", s.branch_id).maybeSingle(),
        s.run_id ? sb.from("pos_count_runs").select("id,plan_id,run_date,starts_at,due_at").eq("id", s.run_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (lines.error) throw new PosError("อ่านรายการนับไม่สำเร็จ", 503);
      const plan = run.data ? (await sb.from("pos_count_plans").select("name").eq("id", (run.data as { plan_id: string }).plan_id).maybeSingle()).data : null;
      const people = new Set<string>([s.created_by, s.submitted_by, s.approved_by, s.cancelled_by].filter(Boolean));
      for (const l of lines.data ?? []) { for (const k of ["count1_by", "count2_by"]) if (l[k]) people.add(l[k]); if (l.reason?.by) people.add(l.reason.by); for (const e of (l.scan_log ?? []) as { by?: string }[]) if (e.by) people.add(e.by); }
      for (const p of photos.data ?? []) if (p.taken_by) people.add(p.taken_by as string);
      const emps = people.size ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", [...people])).data ?? []) : [];
      const names = Object.fromEntries(emps.map((e) => [e.id, nameOf(e)]));
      const list = photos.data ?? [];
      const signed = list.length ? await sb.storage.from(BUCKET).createSignedUrls(list.map((r) => r.path as string), 3600) : { data: [] as { signedUrl: string }[] };
      return reply({
        session: s, lines: lines.data ?? [], names,
        branch: br.data ? { name: br.data.name_th || br.data.name, code: br.data.code } : null,
        run: run.data ? { ...(run.data as object), plan_name: plan?.name ?? "" } : null,
        files: list.map((r, i) => ({ id: r.id, product_id: r.product_id, mime: r.mime, note: r.note, file_name: r.file_name, size_bytes: r.size_bytes, taken_by_name: r.taken_by ? names[r.taken_by as string] ?? null : null, taken_at: r.taken_at, url: signed.data?.[i]?.signedUrl ?? null })),
        me: c.actor,
      });
    }
    let q = sb.from("pos_count_sessions").select("id,count_no,branch_id,status,count_kind,blind,mode,run_id,created_by,created_at,submitted_by,submitted_at").in("status", ["review", "recount"]).order("submitted_at", { ascending: true, nullsFirst: false }).limit(200);
    if (c.branches !== null) q = q.in("branch_id", c.branches.length ? c.branches : ["00000000-0000-0000-0000-000000000000"]);
    const ss = await q;
    if (ss.error) throw new PosError("อ่านคิวไม่สำเร็จ", 503);
    const rows = ss.data ?? [];
    const ids = rows.map((r) => r.id);
    const [lines, brs, runs, files] = await Promise.all([
      ids.length ? sb.from("pos_count_lines").select("session_id,variance,variance_value,skipped,reason,needs_recount").in("session_id", ids).limit(100000) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      rows.length ? sb.from("branches").select("id,name,name_th").in("id", [...new Set(rows.map((r) => r.branch_id))]) : Promise.resolve({ data: [] as { id: string; name: string; name_th: string | null }[] }),
      rows.some((r) => r.run_id) ? sb.from("pos_count_runs").select("id,plan_id").in("id", rows.map((r) => r.run_id).filter(Boolean) as string[]) : Promise.resolve({ data: [] as { id: string; plan_id: string }[] }),
      ids.length ? sb.from("pos_count_photos").select("session_id").in("session_id", ids).is("deleted_at", null).limit(20000) : Promise.resolve({ data: [] as { session_id: string }[] }),
    ]);
    const plans = (runs.data ?? []).length ? ((await sb.from("pos_count_plans").select("id,name").in("id", [...new Set((runs.data ?? []).map((r) => r.plan_id))])).data ?? []) : [];
    const PN = new Map(plans.map((p) => [p.id, p.name])), RP = new Map((runs.data ?? []).map((r) => [r.id, r.plan_id]));
    const B = new Map((brs.data ?? []).map((b) => [b.id, b.name_th || b.name]));
    const who = [...new Set(rows.map((r) => r.submitted_by ?? r.created_by).filter(Boolean))] as string[];
    const E = new Map((who.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", who)).data ?? []) : []).map((e) => [e.id, nameOf(e)]));
    const agg: Record<string, { lines: number; diff: number; minus: number; plus: number; value: number; reasons: number; recount: number; files: number }> = {};
    for (const id2 of ids) agg[id2] = { lines: 0, diff: 0, minus: 0, plus: 0, value: 0, reasons: 0, recount: 0, files: 0 };
    for (const l of (lines.data ?? []) as { session_id: string; variance: number | null; variance_value: number | null; skipped: boolean; reason: unknown; needs_recount: boolean }[]) {
      const a = agg[l.session_id]; a.lines++;
      const v = Number(l.variance ?? 0);
      if (!l.skipped && v) { a.diff++; if (v < 0) a.minus += -v; else a.plus += v; a.value += Number(l.variance_value ?? 0); }
      if (l.reason) a.reasons++;
      if (l.needs_recount) a.recount++;
    }
    for (const f of (files.data ?? []) as { session_id: string }[]) agg[f.session_id].files++;
    return reply({
      rows: rows.map((r) => ({ ...r, branch_name: B.get(r.branch_id) ?? "", plan_name: r.run_id ? PN.get(RP.get(r.run_id) ?? "") ?? "" : "", by_name: E.get(r.submitted_by ?? r.created_by) ?? "", ...agg[r.id] })),
    });
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "อ่านไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await ctx(req);
    if (!c.actor) throw new PosError("บัญชีนี้ยังไม่ผูกกับพนักงาน — อนุมัติไม่ได้", 403);
    const b = object(await req.json());
    if (!UUID.test(b.id)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
    const sb = supabaseAdmin();
    const s = (await sb.from("pos_count_sessions").select("branch_id,status").eq("id", b.id).maybeSingle()).data;
    if (!s) throw new PosError("ไม่พบรอบนับ", 404);
    if (c.branches !== null && !c.branches.includes(s.branch_id)) throw new PosError("สาขานี้อยู่นอกขอบเขตของคุณ", 403);
    // ผู้อนุมัติ/สั่งนับซ้ำ/ไม่อนุมัติ ต้องผ่านด่านเดียวกัน: สิทธิ์ + ขอบเขตสาขา + ไม่ใช่ผู้นับ + รอบรอตรวจทาน (0164)
    if (b.action === "reopen") {
      // เปิดให้แก้ไขหลังอนุมัติ (0165) = สร้างรอบแก้ไข — ผู้มีสิทธิ์อนุมัติ + สาขาในขอบเขต (ตรวจแล้วด้านบน) + ต้องมีเหตุผล
      if (s.status !== "approved") throw new PosError("เปิดให้แก้ไขได้เฉพาะรอบที่อนุมัติแล้ว", 409);
      const { data, error } = await sb.rpc("pos_count_reopen", { p_actor: c.actor, p_session: b.id, p_reason: typeof b.note === "string" ? b.note.trim().slice(0, 500) : "" });
      if (error) throw new PosError(error.message.includes("count_reopen_reason_required") ? "ระบุเหตุผลที่เปิดให้แก้ไข (อย่างน้อย 3 ตัวอักษร)" : error.message.includes("count_overlap") ? "มีรอบนับที่ยังไม่ปิดของสินค้าเหล่านี้อยู่แล้ว" : friendly(error.message), 409);
      return reply(data);
    }
    const cl = (await sb.from("pos_count_lines").select("count1_by,count2_by").eq("session_id", b.id).limit(10000)).data ?? [];
    const gate = approvalGate({ signedIn: true, employeeId: c.actor, canApprove: true, branches: c.branches }, { branch_id: s.branch_id, status: s.status, counters: cl.flatMap((x) => [x.count1_by, x.count2_by]) });
    if (!gate.ok) throw new PosError(gate.message[0], gate.code === "not_in_review" ? 409 : 403);
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    const call = async (fn: string, args: Record<string, unknown>) => {
      const { data, error } = await sb.rpc(fn, args);
      if (error) throw new PosError(friendly(error.message), 409);
      return data;
    };
    let res: unknown;
    if (b.action === "approve") {
      res = await call("pos_count_approve", { p_actor: c.actor, p_session: b.id, p_note: note || null });
      await sb.rpc("pos_count_review_task", { p_actor: c.actor, p_session: b.id, p_open: false }).then(() => null, () => null);
    } else if (b.action === "recount") {
      const pids = Array.isArray(b.product_ids) ? b.product_ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)).slice(0, 5000) : [];
      res = await call("pos_count_request_recount", { p_actor: c.actor, p_session: b.id, p_products: pids, p_note: note });
      await sb.rpc("pos_count_review_task", { p_actor: c.actor, p_session: b.id, p_open: false }).then(() => null, () => null);
    } else if (b.action === "reject") {
      res = await call("pos_count_cancel", { p_actor: c.actor, p_session: b.id, p_reason: note ? `ไม่อนุมัติ: ${note}` : "" });
      await sb.rpc("pos_count_review_task", { p_actor: c.actor, p_session: b.id, p_open: false }).then(() => null, () => null);
    } else throw new PosError("ไม่รู้จักคำสั่ง");
    return reply(res);
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
  }
}
