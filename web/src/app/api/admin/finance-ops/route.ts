// /api/admin/finance-ops?from=ISO&to=ISO — งานบัญชีประกอบหน้าการเงิน (เฉพาะสาขาที่เห็นได้ ∩ สิทธิ์การเงินรายแบรนด์)
//   ใบกำกับภาษี/ใบลดหนี้ที่ออก · คำขอใบกำกับค้าง · สถานะปิดงวด · เงินสดขาด/เกินรายกะ (+ รวมราย สาขา×วัน shift_days) + เงินเข้า-ออกลิ้นชัก · ทะเบียน EDC / อัตรา MDR ตั้งแล้วหรือยัง
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { visibleBranchIds } from "@/lib/sso/scope";
import { aclFor, aclAnd, aclAny, aclBranches, aclOk } from "@/lib/sso/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const NONE = ["00000000-0000-0000-0000-000000000000"];

export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const acl = aclAnd(await aclFor(profile.email, authz, "sales.view"), await aclFor(profile.email, authz, "finance.view"));
  if (!aclAny(acl)) return reply({ error: "ไม่มีสิทธิ์ดูการเงิน" }, 403);
  const from = new Date(req.nextUrl.searchParams.get("from") ?? ""), to = new Date(req.nextUrl.searchParams.get("to") ?? "");
  if (Number.isNaN(+from) || Number.isNaN(+to) || to < from) return reply({ error: "ช่วงวันที่ไม่ถูกต้อง" }, 400);
  const sb = supabaseAdmin();
  const scope = aclBranches(acl) ?? (await visibleBranchIds(authz));
  const inScope = <T extends { in: (c: string, v: string[]) => T }>(q: T) => (scope === null ? q : q.in("branch_id", scope.length ? scope : NONE));
  const ok = (r: { branch_id: string | null }) => aclOk(acl, null, r.branch_id);
  const f = from.toISOString(), t = to.toISOString();
  try {
    const [inv, cn, reqs, periods, shifts, moves, edc, mdr] = await Promise.all([
      inScope(sb.from("tax_invoices").select("branch_id,amount_total,amount_vat,status,issued_at").gte("issued_at", f).lte("issued_at", t).limit(10000)),
      inScope(sb.from("credit_notes").select("branch_id,kind,amount_total,amount_vat,refund_amount,status,issued_at").gte("issued_at", f).lte("issued_at", t).limit(10000)),
      sb.from("tax_invoice_requests").select("status,created_at,orders!inner(branch_id)").eq("status", "pending").limit(2000),
      inScope(sb.from("pos_periods").select("branch_id,period,status,closed_at").order("period", { ascending: false }).limit(2000)),
      inScope(sb.from("shifts").select("branch_id,shift_no,status,opening_cash,expected_cash,counted_cash,cash_variance,total_sales,opened_at,closed_at").gte("opened_at", f).lte("opened_at", t).limit(5000)),
      inScope(sb.from("cash_movements").select("branch_id,type,amount,created_at").gte("created_at", f).lte("created_at", t).limit(10000)),
      sb.from("pos_edc_terminals").select("branch_id,status", { count: "exact" }).limit(5000),
      sb.from("pos_mdr_rates").select("id", { count: "exact", head: true }).is("effective_to", null),
    ]);
    const err = [inv, cn, periods, shifts, moves].find((r) => r.error);
    if (err?.error) throw Error(err.error.message);
    const invRows = (inv.data ?? []).filter(ok);
    const cnRows = (cn.data ?? []).filter(ok);
    type ReqRow = { status: string; created_at: string; orders: { branch_id: string } | { branch_id: string }[] | null };
    const reqRows = ((reqs.data ?? []) as ReqRow[]).map((r) => ({ status: r.status, created_at: r.created_at, branch_id: (Array.isArray(r.orders) ? r.orders[0] : r.orders)?.branch_id ?? null }))
      .filter((r) => (scope === null || (r.branch_id && scope.includes(r.branch_id))) && ok(r));
    const shiftRows = (shifts.data ?? []).filter(ok);
    const closed = shiftRows.filter((s) => s.status === "closed");
    return reply({
      tax_invoices: { n: invRows.filter((r) => r.status !== "cancelled").length, cancelled: invRows.filter((r) => r.status === "cancelled").length,
        amount: invRows.filter((r) => r.status !== "cancelled").reduce((s, r) => s + Number(r.amount_total || 0), 0),
        vat: invRows.filter((r) => r.status !== "cancelled").reduce((s, r) => s + Number(r.amount_vat || 0), 0) },
      credit_notes: { n: cnRows.length, amount: cnRows.reduce((s, r) => s + Number(r.amount_total || 0), 0), vat: cnRows.reduce((s, r) => s + Number(r.amount_vat || 0), 0) },
      tax_requests_pending: reqRows.length,
      periods: (periods.data ?? []).filter(ok).map((p) => ({ branch_id: p.branch_id, period: p.period, status: p.status, closed_at: p.closed_at })),
      shifts: { open: shiftRows.filter((s) => s.status !== "closed").length, closed: closed.length,
        variance: closed.reduce((s, r) => s + Number(r.cash_variance || 0), 0),
        short: closed.filter((s) => Number(s.cash_variance || 0) < -0.009).map((s) => ({ branch_id: s.branch_id, shift_no: s.shift_no, variance: Number(s.cash_variance), closed_at: s.closed_at })),
        over: closed.filter((s) => Number(s.cash_variance || 0) > 0.009).length },
      // ตารางรับเงินรายวัน: เงินสดที่นับจริงตอนปิดกะ เทียบที่ระบบคาด — รวมราย สาขา × วันเปิดกะ (เวลาไทย)
      shift_days: Object.values(closed.reduce((m: Record<string, { branch_id: string; day: string; n: number; expected: number; counted: number; variance: number }>, r) => {
        const day = new Date(+new Date(r.opened_at as string) + 7 * 3600_000).toISOString().slice(0, 10), k = `${r.branch_id}|${day}`;
        const x = (m[k] ??= { branch_id: r.branch_id as string, day, n: 0, expected: 0, counted: 0, variance: 0 });
        x.n++; x.expected += Number(r.expected_cash || 0); x.counted += Number(r.counted_cash || 0); x.variance += Number(r.cash_variance || 0);
        return m;
      }, {})),
      cash_moves: (moves.data ?? []).filter(ok).reduce((m: Record<string, number>, r) => { m[r.type] = (m[r.type] ?? 0) + Number(r.amount || 0); return m; }, {}),
      edc_terminals: (edc.data ?? []).filter((r) => scope === null || (r.branch_id && scope.includes(r.branch_id))).length,
      mdr_rates: mdr.count ?? 0,
    });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านไม่สำเร็จ" }, 503); }
}
