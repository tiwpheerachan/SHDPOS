// =====================================================================
// /api/share/page?token= — ลิงก์สาธารณะของ "มุมมองหน้า" (มาตรฐาน PageViews) · ไม่ต้องล็อกอิน · เห็นเฉพาะหน้านั้นตามมุมมอง
//   ภาพนิ่ง = ข้อมูล ณ ตอนแชร์ (บิลแบบย่อ ไม่มีลูกค้า/ต้นทุน) · สด = โหลดใหม่ทุกครั้งตามช่วงวันที่ของมุมมอง (ภายในสาขาที่ผู้แชร์เห็น)
//   รองรับ report: dashboard · customers (?part=overview|crm|drill — ตัดข้อมูลส่วนตัวลูกค้า)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadSalesData } from "@/lib/server/sales-data";
import { openShareLink, viewScope } from "@/lib/server/share-scope";
import { getFreshness } from "@/lib/server/data-freshness";
import { anonCustomers, stripCustomerFields } from "@/lib/server/customer-anon";
import { aclBrands } from "@/lib/sso/access";
import { resolveAuthz } from "@/lib/sso/grants";
import { visibleBrandIds } from "@/lib/sso/scope";
import { effectivePrices } from "@/lib/server/effective-prices";
import { stockReport } from "@/lib/server/stock-trace";
import { visibleBranchIds as visibleBranchIdsScope } from "@/lib/sso/scope";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

