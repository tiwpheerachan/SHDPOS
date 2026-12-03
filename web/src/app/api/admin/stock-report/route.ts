// =====================================================================
// /api/admin/stock-report — รายงานสต๊อกจากเซิร์ฟเวอร์ (สมุดเข้า-ออกครบทุกทาง 0133/0134)
//   ?kind=overview&branch=&days=30   → KPI + กราฟรายวัน (เข้า/ออกตามประเภท · ยอดคงเหลือสิ้นวัน) + ออกมากสุด + รายการล่าสุด + ความตรงของสมุด
//   ?kind=branches&days=30           → สรุปรายสาขา
//   ?kind=ledger&branch&product&types&from&to&q&limit&offset → สมุดเข้า-ออก พร้อมยอดหลังรายการ
//   สิทธิ์ inventory.view · เห็นเฉพาะสาขาตามขอบเขต · มูลค่า/ทุนเฉพาะผู้มี report.cost
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { branchDetail, productDetail, serialJourney } from "@/lib/server/stock-trace";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const TYPES = ["sale", "return", "exchange_in", "exchange_out", "receive", "transfer_out", "transfer_in", "count_adjust", "damage", "claim_out", "claim_in", "manual_adjust", "opening"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; ; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}

export async function GET(req: NextRequest) {
  try {
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
    const authz = await resolveAuthz(profile);
    if (!authz.allowed || !hasPerm(profile.email, authz, "inventory.view")) return reply({ error: "ไม่มีสิทธิ์ดูสต๊อก" }, 403);
    const cost = hasPerm(profile.email, authz, "report.cost");
    const allowed = await visibleBranchIds(authz);
    const sp = req.nextUrl.searchParams, kind = sp.get("kind") ?? "overview";
    const br = sp.get("branch");
    if (br && (!UUID.test(br) || (allowed !== null && !allowed.includes(br)))) return reply({ error: "ไม่มีสิทธิ์ในสาขานี้" }, 403);
    const scope: string[] | null = br ? [br] : allowed;
    if (scope !== null && !scope.length) return reply({ empty: true });
    const days = Math.max(7, Math.min(365, Number(sp.get("days")) || 30));
    const sb = supabaseAdmin();
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    const from = new Date(Date.now() + 7 * 3600_000 - (days - 1) * 86400_000).toISOString().slice(0, 10);

    if (kind === "ledger") {
      const product = sp.get("product"); const types = (sp.get("types") ?? "").split(",").filter((t) => TYPES.includes(t));
      const r = await sb.rpc("pos_stock_ledger", { p_branches: scope, p_product: product && UUID.test(product) ? product : null, p_types: types.length ? types : null,
        p_from: sp.get("from") ? `${sp.get("from")}T00:00:00+07:00` : null, p_to: sp.get("to") ? new Date(Date.parse(`${sp.get("to")}T00:00:00+07:00`) + 86400_000).toISOString() : null,
        p_q: (sp.get("q") ?? "").slice(0, 80), p_limit: Math.min(2000, Number(sp.get("limit")) || 300), p_offset: Number(sp.get("offset")) || 0 });
      if (r.error) throw Error(r.error.message);
      const rows = (r.data ?? []) as { employee_id: string | null; branch_id: string; total: number }[];
      const emps = [...new Set(rows.map((x) => x.employee_id).filter(Boolean))] as string[];
      const brIds = [...new Set(rows.map((x) => x.branch_id))];
      const [e, b] = await Promise.all([emps.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", emps) : { data: [] }, brIds.length ? sb.from("branches").select("id,code,name,name_th").in("id", brIds) : { data: [] }]);
      return reply({ rows, total: rows[0]?.total ?? 0, employees: e.data ?? [], branches: b.data ?? [] });
    }

    if (kind === "branch_detail") { if (!br) return reply({ error: "เลือกสาขา" }, 400); return reply(await branchDetail(sb, br, cost)); }
    if (kind === "product_detail") { const pid = sp.get("product") ?? ""; if (!UUID.test(pid)) return reply({ error: "สินค้าไม่ถูกต้อง" }, 400); return reply(await productDetail(sb, pid, scope, cost)); }
    if (kind === "serial") { const sn = (sp.get("sn") ?? "").trim().slice(0, 120); if (!sn) return reply({ error: "ระบุ SN" }, 400); return reply(await serialJourney(sb, sn, allowed)); }
    if (kind === "daily") { // กราฟรายวันของสินค้าเดียว (หน้าสมุดเข้า-ออก)
      const product = sp.get("product");
      const r = await sb.rpc("pos_stock_daily", { p_branches: scope, p_from: from, p_to: today, p_product: product && UUID.test(product) ? product : null });
      if (r.error) throw Error(r.error.message);
      return reply({ daily: (r.data ?? []).map((d: { closing_value: number }) => (cost ? d : { ...d, closing_value: null })) });
    }
    // ยอดปัจจุบันรายแถว (ตามขอบเขต)
    type SL = { branch_id: string; product_id: string; qty_on_hand: number; qty_otwo: number; qty_reserved: number; qty_reserved_order: number; qty_quarantine: number; qty_held: number; reorder_point: number | null; products: { sku: string; name_th: string; cost: number | null; is_stocked: boolean; reorder_point?: number | null } | null };
    const levels = await pageAll<SL>((f, t) => { let q = sb.from("stock_levels").select("branch_id,product_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held,reorder_point,products(sku,name_th,cost,is_stocked)").order("branch_id").order("product_id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
    const avail = (x: SL) => Number(x.qty_on_hand) + Number(x.qty_otwo || 0) - Number(x.qty_reserved || 0) - Number(x.qty_reserved_order || 0) - Number(x.qty_quarantine || 0) - Number(x.qty_held || 0);
    const daily = await sb.rpc("pos_stock_daily", { p_branches: scope, p_from: from, p_to: today, p_product: null });
    if (daily.error) throw Error(daily.error.message);
    // ความตรงของสมุด: ผลรวมสมุด = ยอดคงเหลือ
    const ledgerSum = await pageAll<{ branch_id: string; product_id: string; qty_delta: number }>((f, t) => { let q = sb.from("stock_movements").select("branch_id,product_id,qty_delta").order("id").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
    const sums = new Map<string, number>(); for (const m of ledgerSum) sums.set(`${m.branch_id}|${m.product_id}`, (sums.get(`${m.branch_id}|${m.product_id}`) ?? 0) + Number(m.qty_delta));
    const mismatch = levels.filter((x) => Math.abs((sums.get(`${x.branch_id}|${x.product_id}`) ?? 0) - Number(x.qty_on_hand)) > 0.0005);
    const unknown = await sb.from("stock_movements").select("id", { count: "exact", head: true }).eq("type", "manual_adjust").like("note", "ปรับยอดโดยระบบ (ไม่ระบุที่มา)%");

    if (kind === "branches") {
      const brs = await sb.from("branches").select("id,code,name,name_th,is_active").in("id", [...new Set(levels.map((x) => x.branch_id))]);
      const hist = await pageAll<{ branch_id: string; qty_delta: number; occurred_at: string; type: string }>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,qty_delta,occurred_at,type").gte("occurred_at", `${from}T00:00:00+07:00`).order("occurred_at").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
      const last = await pageAll<{ branch_id: string; occurred_at: string }>((f, t) => { let q = sb.from("v_stock_history").select("branch_id,occurred_at").order("occurred_at", { ascending: false }).range(f, t); if (scope) q = q.in("branch_id", scope); return q.limit(5000); });
      const rows = (brs.data ?? []).map((b) => {
        const L = levels.filter((x) => x.branch_id === b.id), H = hist.filter((x) => x.branch_id === b.id);
        return { id: b.id, code: b.code, name: b.name_th || b.name, skus: L.filter((x) => Number(x.qty_on_hand) > 0).length, on_hand: L.reduce((s, x) => s + Number(x.qty_on_hand), 0), available: L.reduce((s, x) => s + Math.max(0, avail(x)), 0),
          value: cost ? L.reduce((s, x) => s + Number(x.qty_on_hand) * Number(x.products?.cost ?? 0), 0) : null,
          low: L.filter((x) => x.products?.is_stocked && avail(x) > 0 && avail(x) <= Number(x.reorder_point ?? 0)).length, out: L.filter((x) => x.products?.is_stocked && avail(x) <= 0 && Number(x.qty_on_hand) >= 0).length,
          qty_in: H.filter((x) => x.qty_delta > 0).reduce((s, x) => s + Number(x.qty_delta), 0), qty_out: -H.filter((x) => x.qty_delta < 0).reduce((s, x) => s + Number(x.qty_delta), 0),
          sold: -H.filter((x) => x.type === "sale").reduce((s, x) => s + Number(x.qty_delta), 0), last_move: last.find((x) => x.branch_id === b.id)?.occurred_at ?? null,
          mismatch: mismatch.filter((x) => x.branch_id === b.id).length, rows: L.length };
      }).sort((a, b) => b.on_hand - a.on_hand);
      return reply({ rows, cost, days });
    }

    // overview
    const tot = { on_hand: 0, available: 0, transit: 0, reserved: 0, quarantine: 0, held: 0, value: 0, skus: 0, low: 0, out: 0 };
    for (const x of levels) {
      const a = avail(x); tot.on_hand += Number(x.qty_on_hand); tot.available += Math.max(0, a); tot.transit += Number(x.qty_otwo || 0); tot.reserved += Number(x.qty_reserved || 0) + Number(x.qty_reserved_order || 0);
      tot.quarantine += Number(x.qty_quarantine || 0); tot.held += Number(x.qty_held || 0); tot.value += Number(x.qty_on_hand) * Number(x.products?.cost ?? 0);
      if (Number(x.qty_on_hand) > 0) tot.skus++;
      if (x.products?.is_stocked && a > 0 && a <= Number(x.reorder_point ?? 0)) tot.low++;
      if (x.products?.is_stocked && a <= 0) tot.out++;
    }
    if (!cost) tot.value = 0;
    const hist = await pageAll<{ product_id: string; type: string; qty_delta: number }>((f, t) => { let q = sb.from("v_stock_history").select("product_id,type,qty_delta").gte("occurred_at", `${from}T00:00:00+07:00`).order("occurred_at").range(f, t); if (scope) q = q.in("branch_id", scope); return q; });
    const outBy = new Map<string, number>(), inBy = new Map<string, number>();
    for (const h of hist) { if (h.qty_delta < 0) outBy.set(h.product_id, (outBy.get(h.product_id) ?? 0) - Number(h.qty_delta)); else inBy.set(h.product_id, (inBy.get(h.product_id) ?? 0) + Number(h.qty_delta)); }
    const name = new Map(levels.map((x) => [x.product_id, x.products]));
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, q]) => ({ product_id: id, sku: name.get(id)?.sku ?? "", name: name.get(id)?.name_th ?? "", qty: q,
      on_hand: levels.filter((x) => x.product_id === id).reduce((s, x) => s + Number(x.qty_on_hand), 0) }));
    const byType: Record<string, number> = {}; for (const h of hist) byType[h.type] = (byType[h.type] ?? 0) + Number(h.qty_delta);
    return reply({ cost, days, kpi: tot, daily: daily.data ?? [], byType, topOut: top(outBy), topIn: top(inBy), integrity: { rows: levels.length, mismatch: mismatch.length, unknown: unknown.count ?? 0 } });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านรายงานสต๊อกไม่สำเร็จ" }, 503); }
}
