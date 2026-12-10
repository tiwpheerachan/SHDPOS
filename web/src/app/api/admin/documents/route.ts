// =====================================================================
// /api/admin/documents — ศูนย์เอกสาร: รวมเอกสารทุกประเภทของระบบไว้ที่เดียว (อ่านอย่างเดียว)
//   GET ?from=YYYY-MM-DD&to=YYYY-MM-DD&types=bill,tax_invoice,…&branch=<uuid>&status=&q=&page=0&size=50[&all=1]
//       → { rows, total, counts (รายประเภท ตามตัวกรองอื่น ๆ), amounts, statuses, allowed, branches, truncated, range }
//   GET ?detail=1&type=<DcType>&id=<id>  → รายละเอียดเอกสารใบเดียว (ตรวจสิทธิ์ + สาขาซ้ำ)
//   สิทธิ์: document.view + สิทธิ์ของแต่ละประเภท (ไม่เห็นประเภทที่เปิดที่หน้าอื่นไม่ได้)
//     บิล/ใบกำกับ/ใบลดหนี้/คืน   sales.view (ACL รายแบรนด์ × สาขา) · ชื่อลูกค้า = customer.view ของแบรนด์นั้น
//     รับของทีหลัง               sales.view + (pos.sell | pickup.handover)
//     บิลขายย้อนหลัง             deferred_sale.manage
//     ใบโอน/รับเข้า/ส่งคืน        transfer.request | transfer.approve | transfer.receive (สาขาต้นทางหรือปลายทาง)
//     ปรับสต๊อก                  inventory.view (ACL) · มูลค่า = report.cost
//     ผลนับสต๊อก                 inventory.count | inventory.count_plan | inventory.count_approve
//     ปิดงวด                     period.close | period.reopen | finance.view · ยอดเงิน = finance.view (ACL)
//     มุมมองรายงาน               sales.view (ของฉัน/แชร์ให้) · แดชบอร์ด AI = report.employee_perf · ลิงก์ที่แชร์ = report.share (audit.view เห็นทุกคน)
//     ชีตงาน                     sheet.use (ของฉัน/แชร์ให้ทีม/ให้ฉัน)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { aclFor, aclOk, aclAny, type Acl } from "@/lib/sso/access";
import type { AppAuthz } from "@/lib/sso/types";
import type { PermissionKey } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { docUrl, listOrderDocs } from "@/lib/server/order-docs";
import { listTransferDocs } from "@/lib/server/transfer-docs";
import { owConfig } from "@/lib/server/ow-gateway";
import { personOf } from "@/lib/server/guide";
import { loadRuns } from "@/lib/server/count-runs";
import type { DocKind } from "@/lib/server/doc-token";
import { DC_TYPES, type DcRow, type DcType } from "@/lib/doc-center";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ZERO = "00000000-0000-0000-0000-000000000000";
const CAP = 3000; // ต่อประเภท
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

class HttpError extends Error { constructor(m: string, public status = 400) { super(m); } }

// แถวภายใน (มีข้อมูลช่วยค้นหา/ตั้งชื่อ ก่อนส่งออก)
type IRow = DcRow & { _by?: string | null; _doc?: [DocKind, string] | null; _skus?: string };

type Ctx = {
  sb: SupabaseClient; email: string; authz: AppAuthz; me: string | null; person: { key: string; name: string } | null; groups: string[];
  vb: string[] | null; P: (k: PermissionKey) => boolean;
  acl: { sales: Acl; cust: Acl; inv: Acl; cost: Acl; fin: Acl };
  allowed: Set<DcType>;
  br: Map<string, { code: string | null; name: string; brand_id: string | null }>;
  brandName: Map<string, string>;
};
type Filter = { fromIso: string; toIso: string; branch: string | null };

async function ctx(req: NextRequest): Promise<Ctx> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new HttpError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  const email = profile.email;
  const P = (k: PermissionKey) => hasPerm(email, authz, k);
  if (!authz.allowed || !P("document.view")) throw new HttpError("ไม่มีสิทธิ์ดูศูนย์เอกสาร", 403);
  const sb = supabaseAdmin();
  const person = personOf(profile);
  const [vb, sales, cust, inv, cost, fin, brs, brands, groups] = await Promise.all([
    visibleBranchIds(authz),
    aclFor(email, authz, "sales.view"), aclFor(email, authz, "customer.view"), aclFor(email, authz, "inventory.view"),
    aclFor(email, authz, "report.cost"), aclFor(email, authz, "finance.view"),
    sb.from("branches").select("id,code,name,name_th,brand_id").limit(5000),
    sb.from("brands").select("id,name").limit(2000),
    person ? sb.from("guide_group_members").select("group_id").eq("person_key", person.key) : Promise.resolve({ data: [] as Any[] }),
  ]);
  const me = authz.employee_id ?? null;
  const salesOk = P("sales.view") && aclAny(sales);
  const tr = P("transfer.request") || P("transfer.approve") || P("transfer.receive");
  const allowed = new Set<DcType>();
  const add = (ok: boolean, ...t: DcType[]) => { if (ok) t.forEach((x) => allowed.add(x)); };
  add(salesOk, "bill", "tax_invoice", "credit_note", "return");
  add(salesOk && (P("pos.sell") || P("pickup.handover")), "pickup");
  add(P("deferred_sale.manage"), "deferred");
  add(tr, "transfer", "goods_receipt", "transfer_return");
  add(P("inventory.view") && aclAny(inv), "adjustment");
  add(P("inventory.count") || P("inventory.count_plan") || P("inventory.count_approve"), "count");
  add(P("period.close") || P("period.reopen") || P("finance.view"), "period");
  add(P("sales.view") && !!me, "view");
  add(P("report.employee_perf") && !!me, "ai_dashboard");
  add(P("report.share") && !!me, "share_link");
  add(P("sheet.use") && !!person, "sheet");
  return {
    sb, email, authz, me, person, groups: ((groups.data ?? []) as Any[]).map((g) => g.group_id as string), vb, P,
    acl: { sales, cust, inv, cost, fin }, allowed,
    br: new Map(((brs.data ?? []) as Any[]).map((b) => [b.id, { code: b.code ?? null, name: b.name_th || b.name, brand_id: b.brand_id ?? null }])),
    brandName: new Map(((brands.data ?? []) as Any[]).map((b) => [b.id, b.name])),
  };
}

