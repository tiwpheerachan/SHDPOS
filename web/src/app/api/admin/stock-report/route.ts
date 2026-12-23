// =====================================================================
// /api/admin/stock-report — รายงานสต๊อกจากเซิร์ฟเวอร์ (สมุดเข้า-ออกครบทุกทาง 0133/0134)
//   ?kind=overview&branch=&days=30   → KPI + กราฟรายวัน (เข้า/ออกตามประเภท · ยอดคงเหลือสิ้นวัน) + ออกมากสุด + รายการล่าสุด + ความตรงของสมุด
//   ?kind=products&branch=&days=30   → รายสินค้า: ยอดแยกส่วน · พอขายกี่วัน · สถานะ · คำแนะนำรายสาขา (lib/stock-status)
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
import { branchDetail, productDetail, serialRegister, snProducts, billDetail, stockAdvice, stockReport } from "@/lib/server/stock-trace";
import { serialJourney } from "@/lib/server/serial-journey";
import { stockProducts } from "@/lib/server/stock-products";
import { aclAny, aclFor, aclOk } from "@/lib/sso/access";
import { brandLimit } from "@/lib/server/brand-limit";
import { requireSameOrigin } from "@/lib/server/pos-context";
import { withCompression } from "@/lib/server/with-compression";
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

