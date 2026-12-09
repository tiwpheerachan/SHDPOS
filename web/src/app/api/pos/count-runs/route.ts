// /api/pos/count-runs — รอบนับสต๊อกตามตาราง (0144) ฝั่งหน้าร้าน · "งานของฉัน › รอบนับสต๊อก"
//   GET  ?branch_id=<uuid>|all   → สร้างรอบล่วงหน้า (idempotent) แล้วคืนรอบของสาขา วันนี้−7 … วันนี้+14 + can_approve
//                                   (all = ทุกสาขาที่มองเห็น ใช้นับป้ายแจ้งเตือนในหลังบ้าน)
//   GET  ?branch_id=…&from=YYYY-MM-DD&to=YYYY-MM-DD&plans=1   → ช่วงที่ปฏิทินเห็น (≤ 62 วัน) + ตารางนับแบบย่อ (คำนวณวัน "ตามแผน")
//                                   ตารางนับตัดเหลือเฉพาะสาขาที่มองเห็น
//   GET  ?run_id=<uuid>[&ow=1]   → รายละเอียดรอบ (รูป · รายสินค้า · Blind) / ยอดคลังกลาง — ต้องมี inventory.count ในสาขาของรอบ (403 ถ้านอกขอบเขต)
//   POST {action:"start", run_id, kind:"qty"|"sn"} → pos_count_run_start (คนแรกที่กด = ผู้รับผิดชอบ · คนอื่นได้รอบเดิมกลับไปช่วยนับ)
//   GET  ?run_id=&ai=1            → ผล "AI สืบหาสาเหตุผลต่าง" ที่เก็บไว้ (0146) + can_run
//   POST {action:"ai_analyze", run_id} → วิเคราะห์ใหม่ (สิทธิ์ inventory.count_ai ในสาขาของรอบ · อ่านอย่างเดียว ไม่แตะสต๊อก)
//   สิทธิ์: inventory.count ในสาขาของรอบ
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { object, UUID } from "@/lib/server/sale-validation";
import { ensureRuns, loadRuns, loadRunDetail, runBranch } from "@/lib/server/count-runs";
import { owCentral } from "@/lib/server/count-central";
import { analyzeCount, cachedCountAi } from "@/lib/server/count-ai";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

// แปลรหัส error จากฐานข้อมูลเป็นข้อความที่พนักงานเข้าใจ (แบบเดียวกับ /api/pos/count)
const MSG: [string, string][] = [
  ["count_run_not_found", "ไม่พบรอบนับนี้ — รีเฟรชหน้า"],
  ["count_run_cancelled", "หัวหน้ายกเลิกรอบนับนี้แล้ว"],
  ["count_run_too_early", "ยังไม่ถึงเวลานับ (เริ่มได้ก่อนเวลา 12 ชม.)"],
  ["count_invalid_kind", "เลือกวิธีนับก่อน (นับแบบกล่อง หรือ นับแบบ SN)"],
  ["count_overlap", "มีรอบนับที่ยังไม่ปิดซึ่งรวมสินค้าเหล่านี้อยู่แล้ว — ปิดหรือยกเลิกรอบเดิมก่อน"],
  ["count_has_active_checkout", "มีตะกร้าที่กำลังชำระเงินของสินค้าในรอบนี้ — รอให้ขายเสร็จก่อนแล้วกดเริ่มอีกครั้ง"],
  ["count_empty_scope", "ไม่พบสินค้าในขอบเขตของตารางนับนี้ (สาขายังไม่มีสต๊อก) — แจ้งหัวหน้า"],
  ["count_scope_too_large", "ขอบเขตใหญ่เกิน 5,000 รายการ — แจ้งหัวหน้าให้แบ่งตารางนับ"],
  ["count_invalid_mode", "ตั้งค่าตารางนับไม่ถูกต้อง — แจ้งหัวหน้า"],
  ["count_invalid_scope", "ตั้งค่าขอบเขตตารางนับไม่ถูกต้อง — แจ้งหัวหน้า"],
  ["employee_access_revoked", "บัญชีพนักงานถูกระงับ"],
];
const friendly = (m: string) => { const hit = MSG.find(([k]) => m.includes(k)); return hit ? hit[1] + (m.includes(": ") ? ` (${m.split(": ").pop()})` : "") : m; };

const BKK = 7 * 3600_000;
const bkkDate = (t: number) => new Date(t + BKK).toISOString().slice(0, 10);