const inScope = (c: Ctx, id: string | null | undefined) => !!id && (c.vb === null || c.vb.includes(id));
const okAt = (c: Ctx, acl: Acl, id: string | null | undefined) => !!id && aclOk(acl, c.br.get(id)?.brand_id ?? null, id);
const brName = (c: Ctx, id: string | null | undefined) => (id ? c.br.get(id)?.name ?? null : null);
const brandOf = (c: Ctx, id: string | null | undefined) => { const b = id ? c.br.get(id)?.brand_id : null; return b ? c.brandName.get(b) ?? null : null; };
const bkkDay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
const inRange = (f: Filter, iso: string | null | undefined) => !!iso && iso >= f.fromIso && iso <= f.toIso;
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
/** จำกัดสาขาที่ฐานข้อมูล (สาขาที่เลือก ∩ ขอบเขตที่เห็น) */
function limitBranches(c: Ctx, f: Filter): string[] | null {
  if (f.branch) return c.vb === null || c.vb.includes(f.branch) ? [f.branch] : [ZERO];
  return c.vb === null ? null : c.vb.length ? c.vb : [ZERO];
}
function base(c: Ctx, type: DcType, id: string, branchId: string | null): IRow {
  return { key: `${type}:${id}`, type, id, no: "", at: "", branch_id: branchId, branch: brName(c, branchId), brand: brandOf(c, branchId), party: null, amount: null, status: "", by: null, ref: null, sub: null, href: null, doc_url: null, doc_kind: null };
}
async function ordersById(sb: SupabaseClient, ids: string[]): Promise<Map<string, Any>> {
  const m = new Map<string, Any>();
  const u = [...new Set(ids.filter(Boolean))];
  for (let i = 0; i < u.length; i += 400) {
    const r = await sb.from("orders").select("id,order_no,client_uuid,customer_name,customer_phone,branch_id,created_at").in("id", u.slice(i, i + 400));
    for (const o of (r.data ?? []) as Any[]) m.set(o.id, o);
  }
  return m;
}
const salesHref = (no: string, at: string) => `/admin/sales?tab=bills&q=${encodeURIComponent(no)}&day=${bkkDay(at)}`;

// ── ตัวโหลดรายประเภท ───────────────────────────────────────────
async function loadSales(c: Ctx, f: Filter, want: Set<DcType>): Promise<IRow[]> {
  const out: IRow[] = [];
  const lim = limitBranches(c, f);
  const br = <T extends { in: (k: string, v: string[]) => T }>(q: T) => (lim ? q.in("branch_id", lim) : q);
  const [os, tis, cns, rets] = await Promise.all([
    want.has("bill") ? br(c.sb.from("orders").select("id,order_no,client_uuid,branch_id,customer_name,status,grand_total,created_at,cashier_id,channel").gte("created_at", f.fromIso).lte("created_at", f.toIso).neq("status", "draft").order("created_at", { ascending: false }).limit(CAP)) : null,
    want.has("tax_invoice") ? br(c.sb.from("tax_invoices").select("id,invoice_no,order_id,branch_id,buyer,amount_total,status,issued_by,issued_at").gte("issued_at", f.fromIso).lte("issued_at", f.toIso).order("issued_at", { ascending: false }).limit(CAP)) : null,
    want.has("credit_note") ? br(c.sb.from("credit_notes").select("id,cn_no,order_id,branch_id,kind,reason,amount_total,status,issued_by,issued_at").gte("issued_at", f.fromIso).lte("issued_at", f.toIso).order("issued_at", { ascending: false }).limit(CAP)) : null,
    want.has("return") ? br(c.sb.from("returns").select("id,return_no,order_id,branch_id,type,kind,status,refund_amount,reason_code,requested_by,created_at").gte("created_at", f.fromIso).lte("created_at", f.toIso).order("created_at", { ascending: false }).limit(CAP)) : null,
  ]);
  for (const o of (os?.data ?? []) as Any[]) {
    if (!okAt(c, c.acl.sales, o.branch_id)) continue;
    const r = base(c, "bill", o.id, o.branch_id);
    out.push({ ...r, no: o.order_no, at: o.created_at, party: okAt(c, c.acl.cust, o.branch_id) ? o.customer_name || null : null, amount: num(o.grand_total), status: o.status,
      _by: o.cashier_id, sub: null, href: salesHref(o.order_no, o.created_at), _doc: ["receipt", o.client_uuid], doc_kind: "receipt", client_uuid: o.client_uuid });
  }
  const ords = await ordersById(c.sb, [...(tis?.data ?? []), ...(cns?.data ?? []), ...(rets?.data ?? [])].map((x: Any) => x.order_id));
  for (const t of (tis?.data ?? []) as Any[]) {
    if (!okAt(c, c.acl.sales, t.branch_id)) continue;
    const o = ords.get(t.order_id);
    out.push({ ...base(c, "tax_invoice", t.id, t.branch_id), no: t.invoice_no, at: t.issued_at, party: okAt(c, c.acl.cust, t.branch_id) ? t.buyer?.name || null : null, amount: num(t.amount_total),
      status: t.status, _by: t.issued_by, ref: o?.order_no ?? null, href: o ? salesHref(o.order_no, o.created_at) : null, _doc: ["tax_invoice", t.id], doc_kind: "tax_invoice", client_uuid: o?.client_uuid ?? null,
      sub: t.buyer?.tax_id && okAt(c, c.acl.cust, t.branch_id) ? `TAX ${t.buyer.tax_id}` : null });
  }
  for (const n of (cns?.data ?? []) as Any[]) {
    if (!okAt(c, c.acl.sales, n.branch_id)) continue;
    const o = ords.get(n.order_id);
    out.push({ ...base(c, "credit_note", n.id, n.branch_id), no: n.cn_no, at: n.issued_at, party: o && okAt(c, c.acl.cust, n.branch_id) ? o.customer_name || null : null, amount: num(n.amount_total),
      status: n.status || "issued", _by: n.issued_by, ref: o?.order_no ?? null, sub: n.reason ?? n.kind ?? null, href: o ? salesHref(o.order_no, o.created_at) : null, _doc: ["credit_note", n.id], doc_kind: "credit_note", client_uuid: o?.client_uuid ?? null });
  }
  for (const x of (rets?.data ?? []) as Any[]) {
    if (!okAt(c, c.acl.sales, x.branch_id)) continue;
    const o = ords.get(x.order_id);
    out.push({ ...base(c, "return", x.id, x.branch_id), no: x.return_no, at: x.created_at, party: o && okAt(c, c.acl.cust, x.branch_id) ? o.customer_name || null : null, amount: num(x.refund_amount),
      status: x.status, _by: x.requested_by, ref: o?.order_no ?? null, sub: [x.kind, x.type].filter(Boolean).join(" · ") || null, href: o ? `/pos/returns?order=${encodeURIComponent(o.order_no)}` : "/pos/returns", _doc: ["return", x.id], doc_kind: "return", client_uuid: o?.client_uuid ?? null });
  }
  return out;
}

