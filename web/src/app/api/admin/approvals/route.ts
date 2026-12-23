// GET /api/admin/approvals?days=30 — ประวัติอนุมัติด้วย PIN จากทุกเครื่อง + จำนวนงานที่รอหัวหน้าตัดสิน (คืนสินค้า · ผลนับ · ใบโอน)
//   สิทธิ์ approval.view · เฉพาะสาขาที่เห็น · งานรอ = นับเฉพาะเรื่องที่คนนี้มีสิทธิ์ตัดสิน
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owConfig } from "@/lib/server/ow-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const NONE = ["00000000-0000-0000-0000-000000000000"];

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "approval.view")) return reply({ error: "ไม่มีสิทธิ์ดูรายการอนุมัติ" }, 403);
  const allowed = await visibleBranchIds(authz), sb = supabaseAdmin();
  const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 30));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scoped = (q: any) => (allowed === null ? q : q.in("branch_id", allowed.length ? allowed : NONE));
  const can = (k: Parameters<typeof hasPerm>[2]) => hasPerm(profile.email, authz, k);
  let source: string | null = null;
  try { source = owConfig().source; } catch { /* ยังไม่ตั้งค่า OW */ }
  const tr = () => {
    let q = sb.from("pos_ow_transfers").select("pos_transfer_id", { count: "exact", head: true }).eq("source", source as string).eq("status", "pending_approval");
    if (allowed !== null) q = q.in("from_branch_id", allowed.length ? allowed : NONE);
    return q;
  };
  const zero = Promise.resolve({ count: null as number | null, error: null });
  const [list, ret, cnt, trf] = await Promise.all([
    scoped(sb.from("approvals").select("id,kind,status,branch_id,requested_by,approved_by,requested_amount,reason,payload,created_at,ref_id").gte("created_at", new Date(Date.now() - days * 86400_000).toISOString())).order("created_at", { ascending: false }).limit(1000),
    can("return.approve") ? scoped(sb.from("returns").select("id", { count: "exact", head: true }).eq("status", "pending_approval")) : zero,
    can("inventory.count_approve") ? scoped(sb.from("pos_count_sessions").select("id", { count: "exact", head: true }).eq("status", "review")) : zero,
    can("transfer.approve") && source ? tr() : zero,
  ]);
  if (list.error || ret.error || cnt.error || trf.error) return reply({ error: "อ่านรายการอนุมัติไม่สำเร็จ ลองใหม่อีกครั้ง" }, 503);
  type A = { id: string; branch_id: string; requested_by: string | null; approved_by: string | null; ref_id: string | null; requested_amount: number | null };
  const rows = (list.data ?? []) as A[];
  const emp = [...new Set(rows.flatMap((r) => [r.requested_by, r.approved_by]).filter(Boolean))] as string[];
  const bills = [...new Set(rows.map((r) => r.ref_id).filter(Boolean))] as string[];
  const [e, b, o] = await Promise.all([
    emp.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", emp) : { data: [] },
    rows.length ? sb.from("branches").select("id,name,name_th").in("id", [...new Set(rows.map((r) => r.branch_id))]) : { data: [] },
    bills.length ? sb.from("orders").select("client_uuid,order_no").in("client_uuid", bills) : { data: [] },
  ]);
  const who = new Map((e.data ?? []).map((x) => [x.id as string, (x.nickname as string) || [x.first_name, x.last_name].filter(Boolean).join(" ")]));
  const bn = new Map((b.data ?? []).map((x) => [x.id as string, { th: (x.name_th as string) || (x.name as string), en: x.name as string }]));
  const on = new Map((o.data ?? []).map((x) => [x.client_uuid as string, x.order_no as string]));
  return reply({
    waiting: { returns: ret.count, counts: cnt.count, transfers: trf.count },
    rows: rows.map((r) => ({ ...r, requested_amount: r.requested_amount === null ? null : Number(r.requested_amount), requester: r.requested_by ? who.get(r.requested_by) ?? null : null, approver: r.approved_by ? who.get(r.approved_by) ?? null : null, branch: bn.get(r.branch_id) ?? null, order_no: r.ref_id ? on.get(r.ref_id) ?? null : null })),
  });
}
