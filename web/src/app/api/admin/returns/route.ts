// =====================================================================
// GET /api/admin/returns?from=&to=  — รายงาน คืน / เปลี่ยนสินค้า (หลังบ้าน · 0156 pos_returns_report)
//   ใบคืนในช่วง (+ ใบที่รออนุมัติทุกช่วง) พร้อมรายการคืน · แผน/ผลการเปลี่ยน (จาก→เป็น) · บิลเดิม/บิลใหม่ · CN · รูป
//   + ยอดขายช่วงเดียวกัน (หน่วย/บิล รายสาขา×แบรนด์×SKU) ไว้คิดอัตราคืน · ช่วงก่อนหน้ายาวเท่ากัน (เทียบ KPI)
//   สิทธิ์: return.view หรือ return.approve · ขอบเขต: สาขาที่เห็นได้ ∩ สิทธิ์ยอดขายรายแบรนด์ (sales.view ACL)
//   อนุมัติ/ปฏิเสธจากหลังบ้าน → POST /api/pos/returns {action:"decide"} (ตัวเดียวกับหน้าร้าน — สร้างงาน JST ให้ด้วย)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { aclFor, aclOk, aclBranches } from "@/lib/sso/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
type Row = Record<string, unknown> & { branch_id: string; brand_id: string | null };

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !["return.view", "return.approve", "return.policy_manage", "return.paperwork"].some((k) => hasPerm(profile.email, authz, k as "return.view")))
    return reply({ error: "ไม่มีสิทธิ์ดูรายงานคืน/เปลี่ยนสินค้า" }, 403);
  const sp = req.nextUrl.searchParams;
  const to = sp.get("to") ? new Date(sp.get("to")!) : new Date();
  const from = sp.get("from") ? new Date(sp.get("from")!) : new Date(to.getTime() - 30 * 86400_000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from || to.getTime() - from.getTime() > 400 * 86400_000) return reply({ error: "ช่วงวันที่ไม่ถูกต้อง (สูงสุด 400 วัน)" }, 400);
  const span = to.getTime() - from.getTime();
  const pFrom = new Date(from.getTime() - span);

  const visible = await visibleBranchIds(authz);
  const acl = await aclFor(profile.email, authz, "sales.view");
  const aclB = aclBranches(acl);
  const branches = visible === null ? aclB : aclB === null ? visible : visible.filter((b) => aclB.includes(b));
  const sb = supabaseAdmin();
  const t0 = Date.now();
  const [cur, prev] = await Promise.all([
    sb.rpc("pos_returns_report", { p_from: from.toISOString(), p_to: to.toISOString(), p_branches: branches }),
    sb.rpc("pos_returns_report", { p_from: pFrom.toISOString(), p_to: from.toISOString(), p_branches: branches }),
  ]);
  if (cur.error || prev.error) return reply({ error: "อ่านรายงานไม่สำเร็จ — ตรวจ migration 0156" }, 503);
  const ok = (r: { branch_id: string; brand_id: string | null }) => aclOk(acl, r.brand_id, r.branch_id);
  const d = cur.data as { rows: Row[]; sold: Row[]; bills: number };
  const p = prev.data as { rows: Row[]; sold: Row[]; bills: number };
  const rows = d.rows.filter(ok);
  // ชื่อพนักงาน (ผู้ขอ/ผู้อนุมัติ)
  const ids = [...new Set(rows.flatMap((r) => [r.requested_by, r.approved_by]).filter(Boolean))] as string[];
  const emps = ids.length ? (await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? [] : [];
  const names = Object.fromEntries(emps.map((e) => [e.id, (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
  // ปิดสิทธิ์ข้อมูลลูกค้า: ไม่มี customer.view = ไม่ส่งชื่อลูกค้า
  const custOk = hasPerm(profile.email, authz, "customer.view");
  if (!custOk) for (const r of rows) { const o = r.order as Record<string, unknown> | null; if (o) o.customer_name = null; }
  const prevRows = p.rows.filter(ok).filter((r) => String(r.created_at) >= pFrom.toISOString() && String(r.created_at) < from.toISOString());
  return reply({
    from: from.toISOString(), to: to.toISOString(), prev_from: pFrom.toISOString(),
    rows, sold: d.sold.filter(ok), bills: d.bills,
    prev: { count: prevRows.length, refund: prevRows.reduce((n, r) => n + Number(r.status === "completed" ? r.refund_amount : 0), 0), units: prevRows.reduce((n, r) => n + ((r.items as { qty: number }[]) ?? []).reduce((m, i) => m + Number(i.qty), 0), 0),
      sold_units: p.sold.filter(ok).reduce((n, s) => n + Number(s.units), 0), exchanges: prevRows.filter((r) => r.type === "exchange").length },
    names, can_approve: hasPerm(profile.email, authz, "return.approve"), can_paperwork: hasPerm(profile.email, authz, "return.paperwork"), can_policy: hasPerm(profile.email, authz, "return.policy_manage"),
    fetched_at: new Date().toISOString(), took_ms: Date.now() - t0,
  });
}