async function loadPickups(c: Ctx, f: Filter): Promise<IRow[]> {
  const lim = limitBranches(c, f);
  let q = c.sb.from("pos_order_pickups").select("order_id,branch_id,status,due_date,contact_name,items,created_by,created_at,completed_at").gte("created_at", f.fromIso).lte("created_at", f.toIso).order("created_at", { ascending: false }).limit(CAP);
  if (lim) q = q.in("branch_id", lim);
  const rows = ((await q).data ?? []) as Any[];
  const ords = await ordersById(c.sb, rows.map((r) => r.order_id));
  return rows.filter((p) => okAt(c, c.acl.sales, p.branch_id)).map((p) => {
    const o = ords.get(p.order_id); const items = (Array.isArray(p.items) ? p.items : []) as Any[];
    return { ...base(c, "pickup", p.order_id, p.branch_id), no: o?.order_no ?? p.order_id.slice(0, 8), at: p.created_at, party: okAt(c, c.acl.cust, p.branch_id) ? p.contact_name || o?.customer_name || null : null,
      status: p.status, _by: p.created_by, ref: o?.order_no ?? null, sub: `${items.length} SKU${p.due_date ? ` · ${p.due_date}` : ""}`, href: "/pos/pickups", client_uuid: o?.client_uuid ?? null,
      _skus: items.map((i) => `${i.sku ?? ""} ${i.name ?? ""}`).join(" ") };
  });
}

async function loadDeferred(c: Ctx, f: Filter): Promise<IRow[]> {
  const lim = limitBranches(c, f);
  let q = c.sb.from("pos_deferred_sales").select("id,branch_id,created_by,state,draft,agreed_total,occurred_at,created_at,posted_at").gte("created_at", f.fromIso).lte("created_at", f.toIso).order("created_at", { ascending: false }).limit(CAP);
  if (lim) q = q.in("branch_id", lim);
  return (((await q).data ?? []) as Any[]).filter((d) => inScope(c, d.branch_id)).map((d) => {
    const items = (Array.isArray(d.draft?.items) ? d.draft.items : []) as Any[];
    return { ...base(c, "deferred", d.id, d.branch_id), no: `DS-${String(d.id).slice(0, 8).toUpperCase()}`, at: d.created_at, party: okAt(c, c.acl.cust, d.branch_id) ? d.draft?.customer_name || null : null,
      amount: num(d.agreed_total ?? d.draft?.grand_total), status: d.state, _by: d.created_by, sub: d.occurred_at ? bkkDay(d.occurred_at) : null,
      href: `/admin/deferred-sales?branch_id=${d.branch_id}&deferred=${d.id}`, _skus: items.map((i) => `${i.sku ?? ""} ${i.name ?? ""}`).join(" ") };
  });
}

function owSource(): string | null { try { return owConfig().source; } catch { return null; } }
async function transferRows(c: Ctx, f: Filter): Promise<Any[]> {
  let q = c.sb.from("pos_ow_transfers").select("pos_transfer_id,transfer_no,from_branch_id,to_branch_id,status,pos_snapshot,created_at,updated_at").lte("created_at", f.toIso).gte("updated_at", f.fromIso).order("created_at", { ascending: false }).limit(CAP);
  const src = owSource(); if (src) q = q.eq("source", src);
  return (((await q).data ?? []) as Any[]).filter((t) => (inScope(c, t.from_branch_id) || inScope(c, t.to_branch_id)) && (!f.branch || t.from_branch_id === f.branch || t.to_branch_id === f.branch));
}
async function loadTransfers(c: Ctx, f: Filter, want: Set<DcType>): Promise<IRow[]> {
  const out: IRow[] = [];
  for (const t of await transferRows(c, f)) {
    const s = (t.pos_snapshot ?? {}) as Any; const items = (Array.isArray(s.items) ? s.items : []) as Any[];
    const skus = items.map((i) => `${i.sku ?? ""} ${i.name ?? ""}`).join(" ");
    const href = `/admin/transfers?doc=${encodeURIComponent(t.transfer_no)}`;
    const route = `${brName(c, t.from_branch_id) ?? "—"} → ${brName(c, t.to_branch_id) ?? "—"}`;
    if (want.has("transfer") && inRange(f, t.created_at)) {
      const qty = items.reduce((n, i) => n + Number(i.qty_requested ?? 0), 0);
      out.push({ ...base(c, "transfer", t.pos_transfer_id, t.from_branch_id), no: t.transfer_no, at: t.created_at, party: brName(c, t.to_branch_id), status: s.status ?? t.status,
        _by: s.requested_by ?? null, sub: `${items.length} SKU · ${qty} ${route}`, href, _doc: ["transfer_out", t.pos_transfer_id], doc_kind: "transfer_out", _skus: skus });
    }
    if (want.has("goods_receipt")) ((Array.isArray(s.receipts) ? s.receipts : []) as Any[]).forEach((r, i) => {
      if (!inRange(f, r.at)) return;
      const qty = ((r.lines ?? []) as Any[]).reduce((n, l) => n + Number(l.qty ?? 0), 0);
      out.push({ ...base(c, "goods_receipt", `${t.pos_transfer_id}~${i}`, t.to_branch_id), no: `${t.transfer_no}-R${i + 1}`, at: r.at, party: brName(c, t.from_branch_id), status: "received",
        _by: r.by ?? null, ref: t.transfer_no, sub: `${qty} · ${route}`, href, _doc: ["transfer_in", t.pos_transfer_id], doc_kind: "transfer_in", _skus: skus });
    });
    if (want.has("transfer_return")) ((Array.isArray(s.returns) ? s.returns : []) as Any[]).forEach((r, i) => {
      const at = r.created_at ?? r.requested_at; if (!inRange(f, at)) return;
      out.push({ ...base(c, "transfer_return", `${t.pos_transfer_id}~${r.id ?? i}`, t.to_branch_id), no: r.return_no ?? `${t.transfer_no}-RT${i + 1}`, at, party: brName(c, t.from_branch_id), status: r.status ?? "",
        _by: r.created_by ?? r.requested_by ?? null, ref: t.transfer_no, sub: r.reason ?? r.reason_kind ?? null, href, _skus: skus });
    });
  }
  return out;
}