async function getHandler(req: NextRequest) {
  const sb = supabaseAdmin();
  const part = req.nextUrl.searchParams.get("part");
  const o = await openShareLink(sb, req.nextUrl.searchParams.get("token") ?? "", "page_view", !part);
  if ("error" in o) return reply({ error: o.error }, o.status);
  const { link } = o;
  const v = (await sb.from("pos_report_views").select("id,name,report,state").eq("id", link.target_id).maybeSingle()).data;
  if (!v) return reply({ error: "มุมมองนี้ถูกลบแล้ว" }, 404);
  if (link.mode === "snapshot" && link.snapshot) return reply({ report: v.report, name: v.name, mode: "snapshot", snapshot_at: link.snapshot_at, snapshot: link.snapshot });
  if (v.report === "customers") {
    // ลูกค้า: สาขาที่ผู้แชร์เห็น ∩ แบรนด์/สาขาของมุมมอง · ตัดชื่อ/เบอร์ลูกค้าทุกครั้ง · เจาะดูได้เฉพาะตัวเลขรวม (ไม่มีรายชื่อ)
    const st = (v.state ?? {}) as { brandId?: string | null; branchId?: string | null; days?: number };
    const isU = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);
    const owner = (link.branches as string[] | null) ?? null;
    const base = { p_acl: link.access?.customer ?? null, p_branches: owner, p_branch: isU(st.branchId) && (!owner || owner.includes(st.branchId)) ? st.branchId : null, p_brand: isU(st.brandId) ? st.brandId : null };
    if (owner && isU(st.branchId) && !owner.includes(st.branchId)) return reply({ error: "ผู้แชร์ไม่มีสิทธิ์เห็นสาขานี้แล้ว" }, 403);
    const sp = req.nextUrl.searchParams;
    if (!part) return reply({ report: v.report, name: v.name, mode: "live", state: v.state });
    if (part === "overview") {
      const r = await sb.rpc("pos_crm_overview", { ...base, p_days: Number(sp.get("days")) || st.days || 30 });
      return r.error ? reply({ error: r.error.message }, 500) : reply({ overview: stripCustomerFields(anonCustomers(r.data), link.access?.fields?.customers ?? []) });
    }
    if (part === "crm") {
      const r = await sb.rpc("pos_crm_insights", { ...base, p_acl: link.access ? link.access.insights ?? null : null });
      return r.error ? reply({ error: r.error.message }, 500) : reply({ crm: stripCustomerFields(anonCustomers(r.data), link.access?.fields?.customers ?? []) });
    }
    if (part === "drill") {
      const DIMS = ["seg4", "rfm", "rec_band", "spend_band", "bills_band", "cohort", "corp", "source", "brand", "branch", "month", "staff"];
      const by = String(sp.get("by") || "seg4"); if (!DIMS.includes(by)) return reply({ error: "bad dimension" }, 400);
      let f: Record<string, unknown> = {}; try { f = JSON.parse(sp.get("f") || "{}"); } catch { return reply({ error: "bad filter" }, 400); }
      const clean: Record<string, unknown> = {};
      for (const k of [...DIMS, "new_days", "active_days", "returning_days", "at_risk", "repeat", "gap_band"]) {
        const x = f[k]; if (x === undefined || x === null || x === "") continue;
        if (k === "brand" || k === "branch") { const arr = (Array.isArray(x) ? x : [x]).map(String).filter(isU); if (arr.length) clean[k] = arr; } else clean[k] = String(x).slice(0, 120);
      }
      const r = await sb.rpc("pos_crm_drill", { ...base, p_f: clean, p_by: by, p_limit: 1 });
      if (r.error) return reply({ error: r.error.message }, 500);
      const d = r.data as Record<string, unknown>; d.people = [];
      return reply(d);
    }
    return reply({ error: "bad part" }, 400);
  }
  if (v.report === "stock") {
    // สต๊อก (ภาพรวม + รายสาขา): เห็นไม่เกินสาขาของผู้แชร์ "ตอนนี้" · ไม่มีมูลค่า/ต้นทุน
    const st = (v.state ?? {}) as { branch?: string; days?: number };
    const by = (link as { created_by?: string | null }).created_by;
    let scope: string[] | null = [];
    if (by) {
      const emp = (await sb.from("employees").select("id,email").eq("id", by).maybeSingle()).data;
      const authz = await resolveAuthz({ email: emp?.email ?? "", union_id: `share:${by}`, pin_employee_id: emp?.email ? undefined : by, name: "" } as never);
      scope = await visibleBranchIdsScope(authz);
    }
    if (st.branch && /^[0-9a-f-]{36}$/i.test(st.branch)) scope = scope === null || scope.includes(st.branch) ? [st.branch] : [];
    if (scope !== null && !scope.length) return reply({ report: "stock", name: v.name, mode: "live", state: v.state, empty: true });
    const days = [7, 30, 90].includes(Number(st.days)) ? Number(st.days) : 30;
    const [overview, branches] = await Promise.all([stockReport(sb, "overview", scope, days, false), stockReport(sb, "branches", scope, days, false)]);
    return reply({ report: "stock", name: v.name, mode: "live", state: v.state, overview, branches });
  }
  if (v.report === "catalog_sheet") {
    // สินค้า (แท็บสินค้าและราคา): ตามตัวกรองหลักของมุมมอง · เห็นไม่เกินแบรนด์ของผู้แชร์ "ตอนนี้" · ไม่มีต้นทุน · ตัดคอลัมน์ตามสิทธิ์รายคอลัมน์ของผู้แชร์
    const st = (v.state ?? {}) as { q?: string; brand?: string; cond?: string; pos?: string };
    let brands = aclBrands(link.access?.sales ?? null);
    const by = (link as { created_by?: string | null }).created_by;
    if (by) {
      const emp = (await sb.from("employees").select("id,email").eq("id", by).maybeSingle()).data;
      const authz = await resolveAuthz({ email: emp?.email ?? "", union_id: `share:${by}`, pin_employee_id: emp?.email ? undefined : by, name: "" } as never);
      const vb = visibleBrandIds(authz);
      brands = brands === null ? vb : vb === null ? brands : brands.filter((b) => vb.includes(b));
    }
    const isU = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);
    const rows: Record<string, unknown>[] = []; let total = 0;
    for (let off = 0; off < 60000; off += 5000) {
      const r = await sb.rpc("pos_catalog_list", { p_q: (st.q ?? "").slice(0, 100) || null, p_brands: brands, p_allow_nobrand: brands === null, p_brand: isU(st.brand) ? st.brand : null,
        p_cond: st.cond || null, p_pos: ["all", "in", "active", "noprice", "not_in"].includes(st.pos ?? "") ? st.pos : "all", p_sort: "revenue", p_limit: 5000, p_offset: off });
      if (r.error) return reply({ error: r.error.message }, 500);
      const d = r.data as { total: number; rows: Record<string, unknown>[] }; total = d.total; rows.push(...d.rows);
      if (d.rows.length < 5000) break;
    }
    const hide = new Set(link.access?.fields?.pricing ?? []);
    const DROP: Record<string, string[]> = { ref_price: ["ref_price", "ref_price_at"], actual_price: ["avg_price_90d"], sales: ["units_90d", "revenue_90d", "bills_90d", "units_all", "revenue_all", "branches_90d", "last_sold", "bills_all"], stock: ["on_hand", "stock_branches"] };
    const drop = ["cost", ...[...hide].flatMap((k) => DROP[k] ?? [])];
    for (const r of rows) for (const k of drop) delete r[k];
    // ราคาขายตอนนี้ (รวมโปรที่ใช้ทุกสาขา)
    const posIds = rows.map((r) => r.pos_id).filter(Boolean) as string[];
    const eff = posIds.length ? await effectivePrices(sb, "00000000-0000-0000-0000-000000000000", posIds) : new Map();
    for (const r of rows) { const e = r.pos_id ? eff.get(r.pos_id as string) : null; r.current_price = e?.price ?? r.price ?? null; r.rule_name = hide.has("promo") ? null : e?.rule_name ?? null; }
    return reply({ report: v.report, name: v.name, mode: "live", state: v.state, rows, total, hidden_fields: [...hide] });
  }
  if (v.report !== "dashboard") return reply({ error: "หน้านี้ยังไม่รองรับลิงก์ข้อมูลสด" }, 400);

  const st = (v.state ?? {}) as { filter?: { range?: string; from?: string; to?: string; branchIds?: string[] } };
  try {
    // สาขา: ตามที่ผู้แชร์เห็น ∩ สาขาที่มุมมองกรองไว้ (แบรนด์กรองฝั่งหน้าเว็บ เพราะร้านรวมแบรนด์ขายหลายแบรนด์)
    const sc = await viewScope(sb, link.branches, { page: { filter: { range: st.filter?.range, from: st.filter?.from, to: st.filter?.to, branchIds: st.filter?.branchIds } } } as never, "30d");
    const span = +sc.to - +sc.from;
    const now = new Date(Date.now() + 7 * 3600_000);
    const paceFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1) - 7 * 3600_000);
    const yf = new Date(sc.from), yt = new Date(sc.to); yf.setFullYear(yf.getFullYear() - 1); yt.setFullYear(yt.getFullYear() - 1);
    const opt = { allowed: sc.allowed, showCost: false, own: null, legacy: true, publicView: true, acl: link.access?.sales ?? undefined, hidden: link.access?.fields?.sales ?? [] };
    const [cur, pace, yoy, fresh] = await Promise.all([
      loadSalesData(sb, { ...opt, from: new Date(+sc.from - span), to: sc.to }),
      loadSalesData(sb, { ...opt, from: paceFrom, to: new Date() }),
      loadSalesData(sb, { ...opt, from: yf, to: yt }),
      getFreshness(sb),
    ]);
    return reply({ report: v.report, name: v.name, mode: "live", state: v.state, data: [cur, pace, yoy], fresh });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "อ่านข้อมูลไม่สำเร็จ" }, 503);
  }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