async function getHandler(req: NextRequest) {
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

    // คนที่จำกัดแบรนด์: ตัดแถวของแบรนด์อื่นออก (ค่าคงเหลือ/SN รายสินค้า)
    const lim = await brandLimit(profile.email, authz, ["inventory.view"]);
    const onlyMine = async <T extends { product_id: string; branch_id?: string | null }>(rows: T[]): Promise<T[]> => {
      if (lim === null || !rows.length) return rows;
      const ids = [...new Set(rows.map((x) => x.product_id))], brand = new Map<string, string | null>();
      for (let i = 0; i < ids.length; i += 200) { const r = await sb.from("products").select("id,brand_id").in("id", ids.slice(i, i + 200)); if (r.error) throw Error("ตรวจสิทธิ์แบรนด์ไม่สำเร็จ"); for (const x of r.data ?? []) brand.set(x.id as string, x.brand_id as string | null); }
      const seen = (b: string | null, br2?: string | null) => (br2 !== undefined ? aclOk(lim, b, br2) : (b ? lim.pairs.some((p) => p.b === b) : lim.nb !== "none"));
      return rows.filter((x) => seen(brand.get(x.product_id) ?? null, x.branch_id));
    };
    const pidQ = sp.get("product");
    if (lim !== null && pidQ && UUID.test(pidQ) && !(await onlyMine([{ product_id: pidQ }])).length) return reply({ error: "ไม่มีสิทธิ์แบรนด์ของสินค้านี้" }, 403);
    if (kind === "ledger") {
      const product = sp.get("product"); const types = (sp.get("types") ?? "").split(",").filter((t) => TYPES.includes(t));
      const r = await sb.rpc("pos_stock_ledger", { p_branches: scope, p_product: product && UUID.test(product) ? product : null, p_types: types.length ? types : null,
        p_from: sp.get("from") ? `${sp.get("from")}T00:00:00+07:00` : null, p_to: sp.get("to") ? new Date(Date.parse(`${sp.get("to")}T00:00:00+07:00`) + 86400_000).toISOString() : null,
        p_q: (sp.get("q") ?? "").slice(0, 80), p_limit: Math.min(2000, Number(sp.get("limit")) || 300), p_offset: Number(sp.get("offset")) || 0 });
      if (r.error) throw Error(r.error.message);
      const raw = (r.data ?? []) as { employee_id: string | null; branch_id: string; product_id: string; total: number }[], rows = await onlyMine(raw);
      const emps = [...new Set(rows.map((x) => x.employee_id).filter(Boolean))] as string[];
      const brIds = [...new Set(rows.map((x) => x.branch_id))];
      const [e, b] = await Promise.all([emps.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", emps) : { data: [] }, brIds.length ? sb.from("branches").select("id,code,name,name_th").in("id", brIds) : { data: [] }]);
      return reply({ rows, total: raw[0]?.total ?? 0, employees: e.data ?? [], branches: b.data ?? [] });
    }

    if (kind === "bill") { const no = (sp.get("no") ?? "").trim().slice(0, 60); if (!no) return reply({ error: "ระบุเลขบิล" }, 400); const r = await billDetail(sb, no, allowed, cost); return reply(r, "error" in r ? 404 : 200); }
    if (kind === "products") { // รายสินค้า + สถานะ — กรองสิทธิ์รายแบรนด์×สาขาทุกแถว
      const acl = await aclFor(profile.email, authz, "inventory.view"), costAcl = await aclFor(profile.email, authz, "report.cost");
      return reply(await stockProducts(sb, scope, acl, aclAny(costAcl) ? costAcl : false, days));
    }
    if (kind === "sn_products") { const r = await snProducts(sb, scope); return reply({ ...r, rows: await onlyMine(r.rows as { product_id: string }[]) }); }
    if (kind === "serials") {
      const st = (sp.get("status") ?? "in_stock,reserved,defective").split(",").filter((x) => ["in_stock", "reserved", "defective", "sold", "transferred", "returned"].includes(x));
      const pid = sp.get("product");
      const reg = await serialRegister(sb, scope, { statuses: sp.get("status") === "all" ? null : st, q: (sp.get("q") ?? "").trim().replace(/[%,()]/g, "").slice(0, 60), product: pid && UUID.test(pid) ? pid : null });
      return reply({ ...reg, groups: await onlyMine(reg.groups) });
    }
    if (kind === "advice") {
      const n = (k: string, d: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number(sp.get(k)) || d));
      return reply(await stockAdvice(sb, scope, { coverDays: n("cover", 7, 1, 60), targetDays: n("target", 30, 7, 120), ageDays: n("age", 90, 14, 720) }));
    }
    if (kind === "branch_detail") { if (!br) return reply({ error: "เลือกสาขา" }, 400); return reply(await branchDetail(sb, br, cost)); }
    if (kind === "product_detail") { const pid = sp.get("product") ?? ""; if (!UUID.test(pid)) return reply({ error: "สินค้าไม่ถูกต้อง" }, 400); return reply(await productDetail(sb, pid, scope, cost)); }
    if (kind === "serial") { const sn = (sp.get("sn") ?? "").trim().slice(0, 120); if (!sn) return reply({ error: "ระบุ SN" }, 400); return reply(await serialJourney(sb, sn, allowed, await aclFor(profile.email, authz, "inventory.view"), { transferDocs: hasPerm(profile.email, authz, "transfer.request"), traceDocs: hasPerm(profile.email, authz, "sales.trace") })); }
    if (kind === "daily") { // กราฟรายวันของสินค้าเดียว (หน้าสมุดเข้า-ออก)
      const product = sp.get("product");
      const r = await sb.rpc("pos_stock_daily", { p_branches: scope, p_from: from, p_to: today, p_product: product && UUID.test(product) ? product : null });
      if (r.error) throw Error(r.error.message);
      return reply({ daily: (r.data ?? []).map((d: { closing_value: number }) => (cost ? d : { ...d, closing_value: null })) });
    }
    return reply(await stockReport(sb, kind === "branches" ? "branches" : "overview", scope, days, cost));
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านรายงานสต๊อกไม่สำเร็จ" }, 503); }
}

// POST {action:"task", branch_id, title, description, priority} → งานใน "งานของฉัน/ทีม" (pos_work_items) มอบให้ผู้สร้าง แล้วมอบต่อได้ที่หน้างาน
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
    const authz = await resolveAuthz(profile);
    if (!authz.allowed || !authz.employee_id || !hasPerm(profile.email, authz, "inventory.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    if (b.action !== "task") return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
    const br = String(b.branch_id ?? ""), allowed = await visibleBranchIds(authz);
    if (!UUID.test(br) || (allowed !== null && !allowed.includes(br))) return reply({ error: "สาขาไม่ถูกต้อง" }, 403);
    const title = String(b.title ?? "").trim().slice(0, 200), desc = String(b.description ?? "").trim().slice(0, 4000);
    if (title.length < 3) return reply({ error: "ระบุหัวข้องาน" }, 400);
    const priority = ["low", "normal", "high", "urgent"].includes(String(b.priority)) ? String(b.priority) : "normal";
    const due = new Date(Date.now() + ({ urgent: 2, high: 8, normal: 24, low: 72 } as Record<string, number>)[priority] * 3600_000).toISOString();
    const r = await supabaseAdmin().from("pos_work_items").insert({ branch_id: br, created_by: authz.employee_id, assigned_to: authz.employee_id, title, description: desc || title, priority, due_at: due, source_kind: "manual" }).select("id").single();
    if (r.error) return reply({ error: "สร้างงานไม่สำเร็จ: " + r.error.message }, 409);
    return reply({ ok: true, id: r.data.id });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "สร้างงานไม่สำเร็จ" }, 503); }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