async function loadAdjustments(c: Ctx, f: Filter): Promise<IRow[]> {
  const lim = limitBranches(c, f);
  let q = c.sb.from("pos_stock_adjustments").select("id,adj_no,branch_id,reason_code,note,status,lines,total_value,requested_by,requested_at").gte("requested_at", f.fromIso).lte("requested_at", f.toIso).order("requested_at", { ascending: false }).limit(CAP);
  if (lim) q = q.in("branch_id", lim);
  return (((await q).data ?? []) as Any[]).filter((a) => okAt(c, c.acl.inv, a.branch_id)).map((a) => {
    const lines = (Array.isArray(a.lines) ? a.lines : []) as Any[];
    return { ...base(c, "adjustment", a.id, a.branch_id), no: a.adj_no, at: a.requested_at, amount: okAt(c, c.acl.cost, a.branch_id) ? num(a.total_value) : null, status: a.status, _by: a.requested_by,
      sub: `${a.reason_code ?? ""} · ${lines.length} SKU`, href: "/pos/adjust", _skus: lines.map((l) => `${l.sku ?? ""} ${l.name ?? ""}`).join(" ") };
  });
}

async function loadCounts(c: Ctx, f: Filter): Promise<IRow[]> {
  const lim = limitBranches(c, f);
  let sq = c.sb.from("pos_count_sessions").select("id,count_no,branch_id,status,count_kind,scope_type,run_id,created_by,created_at,submitted_at,approved_at").gte("created_at", f.fromIso).lte("created_at", f.toIso).order("created_at", { ascending: false }).limit(CAP);
  let rq = c.sb.from("pos_count_runs").select("id,plan_id,branch_id,run_date,starts_at,status,session_id,claimed_by,history,updated_at").or("status.neq.scheduled,session_id.not.is.null").gte("updated_at", f.fromIso).lte("updated_at", f.toIso).order("updated_at", { ascending: false }).limit(CAP);
  if (lim) { sq = sq.in("branch_id", lim); rq = rq.in("branch_id", lim); }
  const [ss, rs] = await Promise.all([sq, rq]);
  const runs = ((rs.data ?? []) as Any[]).filter((r) => !(r.status === "cancelled" && Array.isArray(r.history) && (r.history as Any[]).some((h) => h?.event === "auto_skip")));
  const planIds = [...new Set(runs.map((r) => r.plan_id))];
  const sessIds = runs.map((r) => r.session_id).filter(Boolean);
  const [plans, rsess] = await Promise.all([
    planIds.length ? c.sb.from("pos_count_plans").select("id,name").in("id", planIds) : Promise.resolve({ data: [] as Any[] }),
    sessIds.length ? c.sb.from("pos_count_sessions").select("id,count_no,status,submitted_at").in("id", sessIds) : Promise.resolve({ data: [] as Any[] }),
  ]);
  const pn = new Map(((plans.data ?? []) as Any[]).map((p) => [p.id, p.name]));
  const sm = new Map(((rsess.data ?? []) as Any[]).map((s) => [s.id, s]));
  const out: IRow[] = [];
  const runIds = new Set(runs.map((r) => r.id));
  for (const r of runs) {
    if (!okAt(c, c.acl.inv, r.branch_id) && !inScope(c, r.branch_id)) continue;
    const s = r.session_id ? sm.get(r.session_id) : null;
    out.push({ ...base(c, "count", `r~${r.id}`, r.branch_id), no: s?.count_no ?? `${pn.get(r.plan_id) ?? "—"} · ${r.run_date}`, at: s?.submitted_at ?? r.updated_at, status: s?.status ?? r.status,
      _by: r.claimed_by, ref: pn.get(r.plan_id) ?? null, sub: r.run_date, href: `/admin/work?view=counts&run=${r.id}` });
  }
  for (const s of (ss.data ?? []) as Any[]) {
    if (s.run_id && runIds.has(s.run_id)) continue;
    if (!inScope(c, s.branch_id)) continue;
    out.push({ ...base(c, "count", `s~${s.id}`, s.branch_id), no: s.count_no, at: s.created_at, status: s.status, _by: s.created_by, sub: [s.scope_type, s.count_kind].filter(Boolean).join(" · "),
      href: s.run_id ? `/admin/work?view=counts&run=${s.run_id}` : "/pos/count" });
  }
  return out;
}

async function loadPeriods(c: Ctx, f: Filter): Promise<IRow[]> {
  const lim = limitBranches(c, f);
  let q = c.sb.from("pos_period_versions").select("branch_id,period,version,summary,closed_by,closed_at,note").gte("closed_at", f.fromIso).lte("closed_at", f.toIso).order("closed_at", { ascending: false }).limit(CAP);
  if (lim) q = q.in("branch_id", lim);
  const vs = ((await q).data ?? []) as Any[];
  const cur = vs.length ? (((await c.sb.from("pos_periods").select("branch_id,period,status,version").in("branch_id", [...new Set(vs.map((v) => v.branch_id))])).data ?? []) as Any[]) : [];
  const cm = new Map(cur.map((p) => [`${p.branch_id}|${p.period}`, p]));
  const fin = c.P("finance.view");
  return vs.filter((v) => inScope(c, v.branch_id)).map((v) => {
    const p = cm.get(`${v.branch_id}|${v.period}`);
    const status = p && p.version === v.version ? (p.status === "closed" ? "closed" : "reopened") : "superseded";
    return { ...base(c, "period", `${v.branch_id}~${v.period}~${v.version}`, v.branch_id), no: `PC-${v.period}-${c.br.get(v.branch_id)?.code ?? ""}-v${v.version}`, at: v.closed_at,
      amount: fin && okAt(c, c.acl.fin, v.branch_id) ? num(v.summary?.net_sales) : null, status, _by: v.closed_by, sub: v.period, ref: v.note ?? null, href: "/admin/periods" };
  });
}

