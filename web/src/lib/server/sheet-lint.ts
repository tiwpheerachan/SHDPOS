// =====================================================================
// ตรวจคำผิด/ค่าน่าสงสัยในชีตแม่แบบ (ฝั่งเซิร์ฟเวอร์) — โหลดบริบทตามสิทธิ์ผู้ใช้ แล้วรัน lintTemplate (lib/sheets/template-lint)
//   สินค้า: ราคา/ข้อมูลสินค้า = แบรนด์ที่เห็นได้ (sales.view) · ต้นทุน = แบรนด์ที่ดูต้นทุนได้ · นับสต๊อก/แคมเปญ = ทั้งแคตตาล็อก (รายการมาจากรอบนับ/แคมเปญ)
//   ต้นทุนใช้ตรวจ "ต่ำกว่าทุน" เฉพาะผู้มีสิทธิ์ report.cost (ไม่ส่งตัวเลขต้นทุนออกไปในข้อความ)
//   คำแก้แต่ละข้อแปลงเป็นคำสั่งแก้ช่อง (ops) พร้อมค่าเดิม → ผู้ใช้กดรับเองผ่านเส้นทางเดียวกับ AI ช่วยทำ
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
import { bkkToday } from "@/lib/count-schedule";
import type { Op } from "@/lib/sheets/collab-ops";
import type { Workbook } from "@/lib/sheets/model";
import { templateFingerprint, type SheetTemplate, type T3, type TemplateBinding } from "@/lib/sheets/templates";
import { fixOps, lintTemplate, type LintCtx, type LintIssue, type LintProduct, type LintRule } from "@/lib/sheets/template-lint";
import type { BranchLite } from "@/lib/pricing/import-parse";
import { brandsFor, costAccess } from "@/lib/server/sheet-preview";
import { loadPriceTypes } from "@/lib/server/price-types";
import type { Who } from "@/lib/server/sheet-templates";
import { commissionCtx } from "@/lib/server/commission";

const NONE = "00000000-0000-0000-0000-000000000000";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any, cap = 50_000): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < cap; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}
export type LintIssueOut = Omit<LintIssue, "fixes"> & { fixes?: { label: T3; ops: Op[] }[] };
export type LintOut = { fp: string; sheet: string; issues: LintIssueOut[]; counts: { error: number; warn: number; info: number }; rows: number; truncated: boolean };

/** บริบทการตรวจ (สินค้า/สาขา/กฎราคา/รายการแบรนด์-หมวด-ชื่อโปร) ตามสิทธิ์ผู้ใช้ */
export async function lintContext(sb: SupabaseClient, w: Who, t: SheetTemplate, sheet?: { wb: Workbook; b: TemplateBinding }): Promise<LintCtx> {
  // แม่แบบค่าคอม: ตัวตรวจใช้เฉพาะบริบทค่าคอม (ไม่ใช้แคตตาล็อก/บาร์โค้ดทั่วไป) · มีชีต = โหลดเฉพาะสินค้าที่ชีตอ้าง · จำผลต่อคำขอ (พรีวิวใช้ชุดเดียวกัน)
  if (t.id === "commission") return { today: bkkToday(), products: [], be: true, commission: await commissionCtx(sb, w, sheet ? { wb: sheet.wb, t, b: sheet.b } : undefined) };
  await loadPriceTypes(sb); // ประเภทราคาที่เพิ่มเอง → ตัวอ่าน enum รู้จัก
  const brands = t.id === "stock_count" || t.id === "campaign_sku" || t.id === "transfer_request" ? null : await brandsFor(w, t.id === "cost" ? "report.cost" : "sales.view");
  const cost = await costAccess(w);
  const prods = brands !== null && !brands.length ? [] : await pageAll<LintProduct & { brand_id: string | null }>((f, to) => {
    let q = sb.from("products").select("id,sku,name_th,price,cost,brand_id,category_id,is_active,track_serial").order("sku").order("id").range(f, to);
    if (brands !== null) q = q.in("brand_id", brands);
    return q;
  });
  // ต้นทุนไม่ออกนอกเซิร์ฟเวอร์ — ใช้ตรวจภายในเท่านั้น และเฉพาะแบรนด์ที่ดูต้นทุนได้
  const products = prods.map((p) => ({ ...p, price: p.price == null ? null : Number(p.price), cost: cost.ok(p.brand_id ?? null) && p.cost != null ? Number(p.cost) : null }));
  const ctx: LintCtx = { today: bkkToday(), products, costOk: cost.any ? cost.ok : undefined, be: true };
  const ids = new Set(products.map((p) => p.id));
  const bc = await pageAll<{ product_id: string; barcode: string }>((f, to) => sb.from("product_barcodes").select("product_id,barcode").order("barcode").range(f, to), 100_000).catch(() => []);
  ctx.barcodes = new Map(bc.filter((x) => ids.has(x.product_id)).map((x) => [String(x.barcode).replace(/\D/g, ""), x.product_id]));
  if (t.id === "price") {
    const [vb, br, rules, names] = await Promise.all([
      visibleBranchIds(w.authz),
      sb.from("branches").select("id,code,name,name_th,is_active").order("code"),
      pageAll<LintRule>((f, to) => sb.from("pos_price_rules").select("name,scope,product_ids,brand_id,category_id,branch_ids,starts_at,ends_at,status").eq("status", "active").gt("ends_at", new Date().toISOString()).order("id").range(f, to), 20_000),
      sb.from("pos_price_rules").select("name").neq("status", "cancelled").order("created_at", { ascending: false }).limit(1000),
    ]);
    const all = ((br.data ?? []) as (BranchLite & { is_active: boolean })[]);
    ctx.branches = all.filter((x) => x.is_active && (vb === null || vb.includes(x.id)));
    ctx.branchesOutside = all.filter((x) => !ctx.branches!.some((y) => y.id === x.id));
    ctx.rules = rules.map((r) => ({ ...r, product_ids: r.product_ids ?? [], branch_ids: r.branch_ids ?? [] }));
    ctx.promoNames = [...new Set((names.data ?? []).map((x) => String(x.name ?? "").trim()).filter(Boolean))];
  }
  if (t.id === "product_bulk") {
    const scope = visibleBrandIds(w.authz);
    const [bn, cn] = await Promise.all([sb.from("brands").select("id,name").order("name").limit(2000), sb.from("categories").select("name_th").limit(5000)]);
    ctx.brands = (bn.data ?? []).filter((x) => brands === null ? scope === null || scope.includes(x.id as string) : brands.includes(x.id as string)).map((x) => String(x.name));
    ctx.categories = [...new Set((cn.data ?? []).map((x) => String(x.name_th ?? "")).filter(Boolean))];
  }
  void NONE;
  return ctx;
}

/** ตรวจทั้งชีต → ปัญหาพร้อมคำสั่งแก้ (ops) */
export async function lintSheet(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, ctx0?: LintCtx, cap = 1500): Promise<LintOut> {
  const ctx = ctx0 ?? (await lintContext(sb, w, t));
  const res = lintTemplate(wb, t, b, ctx);
  const issues: LintIssueOut[] = res.issues.slice(0, cap).map((i) => ({ ...i, fixes: i.fixes?.map((f) => ({ label: f.label, ops: fixOps(wb, i.sheet ?? b.sheet, f) })).filter((f) => f.ops.length) }));
  return { fp: templateFingerprint(wb, t, b), sheet: b.sheet, issues, counts: res.counts, rows: res.rows, truncated: res.issues.length > cap };
}