async function getHandler(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    const sp = req.nextUrl.searchParams;
    const runId = sp.get("run_id");
    if (runId) {
      if (!UUID.test(runId)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
      const br = await runBranch(sb, runId);
      if (!br) throw new PosError("ไม่พบรอบนับนี้", 404);
      const ctx = await posContext(req, "inventory.count", br); // สาขานอกขอบเขต → 403
      const d = await loadRunDetail(sb, runId, { actorId: ctx.actorId, canApprove: hasPerm(ctx.profile.email, ctx.authz, "inventory.count_approve") });
      if (!d) throw new PosError("ไม่พบรอบนับนี้", 404);
      if (sp.get("ow") === "1") return reply(d.session ? await owCentral(d.session.id, br, !d.hidden) : { linked: false, items: [] });
      if (sp.get("ai") === "1") return reply({ ai: d.session && !d.hidden ? await cachedCountAi(sb, d.session.id) : null, can_run: hasPerm(ctx.profile.email, ctx.authz, "inventory.count_ai") });
      return reply(d);
    }
    const branch = sp.get("branch_id") ?? "";
    let branchIds: string[] | undefined;
    let canApprove = false, me: string | null = null;
    if (branch === "all") {
      // ทุกสาขาที่มองเห็น (ป้ายแจ้งเตือน) — ต้องมีสิทธิ์นับ
      const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
      if (!profile) throw new PosError("กรุณาเข้าสู่ระบบอีกครั้ง", 401);
      const authz = await resolveAuthz(profile);
      if (!authz.allowed || !hasPerm(profile.email, authz, "inventory.count")) throw new PosError("ไม่มีสิทธิ์ทำรายการนี้", 403);
      const vis = await visibleBranchIds(authz);
      branchIds = vis ?? undefined;
      canApprove = hasPerm(profile.email, authz, "inventory.count_approve");
      me = authz.employee_id ?? null;
    } else {
      if (!UUID.test(branch)) throw new PosError("ระบุสาขาไม่ถูกต้อง");
      const ctx = await posContext(req, "inventory.count", branch);
      branchIds = [branch];
      canApprove = hasPerm(ctx.profile.email, ctx.authz, "inventory.count_approve");
      me = ctx.actorId;
    }
    try { await ensureRuns(sb); } catch (e) { throw new PosError(`สร้างรอบนับตามตารางไม่สำเร็จ — ตรวจ migration 0144 (${e instanceof Error ? e.message : e})`, 503); }
    const now = Date.now();
    const DATE = /^\d{4}-\d{2}-\d{2}$/;
    let from = bkkDate(now - 7 * 86400_000), to = bkkDate(now + 14 * 86400_000);
    if (DATE.test(sp.get("from") ?? "") && DATE.test(sp.get("to") ?? "")) {
      from = sp.get("from")!; to = sp.get("to")!;
      if (to < from) throw new PosError("ช่วงวันที่ไม่ถูกต้อง");
      const span = (Date.parse(to) - Date.parse(from)) / 86400_000;
      if (span > 62) to = bkkDate(Date.parse(from) + 62 * 86400_000 - BKK);
    }
    const runs = await loadRuns(sb, { branchIds, from, to });
    let plans: unknown[] | undefined;
    if (sp.get("plans") === "1") {
      const pr = await sb.from("pos_count_plans").select("id,name,count_kind,freq,every,weekdays,monthdays,start_date,end_date,start_time,window_min,active,branch_ids").eq("active", true).limit(500);
      plans = (pr.data ?? []).map((p) => ({ ...p, start_time: String(p.start_time ?? "").slice(0, 5), branch_ids: ((p.branch_ids as string[]) ?? []).filter((x) => !branchIds || branchIds.includes(x)) }))
        .filter((p) => p.branch_ids.length);
    }
    const names = [...new Map(runs.map((r) => [r.branch_id, r.branch_name])).entries()].map(([id, name]) => ({ id, name }));
    return reply({ runs, plans, branches: names, can_approve: canApprove, me, now: new Date(now).toISOString(), from, to });
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ผิดพลาด" }, e instanceof PosError ? e.status : 400);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = object(await req.json());
    if (b.action === "ai_analyze") {
      const rid = String(b.run_id ?? "");
      if (!UUID.test(rid)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
      const sb0 = supabaseAdmin();
      const rr = (await sb0.from("pos_count_runs").select("branch_id,session_id").eq("id", rid).maybeSingle()).data;
      if (!rr) throw new PosError("ไม่พบรอบนับนี้", 404);
      const actx = await posContext(req, "inventory.count", rr.branch_id as string); // สาขานอกขอบเขต → 403
      if (!hasPerm(actx.profile.email, actx.authz, "inventory.count_ai")) throw new PosError("ไม่มีสิทธิ์ใช้ AI สืบหาสาเหตุผลต่าง", 403);
      if (!rr.session_id) throw new PosError("รอบนี้ยังไม่มีผลนับ");
      try { return reply({ ai: await analyzeCount(sb0, rr.session_id as string, actx.actorId) }); }
      catch (e) { const m = e instanceof Error ? e.message : String(e); throw new PosError(m.includes("count_not_submitted") ? "วิเคราะห์ได้หลังส่งตรวจแล้ว" : m, m.includes("count_not_submitted") ? 409 : 503); }
    }
    if (b.action !== "start") throw new PosError("ไม่รู้จักคำสั่ง");
    const runId = String(b.run_id ?? "");
    if (!UUID.test(runId)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
    const sb = supabaseAdmin();
    const run = await sb.from("pos_count_runs").select("branch_id").eq("id", runId).maybeSingle();
    if (run.error) throw new PosError("อ่านรอบนับไม่สำเร็จ — ตรวจ migration 0144", 503);
    if (!run.data) throw new PosError("ไม่พบรอบนับนี้ — รีเฟรชหน้า", 404);
    const ctx = await posContext(req, "inventory.count", run.data.branch_id as string);
    const kind = b.kind === "qty" || b.kind === "sn" ? b.kind : null;
    const { data, error } = await sb.rpc("pos_count_run_start", { p_actor: ctx.actorId, p_run: runId, p_kind: kind });
    if (error) throw new PosError(friendly(error.message), 409);
    const res = object(data);
    // รอบเดิมที่คนอื่นเริ่มไว้แล้ว → บอกชื่อผู้รับผิดชอบ (คนนี้ช่วยนับต่อได้)
    let claimedByName: string | null = null;
    if (res.existing && typeof res.claimed_by === "string" && res.claimed_by !== ctx.actorId) {
      const e = (await sb.from("employees").select("first_name,last_name,nickname").eq("id", res.claimed_by).maybeSingle()).data;
      claimedByName = e ? ((e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")) : null;
    }
    return reply({ ...res, session_id: res.session_id ?? res.id, claimed_by_name: claimedByName, mine: !res.existing || res.claimed_by === ctx.actorId });
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
  }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