const VIEW_ROUTE: Record<string, string> = { dashboard: "/admin", finance: "/admin/finance", insights_classic: "/admin/insights/classic", inventory: "/admin/inventory", stock: "/admin/inventory", customers: "/admin/customers", transfers: "/admin/transfers", activity: "/admin/activity", movement: "/admin/movement", payments: "/admin/payments", loyalty: "/admin/loyalty", compare: "/admin/compare", sales: "/admin/sales", sales_sheet: "/admin/sales", campaigns: "/admin/campaigns", campaigns_sheet: "/admin/campaigns", catalog_sheet: "/admin/products", price_sheet: "/admin/products?tab=pricing" };
const withView = (path: string, id: string) => `${path}${path.includes("?") ? "&" : "?"}view=${id}`;
async function loadSaved(c: Ctx, f: Filter, want: Set<DcType>): Promise<IRow[]> {
  if (f.branch || !c.me) return [];
  const vis = `owner_id.eq.${c.me},shared.eq.true,shared_with.cs.{${c.me}}`;
  const out: IRow[] = [];
  const [views, dashes, links] = await Promise.all([
    want.has("view") ? c.sb.from("pos_report_views").select("id,name,report,owner_id,shared,shared_with,updated_at").or(vis).gte("updated_at", f.fromIso).lte("updated_at", f.toIso).order("updated_at", { ascending: false }).limit(CAP) : null,
    want.has("ai_dashboard") ? c.sb.from("ai_dashboards").select("id,name,owner_id,shared,shared_with,updated_at").or(vis).gte("updated_at", f.fromIso).lte("updated_at", f.toIso).order("updated_at", { ascending: false }).limit(CAP) : null,
    want.has("share_link") ? (() => { let q = c.sb.from("share_links").select("id,target_kind,target_id,label,mode,expires_at,disabled_at,created_by,created_at,views").gte("created_at", f.fromIso).lte("created_at", f.toIso).order("created_at", { ascending: false }).limit(CAP); if (!c.P("audit.view")) q = q.eq("created_by", c.me!); return q; })() : null,
  ]);
  for (const v of (views?.data ?? []) as Any[]) out.push({ ...base(c, "view", v.id, null), no: v.name, at: v.updated_at, status: v.shared ? "team" : (v.shared_with ?? []).length ? "people" : "private", _by: v.owner_id, sub: v.report, href: withView(VIEW_ROUTE[v.report] ?? "/admin", v.id) });
  for (const d of (dashes?.data ?? []) as Any[]) out.push({ ...base(c, "ai_dashboard", d.id, null), no: d.name, at: d.updated_at, status: d.shared ? "team" : (d.shared_with ?? []).length ? "people" : "private", _by: d.owner_id, href: `/admin/insights?dash=${d.id}` });
  const ls = (links?.data ?? []) as Any[];
  if (ls.length) {
    const ids = [...new Set(ls.map((l) => l.target_id))];
    const [v2, d2, p2] = await Promise.all([
      c.sb.from("pos_report_views").select("id,name").in("id", ids), c.sb.from("ai_dashboards").select("id,name").in("id", ids), c.sb.from("price_sheet_drafts").select("id,name").in("id", ids),
    ]);
    const nm = new Map([...(v2.data ?? []), ...(d2.data ?? []), ...(p2.data ?? [])].map((x: Any) => [x.id, x.name]));
    const now = new Date().toISOString();
    for (const l of ls) out.push({ ...base(c, "share_link", l.id, null), no: l.label || nm.get(l.target_id) || l.target_kind, at: l.created_at,
      status: l.disabled_at ? "disabled" : l.expires_at && l.expires_at < now ? "expired" : "active", _by: l.created_by, ref: nm.get(l.target_id) ?? null, sub: `${l.target_kind} · ${l.mode} · ${l.views ?? 0}`, href: "/admin/shares" });
  }
  return out;
}

async function loadSheets(c: Ctx, f: Filter): Promise<IRow[]> {
  if (f.branch || !c.person) return [];
  const r = await c.sb.from("app_sheets").select("id,title,owner_key,owner_name,source,visibility,share_mode,shared_with,shared_groups,cell_count,updated_at,updated_by_name").is("deleted_at", null).gte("updated_at", f.fromIso).lte("updated_at", f.toIso).order("updated_at", { ascending: false }).limit(CAP);
  const key = c.person.key;
  return ((r.data ?? []) as Any[]).filter((s) => s.owner_key === key || s.visibility === "team" || (s.visibility === "people" && ((s.shared_with ?? []).includes(key) || (s.shared_groups ?? []).some((g: string) => c.groups.includes(g)))))
    .map((s) => ({ ...base(c, "sheet", s.id, null), no: s.title, at: s.updated_at, status: s.visibility, by: s.owner_name ?? null, sub: `${s.cell_count ?? 0} cells${s.source ? ` · ${s.source}` : ""}`, href: `/admin/sheets/${s.id}` }));
}

// ── รวมทุกประเภท ───────────────────────────────────────────────
async function loadAll(c: Ctx, f: Filter, want: Set<DcType>): Promise<IRow[]> {
  const has = (...t: DcType[]) => t.some((x) => want.has(x));
  const parts = await Promise.all([
    has("bill", "tax_invoice", "credit_note", "return") ? loadSales(c, f, want) : [],
    has("pickup") ? loadPickups(c, f) : [],
    has("deferred") ? loadDeferred(c, f) : [],
    has("transfer", "goods_receipt", "transfer_return") ? loadTransfers(c, f, want) : [],
    has("adjustment") ? loadAdjustments(c, f) : [],
    has("count") ? loadCounts(c, f) : [],
    has("period") ? loadPeriods(c, f) : [],
    has("view", "ai_dashboard", "share_link") ? loadSaved(c, f, want) : [],
    has("sheet") ? loadSheets(c, f) : [],
  ]);
  return parts.flat();
}

/** ค้นหาสินค้า (SKU/ชื่อ) ในบิล/ใบคืน → ชุด id */
async function skuHits(c: Ctx, q: string): Promise<Set<string>> {
  const hit = new Set<string>();
  if (q.length < 3) return hit;
  const like = `%${q.replace(/[%_,()]/g, "")}%`;
  const [oi, ri] = await Promise.all([
    c.sb.from("order_items").select("order_id").or(`sku.ilike.${like},name.ilike.${like}`).limit(2000),
    c.sb.from("return_items").select("return_id").or(`sku.ilike.${like},name.ilike.${like}`).limit(2000),
  ]);
  for (const r of (oi.data ?? []) as Any[]) hit.add(`bill:${r.order_id}`);
  for (const r of (ri.data ?? []) as Any[]) hit.add(`return:${r.return_id}`);
  return hit;
}

