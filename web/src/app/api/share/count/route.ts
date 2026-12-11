// =====================================================================
// /api/share/count?token= — ลิงก์สาธารณะของผลรอบนับ (ไม่ต้องล็อกอิน · ดูอย่างเดียว) — 0146
//   share_links: ปิดใช้/หมดอายุ/ผู้แชร์ถูกปิดบัญชี = เปิดไม่ได้ · สด = ข้อมูลล่าสุดของรอบ · ภาพนิ่ง = ณ ตอนแชร์
//   สาขาของรอบต้องอยู่ในสิทธิ์ "ปัจจุบัน" ของผู้แชร์ · ไม่มีต้นทุน/มูลค่า ฿/ข้อมูลลูกค้า (ตัดใน buildPublicCount)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { openShareLink } from "@/lib/server/share-scope";
import { buildPublicCount, signPhotos, type PublicCount } from "@/lib/server/count-share";
import { loadDay } from "@/lib/server/count-days";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { approvalGate } from "@/lib/count-approval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

export async function GET(req: NextRequest) {
  const sb = supabaseAdmin();
  const token = req.nextUrl.searchParams.get("token") ?? "";
  // ลิงก์สรุปผลนับรายวัน (0164) — ดูได้ทุกคนที่มีลิงก์ · ปุ่มอนุมัติเฉพาะผู้ล็อกอินที่มีสิทธิ์อนุมัติสาขานั้นและไม่ใช่ผู้นับ
  if (/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
    const kind = (await sb.from("share_links").select("target_kind,access").eq("token", token).maybeSingle()).data;
    if (kind?.target_kind === "count_day") return dayShare(req, token, (kind.access as { day?: string } | null)?.day ?? "");
  }
  const o = await openShareLink(sb, token, "count_run");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  const run = (await sb.from("pos_count_runs").select("id,branch_id").eq("id", link.target_id).maybeSingle()).data;
  if (!run) return reply({ error: "รอบนับนี้ถูกลบแล้ว" }, 404);
  if (link.branches !== null && !link.branches.includes(run.branch_id as string)) return reply({ error: "ผู้แชร์ไม่มีสิทธิ์ดูสาขานี้แล้ว ลิงก์นี้ปิดอัตโนมัติ" }, 410);
  try {
    if (link.mode === "snapshot" && link.snapshot) {
      const snap = link.snapshot as PublicCount;
      return reply({ mode: "snapshot", snapshot_at: link.snapshot_at, data: { ...snap, photos: await signPhotos(sb, snap.photos.map((p) => p.id), snap.photos) } });
    }
    const data = await buildPublicCount(sb, run.id as string);
    if (!data) return reply({ error: "ไม่พบรอบนับ" }, 404);
    return reply({ mode: "live", data });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}

async function dayShare(req: NextRequest, token: string, day: string) {
  const sb = supabaseAdmin();
  const o = await openShareLink(sb, token, "count_day");
  if ("error" in o) return reply({ error: o.error }, o.status);
  const branch = o.link.target_id;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return reply({ error: "ลิงก์ไม่ถูกต้อง" }, 404);
  if (o.link.branches !== null && !o.link.branches.includes(branch)) return reply({ error: "ผู้แชร์ไม่มีสิทธิ์ดูสาขานี้แล้ว ลิงก์นี้ปิดอัตโนมัติ" }, 410);
  try {
    // ผู้เปิดลิงก์: ไม่ล็อกอิน = ดูอย่างเดียว · ล็อกอิน = ตรวจสิทธิ์อนุมัติรายรอบ (สิทธิ์ + ขอบเขตสาขา + ไม่ใช่ผู้นับ + รอตรวจทาน)
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    let viewer = { signedIn: false, employeeId: null as string | null, canApprove: false, branches: [] as string[] | null };
    if (profile) {
      const authz = await resolveAuthz(profile);
      if (authz.allowed) viewer = { signedIn: true, employeeId: authz.employee_id ?? null, canApprove: hasPerm(profile.email, authz, "inventory.count_approve"), branches: await visibleBranchIds(authz) };
    }
    const data = await loadDay(sb, branch, day, { cost: false, viewer: viewer.employeeId, canApprove: false, signMinutes: 15 });
    const gates = Object.fromEntries(data.sessions.map((s) => [s.id, approvalGate(viewer, { branch_id: branch, status: s.status, counters: s.counter_ids })]));
    // ผู้ดูทั่วไปไม่ต้องเห็นรหัสพนักงานผู้นับ
    const pub = { ...data, sessions: data.sessions.map(({ counter_ids: _c, ...x }) => { void _c; return x; }) };
    return reply({ kind: "day", data: pub, viewer: { signed_in: viewer.signedIn, can_approve_any: Object.values(gates).some((g) => g.ok) }, gates });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}