async function finalize(c: Ctx, rows: IRow[]): Promise<DcRow[]> {
  const ids = [...new Set(rows.map((r) => r._by).filter((x): x is string => !!x && UUID.test(x)))];
  const emps = ids.length ? (((await c.sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? []) as Any[]) : [];
  const nm = new Map(emps.map((e) => [e.id, e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
  return rows.map(({ _by, _doc, _skus, ...r }) => { void _skus; return { ...r, by: r.by ?? (_by ? nm.get(_by) ?? null : null), doc_url: _doc && _doc[1] ? docUrl(_doc[0], _doc[1]) : null }; });
}

// ── GET ────────────────────────────────────────────────────────
async function getHandler(req: NextRequest) {
  try {
    const c = await ctx(req);
    const sp = req.nextUrl.searchParams;
    if (sp.get("detail")) return reply(await detail(c, sp.get("type") as DcType, sp.get("id") ?? ""));
    const today = bkkDay(new Date().toISOString());
    const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : bkkDay(new Date(Date.now() - 89 * 86400000).toISOString());
    const to = DATE.test(sp.get("to") ?? "") ? sp.get("to")! : today;
    if (to < from) throw new HttpError("ช่วงวันที่ไม่ถูกต้อง");
    const branch = sp.get("branch");
    if (branch && !UUID.test(branch)) throw new HttpError("ระบุสาขาไม่ถูกต้อง");
    if (branch && c.vb !== null && !c.vb.includes(branch)) throw new HttpError("ไม่มีสิทธิ์ในสาขานี้", 403);
    const f: Filter = { fromIso: new Date(`${from}T00:00:00+07:00`).toISOString(), toIso: new Date(`${to}T23:59:59.999+07:00`).toISOString(), branch };
    const reqTypes = (sp.get("types") ?? "").split(",").filter((t): t is DcType => (DC_TYPES as readonly string[]).includes(t));
    const status = (sp.get("status") ?? "").trim();
    const q = (sp.get("q") ?? "").trim().toLowerCase().slice(0, 80);
    const size = Math.min(Math.max(Number(sp.get("size")) || 50, 10), 200);
    const page = Math.max(Number(sp.get("page")) || 0, 0);
    const all = sp.get("all") === "1";

    const [rows0, hits] = await Promise.all([loadAll(c, f, c.allowed), q ? skuHits(c, q) : Promise.resolve(new Set<string>())]);
    const truncated = DC_TYPES.filter((t) => rows0.filter((r) => r.type === t).length >= CAP);
    const matchQ = (r: IRow) => !q || hits.has(r.key) || [r.no, r.party, r.ref, r.sub, r.branch, r.brand, r._skus].some((v) => v && v.toLowerCase().includes(q));
    const rowsQ = rows0.filter(matchQ);
    const typeSel = reqTypes.length ? new Set(reqTypes) : null;
    const statuses = new Map<string, number>();
    for (const r of rowsQ) if (!typeSel || typeSel.has(r.type)) statuses.set(r.status, (statuses.get(r.status) ?? 0) + 1);
    const rowsS = status ? rowsQ.filter((r) => r.status === status) : rowsQ;
    const counts: Partial<Record<DcType, number>> = {}, amounts: Partial<Record<DcType, number>> = {};
    for (const r of rowsS) { counts[r.type] = (counts[r.type] ?? 0) + 1; if (r.amount != null && !["voided", "cancelled", "rejected"].includes(r.status)) amounts[r.type] = (amounts[r.type] ?? 0) + r.amount; }
    const list = (typeSel ? rowsS.filter((r) => typeSel.has(r.type)) : rowsS).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    const pageRows = all ? list.slice(0, 5000) : list.slice(page * size, page * size + size);
    const branches = [...c.br.entries()].filter(([id]) => c.vb === null || c.vb.includes(id)).map(([id, b]) => ({ id, code: b.code, name: b.name })).sort((a, b) => String(a.code ?? "").localeCompare(String(b.code ?? "")));
    return reply({
      rows: await finalize(c, pageRows), total: list.length, page, size, counts, amounts,
      statuses: [...statuses.entries()].map(([s, n]) => ({ status: s, n })).sort((a, b) => b.n - a.n),
      allowed: DC_TYPES.filter((t) => c.allowed.has(t)), branches, truncated, range: { from, to },
    });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, e instanceof HttpError ? e.status : 503);
  }
}

// ── รายละเอียดเอกสารใบเดียว ─────────────────────────────────────
const stripCost = (o: Any): Any => Object.fromEntries(Object.entries(o).filter(([k]) => !/cost|profit|margin/i.test(k)));
async function empNames(sb: SupabaseClient, ids: (string | null | undefined)[]): Promise<Record<string, string>> {
  const u = [...new Set(ids.filter((x): x is string => !!x && UUID.test(x)))];
  if (!u.length) return {};
  const r = ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", u)).data ?? []) as Any[];
  return Object.fromEntries(r.map((e) => [e.id, e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
}

async function detail(c: Ctx, type: DcType, id: string): Promise<unknown> {
  if (!(DC_TYPES as readonly string[]).includes(type) || !c.allowed.has(type)) throw new HttpError("ไม่มีสิทธิ์ดูเอกสารประเภทนี้", 403);
  if (!id || id.length > 120) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
  const sb = c.sb;
  const gate = (branchId: string | null | undefined, acl: Acl | "scope") => {
    if (!branchId || (acl === "scope" ? !inScope(c, branchId) : !okAt(c, acl, branchId))) throw new HttpError("เอกสารนี้อยู่นอกสาขา/แบรนด์ที่คุณมีสิทธิ์", 403);
  };
  const custOk = (b: string) => okAt(c, c.acl.cust, b);

  if (type === "bill" || type === "tax_invoice" || type === "credit_note" || type === "return" || type === "pickup") {
    if (!UUID.test(id)) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
    let orderId = id; let extra: Any = {};
    if (type === "tax_invoice") {
      const t = (await sb.from("tax_invoices").select("*").eq("id", id).maybeSingle()).data as Any; if (!t) throw new HttpError("ไม่พบเอกสาร", 404);
      gate(t.branch_id, c.acl.sales); orderId = t.order_id;
      extra = { tax_invoice: { invoice_no: t.invoice_no, status: t.status, issued_at: t.issued_at, amount_total: num(t.amount_total), amount_vat: num(t.amount_vat), amount_before_vat: num(t.amount_before_vat), cancel_reason: t.cancel_reason ?? null, buyer: custOk(t.branch_id) ? t.buyer : null }, doc: ["tax_invoice", t.id] };
    } else if (type === "credit_note") {
      const n = (await sb.from("credit_notes").select("*").eq("id", id).maybeSingle()).data as Any; if (!n) throw new HttpError("ไม่พบเอกสาร", 404);
      gate(n.branch_id, c.acl.sales); orderId = n.order_id;
      extra = { credit_note: { cn_no: n.cn_no, kind: n.kind, reason: n.reason, issued_at: n.issued_at, amount_total: num(n.amount_total), amount_vat: num(n.amount_vat), refund_method: n.refund_method, refund_amount: num(n.refund_amount), original_total: num(n.original_total) }, doc: ["credit_note", n.id] };
    } else if (type === "return") {
      const r = (await sb.from("returns").select("*,return_items(sku,name,qty,line_total,condition,serials),return_exchange_lines(seq,from_sku,from_serial,to_sku,to_name,to_serial,sold_serial,qty,from_amount,sold_amount,to_amount,price_diff),new_order:orders!returns_exchange_order_id_fkey(order_no,client_uuid)").eq("id", id).maybeSingle()).data as Any; if (!r) throw new HttpError("ไม่พบเอกสาร", 404);
      gate(r.branch_id, c.acl.sales); orderId = r.order_id;
      const nm = await empNames(sb, [r.requested_by, r.approved_by]);
      extra = { return: { return_no: r.return_no, type: r.type, kind: r.kind, status: r.status, reason_code: r.reason_code, reason_note: r.reason_note, refund_method: r.refund_method, refund_amount: num(r.refund_amount), restock: r.restock, created_at: r.created_at, completed_at: r.completed_at, requested_by: nm[r.requested_by] ?? null, approved_by: nm[r.approved_by] ?? null, jst_state: r.jst_state, items: r.return_items ?? [], oa_no: r.oa_no ?? null, ext_cn_no: r.ext_cn_no ?? null, paperwork_state: r.paperwork_state ?? "none", purchase_days: r.purchase_days ?? null, over_window: !!r.over_window,
        exchange: r.type === "exchange" ? { state: r.exchange_state, credit: num(r.exchange_credit), collect: num(r.exchange_collect), refund: num(r.exchange_refund), new_order_no: r.new_order?.order_no ?? null, new_client_uuid: r.new_order?.client_uuid ?? null, lines: r.return_exchange_lines ?? [] } : null }, doc: ["return", r.id] };
    } else if (type === "pickup") {
      const p = (await sb.from("pos_order_pickups").select("*").eq("order_id", id).maybeSingle()).data as Any; if (!p) throw new HttpError("ไม่พบเอกสาร", 404);
      gate(p.branch_id, c.acl.sales);
      extra = { pickup: { status: p.status, due_date: p.due_date, contact_name: custOk(p.branch_id) ? p.contact_name : null, contact_phone: custOk(p.branch_id) ? p.contact_phone : null, note: p.note, items: ((p.items ?? []) as Any[]).map(stripCost), created_at: p.created_at, completed_at: p.completed_at } };
    }
    const o = (await sb.from("orders").select("id,order_no,client_uuid,branch_id,status,channel,customer_name,customer_phone,subtotal,discount_total,vat_amount,grand_total,paid_total,change_amount,note,reference_no,created_at,voided_at,void_reason,cashier_id,salesperson_id").eq("id", orderId).maybeSingle()).data as Any;
    if (!o) { if (type === "bill") throw new HttpError("ไม่พบบิล", 404); return { type, ...extra, order: null }; }
    gate(o.branch_id, c.acl.sales);
    const [items, pays, nm] = await Promise.all([
      sb.from("order_items").select("id,sku,name,qty,unit_price,discount_amount,line_total,returned_qty,is_gift,gift_of_sku,order_item_serials(serial_no)").eq("order_id", o.id).order("sort_order"),
      sb.from("order_payments").select("method,amount,card_brand,card_last4,reference_no,installment_months").eq("order_id", o.id),
      empNames(sb, [o.cashier_id, o.salesperson_id]),
    ]);
    const co = custOk(o.branch_id);
    const docs = type === "bill" ? (await listOrderDocs(o)).filter((d) => !d.internal || c.P("sales.trace")) : null;
    const doc = (extra.doc as [DocKind, string] | undefined) ?? ["receipt", o.client_uuid];
    return {
      type, ...extra, doc: undefined, doc_url: docUrl(doc[0], doc[1]), docs,
      order: { order_no: o.order_no, client_uuid: o.client_uuid, status: o.status, channel: o.channel, branch: brName(c, o.branch_id), brand: brandOf(c, o.branch_id), created_at: o.created_at,
        customer: co ? o.customer_name : null, customer_phone: co ? o.customer_phone : null, customer_hidden: !co,
        subtotal: num(o.subtotal), discount: num(o.discount_total), vat: num(o.vat_amount), total: num(o.grand_total), paid: num(o.paid_total), change: num(o.change_amount),
        note: o.note, reference_no: o.reference_no, voided_at: o.voided_at, void_reason: o.void_reason, cashier: nm[o.cashier_id] ?? null, salesperson: nm[o.salesperson_id] ?? null },
      items: ((items.data ?? []) as Any[]).map((i) => ({ sku: i.sku, name: i.name, qty: num(i.qty), unit_price: num(i.unit_price), discount: num(i.discount_amount), total: num(i.line_total), returned: num(i.returned_qty), gift: !!i.is_gift, gift_of: i.gift_of_sku, serials: ((i.order_item_serials ?? []) as Any[]).map((s) => s.serial_no) })),
      payments: ((pays.data ?? []) as Any[]).map((p) => ({ method: p.method, amount: num(p.amount), detail: [p.card_brand, p.card_last4 ? `•••• ${p.card_last4}` : null, p.installment_months ? `${p.installment_months}m` : null, p.reference_no].filter(Boolean).join(" · ") })),
      can_trace: c.P("sales.trace"),
    };
  }

  if (type === "deferred") {
    if (!UUID.test(id)) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
    const d = (await sb.from("pos_deferred_sales").select("id,branch_id,created_by,state,draft,agreed_total,occurred_at,delivered,reason,payments,result,posted_by,posted_at,created_at").eq("id", id).maybeSingle()).data as Any;
    if (!d) throw new HttpError("ไม่พบเอกสาร", 404);
    gate(d.branch_id, "scope");
    const nm = await empNames(sb, [d.created_by, d.posted_by]);
    const co = custOk(d.branch_id);
    return { type, deferred: { no: `DS-${String(d.id).slice(0, 8).toUpperCase()}`, state: d.state, branch: brName(c, d.branch_id), occurred_at: d.occurred_at, created_at: d.created_at, delivered: d.delivered, reason: d.reason,
      agreed_total: num(d.agreed_total ?? d.draft?.grand_total), subtotal: num(d.draft?.subtotal), discount: num(d.draft?.discount_total), customer: co ? d.draft?.customer_name ?? null : null, customer_phone: co ? d.draft?.customer_phone ?? null : null,
      items: ((d.draft?.items ?? []) as Any[]).map(stripCost), payments: Array.isArray(d.payments) ? d.payments : [], created_by: nm[d.created_by] ?? null, posted_by: nm[d.posted_by] ?? null, posted_at: d.posted_at,
      order_no: d.result?.order_no ?? null } };
  }

  if (type === "transfer" || type === "goods_receipt" || type === "transfer_return") {
    const posId = id.split("~")[0];
    if (!UUID.test(posId)) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
    let q = sb.from("pos_ow_transfers").select("pos_transfer_id,transfer_no,from_branch_id,to_branch_id,status,pos_snapshot,created_at,updated_at").eq("pos_transfer_id", posId);
    const src = owSource(); if (src) q = q.eq("source", src);
    const t = (await q.maybeSingle()).data as Any;
    if (!t) throw new HttpError("ไม่พบใบโอน", 404);
    if (!inScope(c, t.from_branch_id) && !inScope(c, t.to_branch_id)) throw new HttpError("เอกสารนี้อยู่นอกสาขาที่คุณมีสิทธิ์", 403);
    const s = { ...(t.pos_snapshot ?? {}) } as Any; delete s.ow_state; delete s.ow_ids;
    const ids = [s.requested_by, s.approved_by, s.packed_by, s.shipped_by, s.received_by, ...((s.receipts ?? []) as Any[]).map((r) => r.by), ...((s.returns ?? []) as Any[]).flatMap((r) => [r.created_by, r.requested_by])];
    return { type, focus: id.includes("~") ? id.split("~")[1] : null, transfer: s, transfer_no: t.transfer_no, from: brName(c, t.from_branch_id), to: brName(c, t.to_branch_id), names: await empNames(sb, ids),
      docs: listTransferDocs({ ...s, id: posId, transfer_no: t.transfer_no }), href: `/admin/transfers?doc=${encodeURIComponent(t.transfer_no)}` };
  }

  if (type === "adjustment") {
    if (!UUID.test(id)) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
    const a = (await sb.from("pos_stock_adjustments").select("*").eq("id", id).maybeSingle()).data as Any;
    if (!a) throw new HttpError("ไม่พบเอกสาร", 404);
    gate(a.branch_id, c.acl.inv);
    const cost = okAt(c, c.acl.cost, a.branch_id);
    const nm = await empNames(sb, [a.requested_by, a.decided_by]);
    return { type, adjustment: { adj_no: a.adj_no, status: a.status, branch: brName(c, a.branch_id), reason_code: a.reason_code, note: a.note, requested_at: a.requested_at, decided_at: a.decided_at, decision_note: a.decision_note,
      requested_by: nm[a.requested_by] ?? null, decided_by: nm[a.decided_by] ?? null, total_value: cost ? num(a.total_value) : null, lines: ((a.lines ?? []) as Any[]).map((l) => (cost ? l : stripCost(l))) } };
  }

  if (type === "count") {
    const [kind, rid] = id.split("~");
    if (!UUID.test(rid ?? "")) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
    const adminMode = c.P("inventory.count_plan") || c.P("inventory.count_approve");
    if (kind === "r") {
      const runs = await loadRuns(sb, { runId: rid });
      const run = runs[0]; if (!run) throw new HttpError("ไม่พบรอบนับ", 404);
      gate(run.branch_id, "scope");
      return { type, run, mode: adminMode ? "admin" : "store", href: `/admin/work?view=counts&run=${rid}` };
    }
    const s = (await sb.from("pos_count_sessions").select("id,count_no,branch_id,status,count_kind,scope_type,mode,blind,note,created_by,created_at,submitted_by,submitted_at,approved_by,approved_at,cancelled_at,cancel_reason,run_id").eq("id", rid).maybeSingle()).data as Any;
    if (!s) throw new HttpError("ไม่พบรอบนับ", 404);
    gate(s.branch_id, "scope");
    const showSys = !(s.blind && ["counting", "recount"].includes(s.status));
    const cost = okAt(c, c.acl.cost, s.branch_id);
    const lines = ((await sb.from("pos_count_lines").select("sku,name,track_serial,snapshot_qty,count1,count2,final_qty,variance,variance_value,skipped,skip_reason").eq("session_id", s.id).limit(2000)).data ?? []) as Any[];
    const nm = await empNames(sb, [s.created_by, s.submitted_by, s.approved_by]);
    return { type, session: { ...s, branch: brName(c, s.branch_id), created_by: nm[s.created_by] ?? null, submitted_by: nm[s.submitted_by] ?? null, approved_by: nm[s.approved_by] ?? null },
      lines: lines.map((l) => ({ sku: l.sku, name: l.name, counted: num(l.final_qty ?? l.count2 ?? l.count1), sys: showSys ? num(l.snapshot_qty) : null, variance: showSys ? num(l.variance) : null, value: showSys && cost ? num(l.variance_value) : null, skipped: !!l.skipped, skip_reason: l.skip_reason })),
      href: s.run_id ? `/admin/work?view=counts&run=${s.run_id}` : "/pos/count" };
  }

  if (type === "period") {
    const [b, period, ver] = id.split("~");
    if (!UUID.test(b ?? "") || !/^\d{4}-\d{2}$/.test(period ?? "") || !/^\d+$/.test(ver ?? "")) throw new HttpError("ระบุเอกสารไม่ถูกต้อง");
    gate(b, "scope");
    const v = (await sb.from("pos_period_versions").select("*").eq("branch_id", b).eq("period", period).eq("version", Number(ver)).maybeSingle()).data as Any;
    if (!v) throw new HttpError("ไม่พบงวด", 404);
    const fin = c.P("finance.view") && okAt(c, c.acl.fin, b);
    const nm = await empNames(sb, [v.closed_by]);
    return { type, period: { branch: brName(c, b), period, version: v.version, closed_at: v.closed_at, closed_by: nm[v.closed_by] ?? null, note: v.note, summary: fin ? v.summary : { from: v.summary?.from, to: v.summary?.to, open_items: v.summary?.open_items, stock: { skus_out_of_balance: v.summary?.stock?.skus_out_of_balance } }, financial: fin } };
  }

  // มุมมอง/แดชบอร์ด/ลิงก์/ชีต — รายละเอียดอยู่ในแถวแล้ว (ไม่มีข้อมูลยอดเพิ่ม)
  return { type };
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
