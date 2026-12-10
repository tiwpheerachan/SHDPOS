// =====================================================================
// พรีวิว "ปัจจุบัน vs หลังแก้" ของชีตแม่แบบ — รันตัวตรวจ/ตัวคิดของระบบจริงแบบจำลอง (ไม่เขียนอะไรลงระบบ)
//   ราคา   : ตาราง = priceTemplateGrid (ตัวเดียวกับปุ่มนำไปใช้) → parsePriceRows (ตัวเดียวกับหน้านำเข้าราคา)
//            ปัจจุบัน = pos_effective_prices จริง (สาขา/เวลาเดียวกับกฎใหม่) · หลังแก้ = simulateEffective (สูตรเดียวกับ SQL) + กฎใหม่
//            เตือน: ต่ำกว่าทุน · เปลี่ยนแรง · พิมพ์ผิดหลัก · ช่วงเวลาทับ/กฎเดิมชนะ · สินค้าปิดขาย · ปัดเศษเปลี่ยนค่า · สาขานอกสิทธิ์ · ราคาตั้งล่วงหน้าทับ
//   ต้นทุน : matchCostRows (ตัวเดียวกับ /api/admin/costs preview) + กำไรขั้นต้นก่อน/หลัง (ราคาขายจริงจากตัวคิดกลาง)
//   นับสต๊อก: รอบนับต้นทาง (binding.src.run_id) — ผลนับในระบบ vs ในชีต (Blind ซ่อนตามกฎเดิม) + แผนบันทึก (/api/pos/count record) · มูลค่าผลต่างเฉพาะผู้มีสิทธิ์ต้นทุน
//   แคมเปญ : campaign_products ปัจจุบัน vs ชีต (เพิ่ม/แก้/เอาออก) + campaignReferences (ตัวตรวจเดียวกับตอนบันทึกแคมเปญ) + แผนบันทึก (/api/admin/campaigns)
//   สินค้า : ราคา/แบรนด์/หมวด/SN/เปิดขาย ปัจจุบัน vs ชีต + ความพร้อมเปิดขาย (กติกาเดียวกับ pos_review_product) + แผน (/api/admin/product-review/bulk)
//   แผนนำไปใช้ (plan) ใช้ใน lib/server/sheet-apply เท่านั้น — ไม่ส่งออกหน้าเว็บ
//   ต้นทุน/กำไรส่งเฉพาะผู้มีสิทธิ์ report.cost (+ สิทธิ์รายแบรนด์ · ไม่ถูกซ่อนคอลัมน์ต้นทุน) — ทดสอบระดับฟังก์ชันใน scripts/test-sheet-template-preview.ts
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PermissionKey } from "@/lib/permissions";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
import { brandsFor, costAccess } from "@/lib/server/cost-access";
import { PosError } from "@/lib/server/pos-context";
import { effectivePrices } from "@/lib/server/effective-prices";
import { loadRunDetail, runBranch } from "@/lib/server/count-runs";
import { matchCostRows } from "@/lib/server/cost-match";
import { campaignReferences, type CampaignProduct } from "@/lib/catalog/campaign-products";
import { detectHeader, type BranchLite } from "@/lib/pricing/import-parse";
import { parsePriceRows, pctOff, type ImportProduct } from "@/lib/pricing/import-rows";
import { reviewImport, type ReviewRow } from "@/lib/pricing/review";
import { bkkEndExclusive, bkkStart, toBkkYmd, type PriceMode, type Rounding } from "@/lib/pricing/rules";
import { simulateEffective, ruleCovers, type SimRule, type SimSchedule } from "@/lib/pricing/effective-sim";
import { priceTemplateGrid } from "@/lib/sheets/template-grid";
import { addr, type Workbook } from "@/lib/sheets/model";
import { templateFingerprint, templateRecords, validateAgainstTemplate, type SheetTemplate, type T3, type TemplateBinding, type TplRecord } from "@/lib/sheets/templates";
import type { Who } from "@/lib/server/sheet-templates";

export type Lang = "th" | "en" | "zh";
export type PvFmt = "money" | "int" | "num" | "text" | "bool" | "pct";
export type PvCol = T3 & { key: string; fmt: PvFmt; cost?: boolean };
export type PvCell = { cur: unknown; next: unknown; changed?: boolean; pct?: number | null };
export type PvMsg = { level: "error" | "warn" | "info"; code: string; text: string };
export type PvRow = { r: number | null; cell: string | null; sku: string; name: string | null; product_id: string | null; status: "ok" | "warn" | "error" | "skip" | "remove"; msgs: PvMsg[]; cells: Record<string, PvCell> };
export type PvFinding = { id: string; severity: "high" | "medium" | "info"; title: string; detail: string; skus: string[] };
export type PvExpect = { product_id: string; sku: string; list?: number; eff?: number; cost?: number; at?: string; branch?: string;
  /** แม่แบบนำไปใช้ฝั่งเซิร์ฟเวอร์: ref = รอบนับ (session) / แคมเปญ · qty/sns/round = ผลนับที่คาด · vals = ค่าฟิลด์ที่คาด */
  ref?: string; qty?: number; sns?: string[]; round?: 1 | 2; vals?: Record<string, unknown> };
/** แผนนำไปใช้ (สร้างตอนพรีวิว · ใช้เฉพาะฝั่งเซิร์ฟเวอร์ — /api/admin/sheets/preview ตัดออกก่อนส่งหน้าเว็บ) */
export type CountPlanLine = { product_id: string; sku: string; qty?: number; sns?: string[] };
export type CampaignPlanItem = { product_id: string; sku: string; role: "eligible" | "gift"; gift_qty: number; gift_group: string | null; gift_priority: number };
export type ProductPlanItem = { product_id: string; sku: string; price?: number; brand_id?: string | null; category_id?: string | null; track_serial?: boolean; activate?: true; deactivate?: true };
export type ApplyPlan =
  | { kind: "stock_count"; session_id: string; run_id: string; branch_id: string; round: 1 | 2; lines: CountPlanLine[] }
  | { kind: "campaign_sku"; campaign_id: string; version: number; eligible: CampaignPlanItem[]; gifts: CampaignPlanItem[]; removed: number }
  | { kind: "product_bulk"; items: ProductPlanItem[] }
  | import("./transfer-request-sheet").TransferPlan;
/** ตัวเลือก/เงื่อนไขตอนนำไปใช้ (ส่งให้หน้าเว็บ): ส่งตรวจรอบนับ · ยืนยันการเอาออก · ต้องมีเหตุผล · เหตุที่นำไปใช้ไม่ได้ */
export type ApplyOpts = { submit?: { available: boolean; blockers: string[] }; confirm_remove?: number; needs_reason?: boolean; blockers?: string[] };
export type Preview = {
  template: string; fp: string; sheet_version: number; generated_at: string; lang: Lang;
  columns: PvCol[]; rows: PvRow[]; findings: PvFinding[]; notes: string[];
  stats: { rows: number; changed: number; ok: number; warn: number; error: number; skip: number; remove: number };
  blocking: number; can_cost: boolean; applyable: boolean; review_only: boolean; context?: Record<string, unknown>; expect?: PvExpect[];
  /** ปัญหา/คำผิดจากการตรวจด้วยกฎ (lib/sheets/template-lint) — แนบโดย /api/admin/sheets/preview */
  lint?: import("./sheet-lint").LintOut;
  plan?: ApplyPlan; apply_opts?: ApplyOpts;
};

const NONE = "00000000-0000-0000-0000-000000000000";
const L3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const pick = (lang: Lang) => (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
const has = (w: Who) => (k: string) => hasPerm(w.email, w.authz, k as PermissionKey);
const r2 = (n: number) => Math.round(n * 100) / 100;
const pctCh = (a: number | null | undefined, b: number | null | undefined) => (a != null && b != null && Number(a) !== 0 ? Math.round(((Number(b) - Number(a)) / Number(a)) * 1000) / 10 : null);
/** สัดส่วน ×10 / ÷10 (พิมพ์ศูนย์เกิน/ขาด) — เช่น 1990 ↔ 19900 */
const typoRatio = (a: number, b: number) => { if (!(a > 0 && b > 0)) return false; const q = b / a; return (q >= 7 && q <= 13) || (q >= 70 && q <= 130) || (q <= 1 / 7 && q >= 1 / 13) || (q <= 1 / 70 && q >= 1 / 130); };
const margin = (price: number | null | undefined, cost: number | null | undefined) => { if (price == null || cost == null || !(Number(price) > 0) || !(Number(cost) > 0)) return null; const net = Number(price) / 1.07; return Math.round(((net - Number(cost)) / net) * 1000) / 10; };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any, cap = 200_000): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < cap; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}
// brandsFor / costAccess ย้ายไปตัวกลาง lib/server/cost-access (ใช้ร่วมกับ /api/admin/pricing) — คง export เดิมไว้
export { brandsFor, costAccess } from "@/lib/server/cost-access";
const inBrands = (brands: string[] | null, b: string | null) => brands === null || (!!b && brands.includes(b));

type Prod = { id: string; sku: string; name_th: string; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; kind?: string | null; vat_rate?: number | null; track_serial?: boolean | null; unit_condition?: string | null };
async function productsIn(sb: SupabaseClient, brands: string[] | null, cols = "id,sku,name_th,brand_id,category_id,price,cost,is_active"): Promise<Prod[]> {
  if (brands !== null && !brands.length) return [];
  return pageAll<Prod>((f, t) => { let q = sb.from("products").select(cols).order("sku").order("id").range(f, t); if (brands !== null) q = q.in("brand_id", brands); return q; });
}
function finish(pv: Omit<Preview, "stats" | "blocking">, extraBlocking = 0): Preview {
  const st = { rows: pv.rows.length, changed: 0, ok: 0, warn: 0, error: 0, skip: 0, remove: 0 };
  for (const r of pv.rows) { st[r.status]++; if (r.status !== "skip" && r.status !== "error" && r.status !== "remove" && Object.values(r.cells).some((c) => c.changed)) st.changed++; if (r.status === "remove") st.changed++; }
  const blocking = st.error + extraBlocking;
  return { ...pv, stats: st, blocking, applyable: pv.applyable && blocking === 0 && st.changed > 0 };
}
/** ข้อผิดจากการตรวจตามแม่แบบ (ชนิดข้อมูล/ช่องบังคับ/กฎแถว) → ข้อความรายแถว */
function templateIssues(wb: Workbook, t: SheetTemplate, b: TemplateBinding, L: ReturnType<typeof pick>) {
  const v = validateAgainstTemplate(wb, t, b, { maxIssues: 5000 });
  const byRow = new Map<number, PvMsg[]>();
  for (const i of v.issues) { if (i.row < 0) continue; const a = byRow.get(i.row) ?? []; a.push({ level: i.level, code: `tpl:${i.code}`, text: `${i.cell}: ${L(i.msg.th, i.msg.en, i.msg.zh)}` }); byRow.set(i.row, a); }
  const structural = v.issues.filter((i) => i.code === "header" || i.code === "sheet_missing" || i.code === "too_many_rows");
  return { byRow, structureOk: v.structureOk, structural, errors: v.issues.filter((i) => i.level === "error").length };
}
const statusOf = (msgs: PvMsg[], base: PvRow["status"] = "ok"): PvRow["status"] => (msgs.some((m) => m.level === "error") ? "error" : base === "skip" ? "skip" : msgs.some((m) => m.level === "warn") ? "warn" : base);

// ═════════════════════ ราคา ═════════════════════
/** ใช้ในสคริปต์ทดสอบเท่านั้น (API ไม่ส่งค่านี้): แทนข้อมูลสินค้า/กฎในหน่วยความจำ แล้วคิด "ปัจจุบัน" ด้วยตัวจำลองแทน RPC */
export type PreviewOpts = { products?: (list: Prod[]) => Prod[]; rules?: SimRule[]; schedules?: SimSchedule[]; offline?: boolean };
export async function previewPrice(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number, opts: PreviewOpts = {}): Promise<Preview> {
  const L = pick(lang), can = has(w);
  if (!can("product.view")) throw new PosError("ไม่มีสิทธิ์ดูสินค้า (product.view)", 403);
  const perms = { list: can("price.list"), period: can("price.period") };
  const now = new Date().toISOString(), today = toBkkYmd(now);
  const [y, m] = today.split("-").map(Number);
  const defaults = { from: today, to: `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}` };
  const [brands, cost, vb] = await Promise.all([brandsFor(w, "sales.view"), costAccess(w), visibleBranchIds(w.authz)]);
  const recs = templateRecords(wb, t, b);
  const tpl = templateIssues(wb, t, b, L);
  const { grid } = priceTemplateGrid(t, recs);
  const hdr = detectHeader(grid);
  const [prods0, allBr] = await Promise.all([productsIn(sb, brands), sb.from("branches").select("id,code,name,name_th,is_active").order("code")]);
  const prods = opts.products ? opts.products(prods0) : prods0;
  const branches: BranchLite[] = ((allBr.data ?? []) as (BranchLite & { is_active: boolean })[]).filter((x) => x.is_active && (vb === null || vb.includes(x.id)));
  const outside = ((allBr.data ?? []) as BranchLite[]).filter((x) => !branches.some((y) => y.id === x.id));
  const parseProds: (ImportProduct & { kind?: string | null })[] = prods.map((p) => ({ ...p, price: Number(p.price), cost: cost.ok(p.brand_id) && p.cost != null ? Number(p.cost) : null, current_price: Number(p.price) }));
  const rows = hdr ? parsePriceRows({ grid, hdr, products: parseProds, branches, defaults, perms: { ...perms, cost: cost.any }, today, L }) : [];
  const byId = new Map(prods.map((p) => [p.id, p])), byIdAll = byId;
  const ids = [...new Set(rows.map((r) => r.product?.id).filter((x): x is string => !!x))];
  // กฎที่ยังไม่หมด + ราคาตั้งล่วงหน้า (ตัวคิดกลางใช้ทั้งสองอย่าง)
  const [rulesRaw, schedRaw] = await Promise.all([
    pageAll<SimRule>((f, to) => sb.from("pos_price_rules").select("id,name,price_type,scope,brand_id,category_id,product_ids,mode,value,rounding,branch_ids,starts_at,ends_at,status,created_at,days_of_week,time_from,time_to").eq("status", "active").gt("ends_at", now).order("id").range(f, to), 20_000),
    ids.length ? pageAll<SimSchedule>((f, to) => sb.from("price_list_schedules").select("product_id,price,effective_at,status").eq("status", "pending").order("effective_at").range(f, to), 20_000) : Promise.resolve([] as SimSchedule[]),
  ]);
  const rules = (opts.rules ?? rulesRaw).map((x) => ({ ...x, value: Number(x.value), product_ids: x.product_ids ?? [], branch_ids: x.branch_ids ?? [] }));
  const sched = (opts.schedules ?? schedRaw).filter((s) => ids.includes(s.product_id));
  // บริบทของแต่ละแถว: เวลา = max(ตอนนี้, วันเริ่มกฎใหม่) · สาขา = สาขาแรกของกฎ (ไม่ระบุ = ทุกสาขา) → ราคาปัจจุบันจากตัวคิดจริงที่บริบทเดียวกัน
  type Ctx = { at: string; branch: string };
  const ctxOf = new Map<number, Ctx>();
  const groups = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.product) continue;
    const startIso = r.rule ? bkkStart(r.rule.from) : now;
    const c: Ctx = { at: startIso > now ? startIso : now, branch: r.rule?.branch_ids[0] ?? NONE };
    ctxOf.set(r.line, c);
    const k = `${c.branch}|${c.at}`; groups.set(k, [...(groups.get(k) ?? []), r.product.id]);
  }
  const effCur = new Map<string, Awaited<ReturnType<typeof effectivePrices>>>();
  if (!opts.offline) await Promise.all([...groups].map(async ([k, list]) => { const [br, at] = k.split("|"); effCur.set(k, await effectivePrices(sb, br, [...new Set(list)], at)); }));
  const nowEff: Map<string, { price: number; rule_name: string | null }> = ids.length && !opts.offline ? await effectivePrices(sb, NONE, ids, now) : new Map(ids.map((id) => { const p = byIdAll.get(id)!; const x = simulateEffective({ ...p, price: Number(p.price) }, rules, sched, NONE, now); return [id, { price: x.price, rule_name: x.rule_name }]; }));
  const nameOfBranch = new Map((allBr.data ?? []).map((x) => [x.id as string, `${x.code}`]));
  const out: PvRow[] = [], expect: PvExpect[] = [];
  const rr: ReviewRow[] = [];
  let simMismatch = 0;
  const sheetRowOf = (line: number) => recs[line - 2]?.r ?? null; // grid แถว 1 = หัว → line 2 = recs[0]
  for (const r of rows) {
    const sr = sheetRowOf(r.line);
    const msgs: PvMsg[] = r.msgs.map((text, i) => ({ level: r.levels[i] ?? "info", code: "import", text }));
    // ตัวตรวจตามแม่แบบ: เฉพาะที่ตัวนำเข้าไม่ได้ตรวจซ้ำ (ชนิดข้อมูล/ซ้ำ/SKU ตัวนำเข้าตรวจเองแล้ว)
    for (const m2 of tpl.byRow.get(sr ?? -1) ?? []) if (!["tpl:type", "tpl:duplicate", "tpl:sku_unknown", "tpl:rule:special_dates"].includes(m2.code) && !msgs.some((x) => x.text === m2.text)) msgs.push(m2);
    const p = r.product ? byId.get(r.product.id) : undefined;
    if (!p) { out.push({ r: sr, cell: sr != null ? addr(sr, 0) : null, sku: r.sku, name: null, product_id: null, status: "error", msgs: [{ level: "error", code: "unknown_sku", text: msgs[0]?.text ?? L("ไม่พบ SKU", "SKU not found", "未找到 SKU") }, ...msgs.slice(1)], cells: {} }); continue; }
    // สาขาที่มีอยู่จริงแต่อยู่นอกสิทธิ์ → บอกชัด
    const brRaw = recs[r.line - 2]?.rec.branches;
    if (typeof brRaw === "string" && brRaw.trim()) {
      const bad = brRaw.split(/[,;/\n]+/).map((x) => x.trim()).filter((x) => x && outside.some((o) => o.code.toLowerCase() === x.toLowerCase()));
      if (bad.length) msgs.push({ level: "error", code: "branch_scope", text: L(`สาขา ${bad.join(", ")} อยู่นอกสาขาที่คุณดูแล — ตั้งราคาให้สาขานี้ไม่ได้`, `Branch ${bad.join(", ")} is outside your branches`, `门店 ${bad.join(", ")} 不在您的权限范围`) });
    }
    const c = ctxOf.get(r.line)!;
    const cur = effCur.get(`${c.branch}|${c.at}`)?.get(p.id);
    const list0 = Number(p.price), listN = r.newList ?? list0;
    const simCur = simulateEffective({ ...p, price: list0 }, rules, sched, c.branch, c.at);
    if (cur && Math.abs(simCur.price - cur.price) > 0.004) { simMismatch++; msgs.push({ level: "warn", code: "sim_mismatch", text: L(`ตัวจำลองได้ ${simCur.price} แต่ระบบคิด ${cur.price} — ตรวจกฎราคาที่หน้าตั้งราคา`, `Simulator ${simCur.price} vs system ${cur.price}`, `模拟 ${simCur.price} / 系统 ${cur.price}`) }); }
    let newRule: SimRule | null = null;
    if (r.rule) newRule = { id: "(new)", name: r.rule.name, price_type: r.rule.type, scope: "sku", brand_id: p.brand_id, category_id: null, product_ids: [p.id], mode: r.rule.mode as PriceMode, value: r.rule.value, rounding: r.rule.rounding as Rounding, branch_ids: r.rule.branch_ids, starts_at: bkkStart(r.rule.from), ends_at: bkkEndExclusive(r.rule.to), status: "active", created_at: new Date(Date.now() + 1000).toISOString() };
    const after = simulateEffective({ ...p, price: listN }, newRule ? [...rules, newRule] : rules, sched, c.branch, c.at);
    const curEff = cur?.price ?? simCur.price;
    // กฎเดิมที่ทับช่วงเวลา/สินค้าเดียวกัน + ใครชนะ
    if (newRule) {
      const ov = rules.filter((x) => x.status === "active" && ruleCovers(x, p) && Date.parse(x.starts_at) < Date.parse(newRule!.ends_at) && Date.parse(x.ends_at) > Date.parse(newRule!.starts_at) && (!x.branch_ids.length || !newRule!.branch_ids.length || x.branch_ids.some((bb) => newRule!.branch_ids.includes(bb))));
      if (after.rule_id && after.rule_id !== "(new)") msgs.push({ level: "warn", code: "overlap_lost", text: L(`ราคาพิเศษใหม่จะไม่มีผล ณ ${toBkkYmd(c.at)} — กฎเดิม “${after.rule_name}” มีลำดับเหนือกว่า (ระดับ SKU/เริ่มทีหลัง)`, `New special price won't apply on ${toBkkYmd(c.at)} — existing rule “${after.rule_name}” wins`, `新特价不会生效 — 原规则“${after.rule_name}”优先`) });
      else if (ov.length) msgs.push({ level: "info", code: "overlap", text: L(`ทับช่วงเวลากับกฎเดิม ${ov.length} ข้อ (${ov.slice(0, 2).map((x) => x.name).join(", ")}) — กฎใหม่มีผลแทนในช่วงที่ทับ`, `Overlaps ${ov.length} existing rule(s) — the new rule takes over`, `与 ${ov.length} 条原规则时段重叠`) });
      if (newRule.mode !== "price" && newRule.rounding !== "none") {
        const raw = newRule.mode === "amount" ? listN - newRule.value : listN * (1 - newRule.value / 100);
        if (after.rule_id === "(new)" && Math.abs(r2(raw) - after.price) >= 0.005) msgs.push({ level: "info", code: "rounding", text: L(`ปัดเศษ ${r2(raw).toLocaleString()} → ${after.price.toLocaleString()}`, `Rounded ${r2(raw)} → ${after.price}`, `取整 ${r2(raw)} → ${after.price}`) });
      }
      if (newRule.mode === "price" && listN > 0 && typoRatio(listN, newRule.value)) msgs.push({ level: "warn", code: "typo_digits", text: L(`ราคาพิเศษ ${newRule.value.toLocaleString()} ต่างจากราคาหลัก ${listN.toLocaleString()} ราว 10 เท่า — พิมพ์ศูนย์เกิน/ขาดหรือไม่?`, `Special ${newRule.value} is ~10× off list ${listN} — typo?`, `特价与标价相差约10倍 — 是否输错？`) });
    }
    if (r.newList != null && list0 > 0 && typoRatio(list0, r.newList)) msgs.push({ level: "warn", code: "typo_digits", text: L(`ราคาหลักใหม่ ${r.newList.toLocaleString()} ต่างจากเดิม ${list0.toLocaleString()} ราว 10 เท่า — พิมพ์ศูนย์เกิน/ขาดหรือไม่?`, `New list ${r.newList} is ~10× the old ${list0} — typo?`, `新标价与原价相差约10倍 — 是否输错？`) });
    else if (r.newList != null && list0 > 0 && Math.abs(r.newList - list0) / list0 >= 0.3) msgs.push({ level: "warn", code: "big_change", text: L(`ราคาหลักเปลี่ยน ${pctCh(list0, r.newList)}%`, `List price changes ${pctCh(list0, r.newList)}%`, `标价变动 ${pctCh(list0, r.newList)}%`) });
    if (curEff > 0 && after.price < curEff * 0.7 && !msgs.some((x) => x.code === "typo_digits")) msgs.push({ level: "warn", code: "big_drop", text: L(`ราคาขายลดลง ${Math.abs(pctCh(curEff, after.price) ?? 0)}% จากที่ขายอยู่`, `Selling price drops ${Math.abs(pctCh(curEff, after.price) ?? 0)}%`, `售价下降 ${Math.abs(pctCh(curEff, after.price) ?? 0)}%`) });
    if (!p.is_active && (r.newList != null || r.rule)) msgs.push({ level: "warn", code: "inactive", text: L("สินค้ายังปิดขาย — ราคามีผลเมื่อเปิดขาย (ตรวจและเปิดขายที่หน้าสินค้า)", "Product is not on sale yet — price applies once activated", "商品未上架 — 上架后生效") });
    // ราคาหลักตั้งล่วงหน้า (price_list_schedules) ทับราคาหลักใหม่ — ถึงเวลาแล้ว (ตัวคิดใช้ทันที) หรือจะถึงภายหลัง
    const masking = sched.filter((s) => s.product_id === p.id).sort((a, z) => Date.parse(a.effective_at) - Date.parse(z.effective_at));
    if (masking.length && r.newList != null && (after.list_price !== r.newList || masking.some((s) => Date.parse(s.effective_at) > Date.parse(c.at)))) { const s0 = masking.find((s) => Date.parse(s.effective_at) > Date.parse(c.at)) ?? masking[masking.length - 1]; msgs.push({ level: "warn", code: "schedule_masks", text: L(`มีราคาหลักตั้งล่วงหน้า ${s0.price} (${toBkkYmd(s0.effective_at)}) ที่ทับราคาหลักใหม่`, `A scheduled list price ${s0.price} (${toBkkYmd(s0.effective_at)}) overrides the new list price`, `已有预定标价 ${s0.price} 将覆盖新标价`) }); }
    const cv = cost.ok(p.brand_id) && p.cost != null && Number(p.cost) > 0 ? Number(p.cost) : null;
    if (cv != null && after.price > 0 && after.price / 1.07 < cv && !msgs.some((x) => /ต่ำกว่าต้นทุน|Below cost/.test(x.text))) msgs.push({ level: "warn", code: "below_cost", text: L("ราคาขายหลังแก้ต่ำกว่าต้นทุน", "Selling price after change is below cost", "修改后售价低于成本") });
    for (const x of msgs) if (/ต่ำกว่าต้นทุน|Below cost|低于成本/.test(x.text)) x.code = "below_cost";
    const changedList = r.newList != null, changedEff = Math.abs(after.price - curEff) >= 0.005;
    const cells: Record<string, PvCell> = {
      // ราคาหลักที่ตัวคิดใช้จริง (รวมราคาตั้งล่วงหน้าที่ถึงเวลา) — ปกติ = products.price
      list: { cur: cur?.list_price ?? simCur.list_price, next: after.list_price, changed: changedList, pct: changedList ? pctCh(cur?.list_price ?? simCur.list_price, after.list_price) : null },
      eff: { cur: curEff, next: after.price, changed: changedEff, pct: changedEff ? pctCh(curEff, after.price) : null },
      rule: { cur: cur?.rule_name ?? simCur.rule_name ?? null, next: after.rule_id === "(new)" ? (newRule?.name || L("(ชื่อชุดนำเข้า)", "(batch title)", "（批次名）")) : after.rule_name, changed: (after.rule_id ?? null) !== (cur?.rule_id ?? simCur.rule_id ?? null) },
      period: { cur: cur?.ends_at ? `→ ${toBkkYmd(cur.ends_at, true)}` : null, next: r.rule ? `${r.rule.from} → ${r.rule.to}${r.rule.branch_ids.length ? ` · ${r.rule.branch_ids.map((x) => nameOfBranch.get(x) ?? "?").join(", ")}` : ""}` : null, changed: !!r.rule },
      when: { cur: c.at === now ? L("ตอนนี้", "now", "现在") : toBkkYmd(c.at), next: c.at === now ? L("ตอนนี้", "now", "现在") : toBkkYmd(c.at) },
    };
    const nowE = nowEff.get(p.id);
    if (c.at !== now || c.branch !== NONE) cells.now = { cur: nowE?.price ?? list0, next: c.at === now && c.branch === NONE ? after.price : simulateEffective({ ...p, price: listN }, newRule ? [...rules, newRule] : rules, sched, NONE, now).price };
    if (cost.any) { const mc = margin(curEff, cv), mn = margin(after.price, cv); cells.margin = { cur: mc, next: mn, changed: mc !== mn && (changedEff || changedList) }; cells.cost = { cur: cv, next: cv }; }
    const st = statusOf(msgs, r.status === "skip" ? "skip" : "ok");
    out.push({ r: sr, cell: sr != null ? addr(sr, 0) : null, sku: p.sku, name: p.name_th, product_id: p.id, status: st, msgs, cells });
    if (st !== "error" && st !== "skip") {
      expect.push({ product_id: p.id, sku: p.sku, list: after.list_price, eff: after.price, at: c.at, branch: c.branch });
      rr.push({ sku: p.sku, product_id: p.id, brand_id: p.brand_id, category_id: p.category_id, list: list0, newList: r.newList, mode: r.rule?.mode ?? null, value: r.rule?.value ?? null, final: r.rule ? r.finalPrice : null, from: r.rule?.from ?? null, to: r.rule?.to ?? null, branchCount: r.rule?.branch_ids.length ?? 0, cost: cv, currentRule: nowE?.rule_name ?? null, changed: true });
    }
  }
  const findings = rr.length ? reviewImport(rr, prods.map((p) => ({ id: p.id, sku: p.sku, brand_id: p.brand_id, category_id: p.category_id, is_active: p.is_active })), today).findings : [];
  const notes: string[] = [];
  if (!hdr) notes.push(L("ชีตไม่มีคอลัมน์ SKU + ราคา — ตรวจหัวตาราง", "Sheet lacks SKU + price columns", "缺少 SKU 和价格列"));
  if (simMismatch) notes.push(L(`ตัวจำลองไม่ตรงกับระบบ ${simMismatch} แถว — แจ้งผู้ดูแลระบบ`, `Simulator mismatch on ${simMismatch} rows`, `模拟与系统不一致 ${simMismatch} 行`));
  if (!perms.list || !perms.period) notes.push(L(`สิทธิ์ของคุณ: ราคาหลัก ${perms.list ? "✓" : "✗"} · ราคาช่วงเวลา ${perms.period ? "✓" : "✗"}`, `Your rights: list ${perms.list ? "✓" : "✗"} · period ${perms.period ? "✓" : "✗"}`, `权限：标价 ${perms.list ? "✓" : "✗"} · 时段价 ${perms.period ? "✓" : "✗"}`));
  if ((t.legacy && !b.v) || (b.v ?? 1) < t.version) notes.push(L("ไฟล์นี้ใช้แม่แบบรุ่นเก่า (ไม่มีคอลัมน์ราคาปัจจุบัน) — สร้างใหม่จากแม่แบบเพื่อได้คอลัมน์ครบ", "This file uses an older template version — recreate it for the full column set", "此文件使用旧版模板"));
  const columns: PvCol[] = [
    { key: "list", fmt: "money", ...L3("ราคาหลัก", "List price", "标价") },
    { key: "eff", fmt: "money", ...L3("ราคาขายจริง (ตัวคิดกลาง)", "Effective price", "实际售价") },
    { key: "now", fmt: "money", ...L3("ราคาขายตอนนี้ (ทุกสาขา)", "Selling now (all branches)", "当前售价（全部门店）") },
    { key: "rule", fmt: "text", ...L3("ราคาช่วงเวลาที่ใช้", "Active period price", "生效时段价") },
    { key: "period", fmt: "text", ...L3("ช่วงเวลา / สาขา", "Period / branches", "时段 / 门店") },
    { key: "when", fmt: "text", ...L3("ณ วันที่", "As of", "日期") },
    ...(cost.any ? [{ key: "cost", fmt: "money" as const, cost: true, ...L3("ต้นทุน", "Cost", "成本") }, { key: "margin", fmt: "pct" as const, cost: true, ...L3("กำไรขั้นต้น %", "Gross margin %", "毛利率 %") }] : []),
  ];
  return finish({ template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, columns, rows: out, findings: findings.map((f) => ({ ...f })), notes, can_cost: cost.any,
    applyable: !!t.apply && (perms.list || perms.period) && tpl.structureOk, review_only: false, expect, context: { today, defaults, branches_visible: vb === null ? "all" : branches.length } }, tpl.structureOk ? 0 : tpl.structural.length);
}

// ═════════════════════ ต้นทุน ═════════════════════
export async function previewCost(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number, opts: PreviewOpts = {}): Promise<Preview> {
  const L = pick(lang), can = has(w);
  if (!can("report.cost") || !can("product.cost_manage")) throw new PosError("ต้องมีสิทธิ์ดูต้นทุนและนำเข้าต้นทุน", 403);
  const cost = await costAccess(w);
  if (!cost.any) throw new PosError("คุณถูกซ่อนคอลัมน์ต้นทุน หรือไม่มีแบรนด์ที่ดูต้นทุนได้", 403);
  const now = new Date().toISOString();
  const recs = templateRecords(wb, t, b), tpl = templateIssues(wb, t, b, L);
  const prods0 = await productsIn(sb, null);
  const prods = opts.products ? opts.products(prods0) : prods0;
  const res = matchCostRows(prods, cost.ok, recs.map((x) => ({ sku: x.raw.sku?.v ?? "", cost: x.raw.cost?.v ?? "" })));
  const ids = [...new Set(res.results.map((x) => x.product?.id).filter((x): x is string => !!x))];
  const eff: Map<string, { price: number }> = ids.length && !opts.offline ? await effectivePrices(sb, NONE, ids, now) : new Map();
  const out: PvRow[] = [], expect: PvExpect[] = [];
  res.results.forEach((x, i) => {
    const rec = recs[i]; const sr = rec?.r ?? null;
    const msgs: PvMsg[] = [...(tpl.byRow.get(sr ?? -1) ?? [])];
    if (x.status === "unknown") { out.push({ r: sr, cell: sr != null ? addr(sr, 0) : null, sku: x.sku, name: null, product_id: null, status: "error", msgs: [{ level: "error", code: "unknown_sku", text: L("ไม่พบ SKU (หรืออยู่นอกแบรนด์ที่คุณดูต้นทุนได้)", "SKU not found (or outside your cost brands)", "未找到 SKU（或不在您的成本品牌内）") }], cells: {} }); return; }
    if (x.status === "invalid") msgs.push({ level: "error", code: "invalid", text: L(`ต้นทุน “${x.raw}” ไม่ถูกต้อง (0 – 100,000,000)`, `Invalid cost “${x.raw}”`, `成本“${x.raw}”无效`) });
    if (x.status === "dup") msgs.push({ level: "error", code: "duplicate", text: L("SKU ซ้ำ — ระบบใช้แถวแรก ลบแถวนี้", "Duplicate SKU — first row is used", "SKU 重复") });
    const p = x.product!;
    const old = Number(p.cost ?? 0), nv = x.cost ?? old;
    const price = eff.get(p.id)?.price ?? Number(p.price);
    if (x.status === "changed") {
      if (old > 0 && typoRatio(old, nv)) msgs.push({ level: "warn", code: "typo_digits", text: L(`ต้นทุนใหม่ ${nv.toLocaleString()} ต่างจากเดิม ${old.toLocaleString()} ราว 10 เท่า — พิมพ์ผิดหรือไม่?`, `New cost ~10× the old — typo?`, `新成本与原成本相差约10倍`) });
      else if (old > 0 && Math.abs(nv - old) / old >= 0.3) msgs.push({ level: "warn", code: "big_change", text: L(`ต้นทุนเปลี่ยน ${pctCh(old, nv)}%`, `Cost changes ${pctCh(old, nv)}%`, `成本变动 ${pctCh(old, nv)}%`) });
      if (price > 0 && nv > 0 && price / 1.07 < nv) msgs.push({ level: "warn", code: "below_cost", text: L("ต้นทุนใหม่สูงกว่าราคาขาย (ก่อน VAT) — ขายขาดทุน", "New cost exceeds the selling price (ex VAT)", "新成本高于售价") });
      if (nv === 0) msgs.push({ level: "warn", code: "zero_cost", text: L("ต้นทุน 0 — รายงานกำไรจะผิด", "Zero cost — margin reports will be wrong", "成本为 0") });
      if (!p.is_active) msgs.push({ level: "info", code: "inactive", text: L("สินค้ายังปิดขาย", "Product not on sale", "商品未上架") });
    }
    const st = statusOf(msgs, x.status === "unchanged" ? "skip" : "ok");
    out.push({ r: sr, cell: sr != null ? addr(sr, 0) : null, sku: p.sku, name: p.name_th, product_id: p.id, status: st, msgs,
      cells: { cost: { cur: old, next: nv, changed: x.status === "changed", pct: x.status === "changed" ? pctCh(old, nv) : null }, price: { cur: price, next: price }, margin: { cur: margin(price, old), next: margin(price, nv), changed: x.status === "changed" } } });
    if (x.status === "changed" && st !== "error") expect.push({ product_id: p.id, sku: p.sku, cost: Math.round(nv * 10000) / 10000 });
  });
  return finish({ template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang,
    columns: [{ key: "cost", fmt: "money", cost: true, ...L3("ต้นทุน", "Cost", "成本") }, { key: "price", fmt: "money", ...L3("ราคาขายจริง", "Effective price", "实际售价") }, { key: "margin", fmt: "pct", cost: true, ...L3("กำไรขั้นต้น %", "Gross margin %", "毛利率 %") }],
    rows: out, findings: [], notes: [], can_cost: true, applyable: !!t.apply && tpl.structureOk, review_only: false, expect }, tpl.structureOk ? 0 : tpl.structural.length);
}

// ═════════════════════ ผลนับสต๊อก ═════════════════════
//   แถวชีต → บรรทัดรอบนับ (ตาม SKU · สินค้ามี SN → รายการ SN) · ว่าง = ไม่เปลี่ยน · SKU นอกรอบ = ผิด
//   นำไปใช้ = POST /api/pos/count record (ผู้นับ = ผู้ใช้ชีต) [+ submit ถ้าเลือก] — ไม่อนุมัติให้เด็ดขาด (inventory.count_approve ที่หน้านับ)
//   Blind: ไม่ส่งยอดระบบ/ผลนับของคนอื่นที่ถูกซ่อนออกไป (กติกาเดียวกับ loadRunDetail / GET /api/pos/count)
type CountSess = { id: string; status: string; blind: boolean; mode: string; assignees: string[] | null; created_by: string | null; recount_other: boolean | null; branch_id: string; ow_linked: boolean | null };
type CountLineRaw = { product_id: string; sku: string | null; track_serial: boolean; needs_recount: boolean; skipped: boolean; count1: number | null; count2: number | null; count1_sns: string[] | null; count2_sns: string[] | null; count1_by: string | null; count2_by: string | null };
const snNorm = (a: string[] | null | undefined) => [...new Set((a ?? []).map((x) => String(x).trim().toUpperCase()).filter(Boolean))].sort();
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export async function previewCount(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number): Promise<Preview> {
  const L = pick(lang), can = has(w);
  const now = new Date().toISOString();
  const recs = templateRecords(wb, t, b), tpl = templateIssues(wb, t, b, L);
  const cost = await costAccess(w);
  const base = { template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, findings: [] as PvFinding[], can_cost: cost.any, applyable: false, review_only: false };
  const cols: PvCol[] = [{ key: "sys", fmt: "num", ...L3("ยอดในระบบ", "System qty", "系统数量") }, { key: "counted", fmt: "num", ...L3("นับได้", "Counted", "实盘") }, { key: "diff", fmt: "num", ...L3("ผลต่าง", "Variance", "差异") },
    ...(cost.any ? [{ key: "value", fmt: "money" as const, cost: true, ...L3("มูลค่าผลต่าง", "Variance value", "差异金额") }] : []), { key: "sn", fmt: "text", ...L3("SN", "SN", "序列号") }];
  const runId = b.src?.run_id;
  if (!runId) return finish({ ...base, columns: cols, rows: [], notes: [L("ไฟล์นี้ไม่ได้สร้างจากรอบนับ — สร้างจากแม่แบบโดยเลือก “จากรอบนับสต๊อก” เพื่อบันทึกเข้ารอบนับ", "Not created from a count run — create it “From a stock count run” to save into a count", "非盘点轮次创建 — 无法写入盘点")] }, 1);
  const br = await runBranch(sb, runId);
  const vb = await visibleBranchIds(w.authz);
  if (!br || (vb !== null && !vb.includes(br))) throw new PosError("รอบนี้อยู่นอกสาขาที่คุณดูแล", 403);
  const actor = w.authz.employee_id ?? null;
  const d = await loadRunDetail(sb, runId, { actorId: actor, canApprove: hasPerm(w.email, w.authz, "inventory.count_approve") });
  if (!d) throw new PosError("ไม่พบรอบนับ", 404);
  const notes = [L(`รอบนับ ${d.run.run_date} · ${d.run.branch_name}${d.session ? ` · ${d.session.count_no} (${d.session.status})` : ""}`, `Count run ${d.run.run_date} · ${d.run.branch_name}${d.session ? ` · ${d.session.count_no} (${d.session.status})` : ""}`, `盘点 ${d.run.run_date} · ${d.run.branch_name}`)];
  if (!d.session) return finish({ ...base, columns: cols, rows: [], notes: [...notes, L("รอบนี้ยังไม่เริ่มนับ — สร้างชีตใหม่โดยเลือกรอบนี้แล้วกด “เริ่มรอบนับ” หรือเริ่มที่หน้านับ", "This run hasn't started — create the sheet with “Start count” or start it in the count screen", "该轮次尚未开始")] }, 1);
  const [sR, lR, phR] = await Promise.all([
    sb.from("pos_count_sessions").select("id,status,blind,mode,assignees,created_by,recount_other,branch_id,ow_linked").eq("id", d.session.id).single(),
    sb.from("pos_count_lines").select("product_id,sku,track_serial,needs_recount,skipped,count1,count2,count1_sns,count2_sns,count1_by,count2_by").eq("session_id", d.session.id).limit(6000),
    sb.from("pos_count_photos").select("id", { count: "exact", head: true }).eq("session_id", d.session.id).is("deleted_at", null),
  ]);
  if (sR.error || lR.error) throw Error((sR.error ?? lR.error)!.message);
  const s = sR.data as CountSess, raw = (lR.data ?? []) as CountLineRaw[];
  const rawBy = new Map(raw.map((l) => [l.product_id, l]));
  const round2 = s.status === "recount";
  // ใครบันทึกได้ (ตรงกับ /api/pos/count record: posContext inventory.count + สาขา + pos_count_record: ผู้รับผิดชอบ)
  const blockers: string[] = [];
  if (!["counting", "recount"].includes(s.status)) blockers.push(L(`รอบนับอยู่สถานะ “${s.status}” — แก้ผลนับไม่ได้แล้ว (ส่งตรวจ/อนุมัติ/ยกเลิกแล้ว)`, `The count is “${s.status}” — counts can no longer be changed`, `盘点状态为“${s.status}” — 不能再修改`));
  if (!actor) blockers.push(L("บัญชีนี้ไม่ได้ผูกพนักงาน — บันทึกผลนับไม่ได้ (ต้องรู้ว่าใครนับ)", "This account isn't linked to an employee — can't record counts", "账号未关联员工 — 无法记录"));
  if (!can("inventory.count")) blockers.push(L("ไม่มีสิทธิ์นับสต๊อก (inventory.count)", "No stock count permission (inventory.count)", "无盘点权限"));
  if (actor && (s.assignees ?? []).length && !(s.assignees ?? []).includes(actor) && s.created_by !== actor) blockers.push(L("คุณไม่ได้อยู่ในรายชื่อผู้รับผิดชอบรอบนับนี้", "You are not an assignee of this count", "您不是该盘点的负责人"));
  const lines = new Map(d.lines.map((l) => [String(l.sku ?? "").toUpperCase(), l]));
  const brandOf = new Map<string, string | null>();
  if (cost.any) { const pids = d.lines.map((l) => l.product_id); for (let i = 0; i < pids.length; i += 300) { const r = await sb.from("products").select("id,brand_id").in("id", pids.slice(i, i + 300)); for (const p of r.data ?? []) brandOf.set(p.id as string, (p.brand_id as string | null) ?? null); } }
  // แถวซ้ำ SKU (เช่น แยกแถวตาม SN) → รวมจำนวน
  const agg = new Map<string, { rows: TplRecord[]; counted: number | null; sns: string[] }>();
  for (const x of recs) { const k = String(x.rec.sku ?? "").trim().toUpperCase(); if (!k) continue; const a = agg.get(k) ?? { rows: [], counted: null, sns: [] }; a.rows.push(x); if (typeof x.rec.counted === "number") a.counted = (a.counted ?? 0) + x.rec.counted; if (typeof x.rec.serial === "string") a.sns.push(...x.rec.serial.split(/[,\s;]+/).map((z) => z.trim().toUpperCase()).filter(Boolean)); agg.set(k, a); }
  const snOwner = new Map<string, string>();
  const out: PvRow[] = [], expect: PvExpect[] = [], plan: CountPlanLine[] = [];
  for (const [k, a] of agg) {
    const l = lines.get(k), x0 = a.rows[0], msgs: PvMsg[] = a.rows.flatMap((x) => tpl.byRow.get(x.r) ?? []);
    if (!l) { out.push({ r: x0.r, cell: addr(x0.r, 0), sku: String(x0.rec.sku), name: null, product_id: null, status: "error", msgs: [...msgs, { level: "error", code: "not_in_run", text: L("SKU นี้ไม่อยู่ในรอบนับ — ลบแถวหรือแก้ SKU", "SKU is not in this count — remove the row or fix the SKU", "SKU 不在本次盘点中") }], cells: {} }); continue; }
    const rl = rawBy.get(l.product_id)!;
    const sns = snNorm(a.sns);
    if (sns.length !== a.sns.length) msgs.push({ level: "error", code: "sn_dup", text: L("SN ซ้ำในรายการเดียวกัน", "Duplicate SN in this item", "同一商品序列号重复") });
    for (const sn of sns) { const o = snOwner.get(sn); if (o && o !== k) msgs.push({ level: "error", code: "sn_twice", text: L(`SN ${sn} อยู่ในสินค้า ${o} ด้วย`, `SN ${sn} is also under ${o}`, `序列号 ${sn} 也在 ${o}`) }); else snOwner.set(sn, k); }
    // ค่าที่ชีตจะบันทึก (null = ไม่เปลี่ยน)
    let nextQty: number | null = null, nextSns: string[] | null = null;
    if (l.track_serial) {
      if (sns.length) { nextSns = sns; nextQty = sns.length; if (a.counted != null && a.counted !== sns.length) msgs.push({ level: "error", code: "sn_count", text: L(`SN ${sns.length} ตัว ไม่เท่ากับจำนวนนับ ${a.counted} — ระบบนับจากจำนวน SN`, `${sns.length} SNs vs counted ${a.counted} — the system counts SNs`, `序列号 ${sns.length} ≠ 数量 ${a.counted}`) }); }
      else if (a.counted != null && a.counted > 0) msgs.push({ level: "error", code: "serial_scan_required", text: L("สินค้ามี SN — ต้องใส่ SN ทุกตัวในคอลัมน์ SN (กรอกจำนวนอย่างเดียวไม่ได้)", "SN item — list every SN in the SN column (qty alone isn't accepted)", "序列号商品 — 需填写全部序列号") });
      else if (a.counted === 0) { nextSns = []; nextQty = 0; }
    } else {
      nextQty = a.counted;
      if (sns.length) msgs.push({ level: "warn", code: "sn_ignored", text: L("สินค้านี้ไม่ติดตาม SN — ระบบใช้จำนวนนับ ไม่เก็บ SN", "Not an SN item — the count is used, SNs are ignored", "非序列号商品 — 忽略序列号") });
    }
    const curQ = round2 ? rl.count2 : rl.count1, curS = snNorm(round2 ? rl.count2_sns : rl.count1_sns);
    const curBy = round2 ? rl.count2_by : rl.count1_by;
    const hideMine = d.hidden && round2 && rl.needs_recount && rl.count1_by !== actor; // ผลรอบแรกของคนอื่น (Blind นับซ้ำ) ห้ามส่งออก
    const curShow = hideMine ? null : curQ == null ? null : Number(curQ);
    const willChange = nextQty != null && (curQ == null || Number(curQ) !== nextQty || (l.track_serial && nextSns != null && !sameSet(nextSns, curS)) || rl.skipped);
    if (willChange) {
      if (round2 && !rl.needs_recount) msgs.push({ level: "error", code: "not_in_recount", text: L("รอบนี้อยู่ขั้นนับซ้ำ — รายการนี้ไม่ต้องนับซ้ำ แก้ไม่ได้", "This count is in recount — this item isn't in the recount list", "该商品不在复盘清单") });
      if (round2 && rl.needs_recount && s.recount_other !== false && actor && rl.count1_by === actor) msgs.push({ level: "error", code: "recount_other", text: L("รายการนับซ้ำต้องให้คนอื่น (ไม่ใช่ผู้นับรอบแรก) เป็นผู้นับ", "Recount must be done by someone other than the first counter", "复盘须由其他人完成") });
      if (curQ != null && curBy && actor && curBy !== actor) msgs.push({ level: "warn", code: "overwrite_other", text: L("จะบันทึกทับผลนับของพนักงานคนอื่น (ผู้นับจะเป็นคุณ)", "Overwrites another employee's count (you become the counter)", "将覆盖其他员工的盘点结果") });
      if (rl.skipped) msgs.push({ level: "info", code: "unskip", text: L(`ในระบบ: ข้าม${l.skip_reason ? ` (${l.skip_reason})` : ""} — บันทึกจำนวนแล้วจะเลิกข้าม`, "Skipped in system — recording a count un-skips it", "系统中已跳过 — 记录后取消跳过") });
    } else if (l.skipped) msgs.push({ level: "info", code: "skipped", text: L(`ในระบบ: ข้าม${l.skip_reason ? ` (${l.skip_reason})` : ""}`, "Skipped in system", "系统中已跳过") });
    const sys = d.hidden ? null : l.sys;
    const effQ = nextQty ?? curShow, nextDiff = sys != null && effQ != null ? effQ - sys : null;
    if (willChange && nextDiff != null && sys != null && (Math.abs(nextDiff) >= 5 || (sys > 0 && Math.abs(nextDiff) / sys >= 0.2))) msgs.push({ level: "warn", code: "big_variance", text: L(`ผลต่างมาก ${nextDiff > 0 ? "+" : ""}${nextDiff} — อาจถูกสั่งนับซ้ำตามเกณฑ์ของตารางนับ`, `Large variance ${nextDiff} — may trigger a recount`, `差异较大 ${nextDiff}`) });
    const uc = cost.ok(brandOf.get(l.product_id) ?? null) ? l.unit_cost : null;
    const cells: Record<string, PvCell> = {
      sys: { cur: sys, next: sys }, counted: { cur: curShow, next: effQ, changed: willChange },
      diff: { cur: d.hidden ? null : l.diff, next: nextDiff, changed: willChange && !d.hidden }, sn: { cur: l.track_serial ? (hideMine ? null : curS.length ? `${curS.length}` : null) : null, next: nextSns ? `${nextSns.length}` : null, changed: willChange && !!nextSns },
    };
    if (cost.any) cells.value = uc == null ? { cur: null, next: null } : { cur: l.diff_value, next: nextDiff != null ? r2(nextDiff * uc) : null, changed: willChange && !d.hidden };
    const st = statusOf(msgs, willChange ? "ok" : "skip");
    out.push({ r: x0.r, cell: addr(x0.r, 0), sku: l.sku ?? k, name: l.name, product_id: l.product_id, status: st, msgs, cells });
    if (willChange && st !== "error") {
      plan.push(l.track_serial ? { product_id: l.product_id, sku: l.sku ?? k, sns: nextSns ?? [] } : { product_id: l.product_id, sku: l.sku ?? k, qty: nextQty! });
      expect.push({ product_id: l.product_id, sku: l.sku ?? k, ref: s.id, qty: nextQty!, ...(l.track_serial ? { sns: nextSns ?? [] } : {}), round: round2 ? 2 : 1 });
    }
  }
  const inSheet = new Set(agg.keys());
  const missing = d.lines.filter((l) => !inSheet.has(String(l.sku ?? "").toUpperCase()));
  const planned = new Set(plan.map((p) => p.product_id));
  const pendingAfter = raw.filter((l) => !l.skipped && !planned.has(l.product_id) && (round2 ? l.needs_recount && l.count2 == null : l.count1 == null)).length;
  const photos = phR.count ?? 0;
  const submitBlock: string[] = [];
  if (pendingAfter) submitBlock.push(L(`ยังเหลือ ${pendingAfter} รายการที่ไม่ได้นับ (ข้ามได้ที่หน้านับพร้อมเหตุผล)`, `${pendingAfter} item(s) still uncounted (skip them in the count screen with a reason)`, `还有 ${pendingAfter} 项未盘点`));
  if (d.run.require_photo && !photos) submitBlock.push(L("ตารางนับนี้ต้องแนบรูปหลักฐาน — แนบที่หน้านับก่อนส่งตรวจ", "This plan requires photo evidence — attach it in the count screen first", "需在盘点页附照片"));
  if (d.hidden) notes.push(L("นับแบบปิดยอด — ซ่อนยอดระบบตามกฎของหน้านับ", "Blind count — system qty hidden", "盲盘 — 隐藏系统数量"));
  notes.push(s.mode === "freeze" ? L("โหมดล็อกสต๊อก (Freeze): ยอดระบบคงที่ระหว่างนับ", "Freeze mode: stock is locked while counting", "冻结模式：盘点期间库存锁定") : L("โหมด Cut-off: ยอดระบบถูกจับ ณ เวลาที่บันทึก — นำไปใช้ทันทีหลังนับเสร็จ", "Cut-off mode: system qty is captured when saved — apply right after counting", "截止模式：保存时记录系统数量"));
  if (round2) notes.push(L("ขั้นนับซ้ำ — บันทึกได้เฉพาะรายการที่ต้องนับซ้ำ", "Recount stage — only recount items can be saved", "复盘阶段 — 仅可保存复盘项"));
  if (missing.length) notes.push(L(`${missing.length} รายการในรอบนับไม่อยู่ในชีต (ไม่เปลี่ยน)`, `${missing.length} count item(s) not in the sheet (unchanged)`, `${missing.length} 个盘点项不在表格中`));
  notes.push(L("นำไปใช้ = บันทึกผลนับ (ผู้นับ = คุณ) · ส่งตรวจได้ถ้าเลือก · การอนุมัติและปรับสต๊อกทำที่หน้านับสต๊อกเท่านั้น", "Apply = save counts (counter = you) · optional submit for review · approval and stock adjustment only in the count screen", "应用=保存盘点（盘点人=您）· 可选提交 · 审批与调整仅在盘点页"));
  for (const x of blockers) notes.push(`⛔ ${x}`);
  const hardBlock = !["counting", "recount"].includes(s.status) ? 1 : 0;
  return finish({ ...base, columns: cols, rows: out, notes, applyable: !blockers.length && tpl.structureOk, expect, plan: { kind: "stock_count", session_id: s.id, run_id: runId, branch_id: s.branch_id, round: round2 ? 2 : 1, lines: plan },
    apply_opts: { submit: { available: !submitBlock.length, blockers: submitBlock }, blockers },
    context: { run_id: runId, session_id: s.id, hidden: d.hidden, status: s.status, missing: missing.slice(0, 50).map((l) => l.sku), pending_after: pendingAfter } }, hardBlock + (tpl.structureOk ? 0 : tpl.structural.length));
}

// ═════════════════════ สินค้าในแคมเปญ ═════════════════════
//   นำไปใช้ = POST /api/admin/campaigns (ตัวบันทึกเดิม: campaignReferences + pos_save_campaign · สิทธิ์ admin.permission_manage + ระดับบริษัท) ด้วยข้อมูลแคมเปญเดิมทุกช่อง + รายการสินค้าจากชีต
//   เอาออก = ต้องยืนยัน · แคมเปญที่เปิดอยู่: สินค้าต้องเปิดขาย (กติกาเดิม) · เก็บรายการเดิมไว้ย้อน
export async function previewCampaign(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number): Promise<Preview> {
  const L = pick(lang), can = has(w);
  const now = new Date().toISOString();
  const recs = templateRecords(wb, t, b), tpl = templateIssues(wb, t, b, L);
  const cols: PvCol[] = [{ key: "role", fmt: "text", ...L3("บทบาท", "Role", "角色") }, { key: "qty", fmt: "int", ...L3("จำนวนแถม", "Gift qty", "赠送数量") }, { key: "group", fmt: "text", ...L3("กลุ่มของแถม", "Gift group", "赠品组") }, { key: "priority", fmt: "int", ...L3("ลำดับสำรอง", "Backup order", "备选顺序") }, { key: "active", fmt: "bool", ...L3("สินค้าเปิดขาย", "Product on sale", "商品在售") }];
  const base = { template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, can_cost: false, applyable: false, review_only: false, columns: cols };
  const cid = b.src?.campaign_id;
  const roleTxt = (r: unknown) => (r === "gift" ? L("ของแถม", "Gift", "赠品") : r === "eligible" ? L("ร่วมรายการ", "Eligible", "参与") : r == null ? null : String(r));
  const camp = cid ? (await sb.from("campaigns").select("id,name,active,promo_type,eligible_scope,starts_at,ends_at,brand_ids,gift_mode,version,archived_at").eq("id", cid).maybeSingle()).data : null;
  const brands = await brandsFor(w, "campaign.manage");
  const blockers: string[] = [];
  if (camp) {
    const scope = visibleBrandIds(w.authz), bids = (camp.brand_ids as string[] | null) ?? [];
    if (scope !== null && bids.length && !bids.some((x) => scope.includes(x))) throw new PosError("แคมเปญนี้อยู่นอกแบรนด์ที่คุณดูแล", 403);
    if (brands !== null && bids.some((x) => !brands.includes(x))) blockers.push(L("แคมเปญนี้มีแบรนด์นอกสิทธิ์แคมเปญของคุณ — แก้ได้เฉพาะผู้ดูแลทุกแบรนด์ของแคมเปญ", "This campaign includes brands outside your campaign access", "活动包含您无权的品牌"));
  }
  if (!can("campaign.manage")) blockers.push(L("ไม่มีสิทธิ์จัดการแคมเปญ (campaign.manage)", "No campaign.manage permission", "无活动管理权限"));
  if (!can("admin.permission_manage")) blockers.push(L("ตัวบันทึกแคมเปญของระบบต้องมีสิทธิ์ผู้ดูแล (admin.permission_manage) — ขอให้ผู้ดูแลนำไปใช้", "The campaign save requires admin.permission_manage — ask an admin to apply", "活动保存需要 admin.permission_manage"));
  if (!w.authz.employee_id) blockers.push(L("บัญชีนี้ไม่ได้ผูกพนักงาน — บันทึกแคมเปญไม่ได้", "Account not linked to an employee", "账号未关联员工"));
  if (!w.authz.isSuperadmin && w.authz.data_scope !== "company") blockers.push(L("ตัวบันทึกแคมเปญต้องเป็นขอบเขตระดับบริษัท", "Campaign save requires company scope", "需公司级范围"));
  const curRows = cid ? ((await sb.from("campaign_products").select("product_id,sku,name,role,gift_qty,gift_group,gift_priority").eq("campaign_id", cid)).data ?? []) : [];
  const skus = [...new Set([...recs.map((x) => String(x.rec.sku ?? "").trim()).filter(Boolean), ...curRows.map((x) => String(x.sku))])];
  const prods: (CampaignProduct & { brand_id: string | null })[] = [];
  for (let i = 0; i < skus.length; i += 200) { const r = await sb.from("products").select("id,sku,name_th,is_active,brand_id").in("sku", skus.slice(i, i + 200)); prods.push(...((r.data ?? []) as (CampaignProduct & { brand_id: string | null })[])); }
  const bySku = new Map(prods.map((p) => [p.sku.toUpperCase(), p]));
  const curBy = new Map(curRows.map((x) => [`${x.role}|${String(x.sku).toUpperCase()}`, x]));
  const out: PvRow[] = [], seen = new Map<string, number>();
  const groups = new Map<string, number[]>();
  const eligible: CampaignPlanItem[] = [], gifts: CampaignPlanItem[] = [];
  for (const x of recs) {
    const sku = String(x.rec.sku ?? "").trim(), role = x.rec.role as string | null, p = bySku.get(sku.toUpperCase());
    const msgs: PvMsg[] = [...(tpl.byRow.get(x.r) ?? [])];
    if (!p) msgs.push({ level: "error", code: "unknown_sku", text: L("ไม่พบ SKU ในแคตตาล็อก POS", "SKU not in the POS catalog", "POS 目录中无此 SKU") });
    else if (brands !== null && !(p.brand_id && brands.includes(p.brand_id))) msgs.push({ level: "error", code: "brand_scope", text: L("สินค้านี้อยู่นอกแบรนด์ที่คุณจัดการแคมเปญได้", "Product is outside your campaign brands", "商品不在您的品牌范围") });
    const k = `${role}|${sku.toUpperCase()}`;
    if (seen.has(k)) msgs.push({ level: "error", code: "duplicate", text: L(`ซ้ำกับแถว ${seen.get(k)! + 1} (บทบาทเดียวกัน) — ระบบไม่ยอมบันทึก`, `Duplicate of row ${seen.get(k)! + 1} (same role)`, `与第 ${seen.get(k)! + 1} 行重复`) }); else seen.set(k, x.r);
    if (p && camp?.active && !p.is_active) msgs.push({ level: "error", code: "inactive", text: L(`แคมเปญเปิดอยู่ แต่สินค้า ${p.sku} ยังปิดขาย — ระบบไม่ยอมบันทึก`, `Campaign is active but ${p.sku} is not on sale — save will fail`, `活动启用中但商品未上架`) });
    else if (p && !p.is_active) msgs.push({ level: "warn", code: "inactive", text: L("สินค้ายังปิดขาย — เปิดแคมเปญไม่ได้จนกว่าจะเปิดขาย", "Product not on sale — campaign can't be activated", "商品未上架") });
    if (role === "gift" && typeof x.rec.gift_group === "string" && x.rec.gift_group.trim()) { const g = x.rec.gift_group.trim(); groups.set(g, [...(groups.get(g) ?? []), x.r]); }
    // แถวที่ระบบจะทิ้งเมื่อบันทึก (ขอบเขต “ทุกสินค้า” / ไม่ใช่แคมเปญของแถม) → ผิด เพื่อไม่ให้หายเงียบ ๆ
    if (role === "eligible" && camp && camp.eligible_scope !== "selected") msgs.push({ level: "error", code: "scope_all", text: L("แคมเปญตั้งเป็น “ทุกสินค้า” — ระบบไม่เก็บรายการร่วมรายการ ลบแถวนี้ หรือเปลี่ยนเป็น “เลือกสินค้า” ที่หน้าแคมเปญก่อน", "Campaign applies to all products — the eligible list isn't stored; remove the row or switch to selected products first", "活动适用全部商品 — 请删除此行") });
    if (role === "gift" && camp && camp.promo_type !== "gift") msgs.push({ level: "error", code: "not_gift_promo", text: L("แคมเปญนี้ไม่ใช่แบบของแถม — ระบบไม่เก็บของแถม ลบแถวนี้ หรือเปลี่ยนรูปแบบที่หน้าแคมเปญก่อน", "Not a gift campaign — gifts aren't stored; remove the row or change the campaign type first", "非赠品活动 — 请删除此行") });
    const cur = curBy.get(k);
    const qtyN = role === "gift" ? (typeof x.rec.qty === "number" ? x.rec.qty : 1) : null, grpN = role === "gift" && typeof x.rec.gift_group === "string" && x.rec.gift_group.trim() ? x.rec.gift_group.trim() : null, priN = role === "gift" ? (typeof x.rec.gift_priority === "number" ? x.rec.gift_priority : 0) : null;
    const cells: Record<string, PvCell> = {
      role: { cur: cur ? roleTxt(cur.role) : null, next: roleTxt(role), changed: !cur },
      qty: { cur: cur && cur.role === "gift" ? Number(cur.gift_qty) : null, next: qtyN, changed: !!cur && cur.role === "gift" && Number(cur.gift_qty) !== qtyN },
      group: { cur: cur?.gift_group ?? null, next: grpN, changed: !!cur && (cur.gift_group ?? null) !== grpN },
      priority: { cur: cur && cur.role === "gift" ? Number(cur.gift_priority ?? 0) : null, next: priN, changed: !!cur && cur.role === "gift" && Number(cur.gift_priority ?? 0) !== priN },
      active: { cur: p?.is_active ?? null, next: p?.is_active ?? null },
    };
    if (!cur) msgs.push({ level: "info", code: "added", text: L("เพิ่มใหม่ในแคมเปญ", "New in campaign", "新增") });
    const st = statusOf(msgs);
    out.push({ r: x.r, cell: addr(x.r, 0), sku: p?.sku ?? sku, name: p?.name_th ?? null, product_id: p?.id ?? null, status: st, msgs, cells });
    if (p && st !== "error" && (role === "eligible" || role === "gift")) (role === "gift" ? gifts : eligible).push({ product_id: p.id, sku: p.sku, role, gift_qty: qtyN ?? 1, gift_group: grpN, gift_priority: priN ?? 0 });
  }
  for (const [g, rs] of groups) if (rs.length === 1) { const row = out.find((o) => o.r === rs[0]); row?.msgs.push({ level: "info", code: "group_single", text: L(`กลุ่ม “${g}” มีตัวเลือกเดียว — เท่ากับแถมแน่นอน`, `Group “${g}” has one option`, `组“${g}”只有一个选项`) }); }
  const inSheet = new Set(out.map((o) => `${recs.find((x) => x.r === o.r)?.rec.role}|${o.sku.toUpperCase()}`));
  for (const c of curRows) if (!inSheet.has(`${c.role}|${String(c.sku).toUpperCase()}`)) out.push({ r: null, cell: null, sku: String(c.sku), name: String(c.name ?? ""), product_id: c.product_id as string, status: "remove", msgs: [{ level: "warn", code: "removed", text: L("อยู่ในแคมเปญตอนนี้ แต่ไม่อยู่ในชีต — นำไปใช้แล้วจะถูกเอาออก (ต้องยืนยัน)", "In the campaign now but not in the sheet — applying removes it (needs confirmation)", "活动中有但表格中没有 — 应用后将移除（需确认）") }], cells: { role: { cur: roleTxt(c.role), next: null, changed: true }, qty: { cur: c.role === "gift" ? Number(c.gift_qty) : null, next: null } } });
  // ตัวตรวจเดียวกับตอนบันทึกแคมเปญ (ยอดรวม ≤ 200/บทบาท · ซ้ำ · ปิดขาย · ต้องมีของแถม/สินค้าร่วมรายการ)
  const notes: string[] = [];
  const findings: PvFinding[] = [];
  let extra = 0;
  if (camp) {
    notes.push(L(`แคมเปญ “${camp.name}” · ${camp.active ? "เปิดอยู่" : "ปิดอยู่"} · ${camp.starts_at ?? "…"} – ${camp.ends_at ?? "…"} (วันที่อยู่ระดับแคมเปญ)`, `Campaign “${camp.name}” · ${camp.active ? "active" : "inactive"} · ${camp.starts_at ?? "…"} – ${camp.ends_at ?? "…"}`, `活动“${camp.name}”`));
    if (camp.archived_at) { extra++; notes.push(L("⛔ แคมเปญนี้ถูกเก็บถาวรแล้ว — แก้ไม่ได้", "⛔ Campaign is archived — can't be edited", "⛔ 活动已归档")); }
    if (camp.active) notes.push(L("แคมเปญเปิดใช้อยู่ — บันทึกแล้วมีผลกับบิลถัดไปทันที", "Campaign is live — changes affect the next bills immediately", "活动进行中 — 保存后立即影响后续账单"));
    try {
      if (eligible.length > 200 || gifts.length > 200) throw Error(L("เกิน 200 รายการต่อบทบาท", "More than 200 per role", "每个角色超过 200 项"));
      const refs = campaignReferences(camp.eligible_scope === "selected" ? eligible : [], camp.promo_type === "gift" ? gifts : [], prods, !!camp.active, camp.eligible_scope === "selected");
      if (camp.promo_type === "gift" && !refs.some((x) => x.role === "gift")) throw Error("กรุณาเลือกสินค้าของแถม");
      findings.push({ id: "system_ok", severity: "info", title: L("ตัวตรวจของหน้าแคมเปญ: ผ่าน", "Campaign validator: passes", "活动校验：通过"), detail: L(`ร่วมรายการ ${refs.filter((x) => x.role === "eligible").length} · ของแถม ${refs.filter((x) => x.role === "gift").length}`, `${refs.filter((x) => x.role === "eligible").length} eligible · ${refs.filter((x) => x.role === "gift").length} gifts`, ""), skus: [] });
    } catch (e) { extra++; findings.push({ id: "system_fail", severity: "high", title: L("ตัวตรวจของหน้าแคมเปญ: ไม่ผ่าน", "Campaign validator: fails", "活动校验：未通过"), detail: e instanceof Error ? e.message : String(e), skus: [] }); }
  } else { extra++; notes.push(L("ไฟล์นี้ไม่ได้สร้างจากแคมเปญ — สร้างใหม่โดยเลือก “จากแคมเปญ” เพื่อนำไปใช้", "Not created from a campaign — recreate it “From a campaign” to apply", "非活动创建 — 无法应用")); }
  const removed = out.filter((o) => o.status === "remove").length;
  if (removed) notes.push(L(`จะเอาออกจากแคมเปญ ${removed} รายการ — ต้องติ๊กยืนยันก่อนนำไปใช้`, `${removed} item(s) will be removed — confirm before applying`, `将移除 ${removed} 项 — 应用前需确认`));
  notes.push(L("นำไปใช้ผ่านตัวบันทึกแคมเปญเดิม (ตรวจสินค้า/สิทธิ์/ประวัติของระบบ) · เก็บรายการเดิมไว้ย้อนได้", "Applied via the existing campaign save (system checks/permissions/audit) · the previous list is kept for undo", "通过原活动保存流程应用 · 保留原列表可撤销"));
  for (const x of blockers) notes.push(`⛔ ${x}`);
  const expect: PvExpect[] = [...eligible, ...gifts].map((i) => ({ product_id: i.product_id, sku: i.sku, ref: cid ?? undefined, vals: { role: i.role, gift_qty: i.role === "gift" ? i.gift_qty : 1, gift_group: i.role === "gift" ? i.gift_group : null, gift_priority: i.role === "gift" ? i.gift_priority : 0 } }));
  return finish({ ...base, rows: out, notes, findings, applyable: !!camp && !blockers.length && tpl.structureOk, expect,
    plan: camp ? { kind: "campaign_sku", campaign_id: camp.id as string, version: Number(camp.version), eligible: camp.eligible_scope === "selected" ? eligible : [], gifts: camp.promo_type === "gift" ? gifts : [], removed } : undefined,
    apply_opts: { confirm_remove: removed, blockers }, context: { campaign_id: cid ?? null } }, extra + (tpl.structureOk ? 0 : tpl.structural.length));
}

// ═════════════════════ ข้อมูลสินค้าหลายรายการ ═════════════════════
//   นำไปใช้ = POST /api/admin/product-review/bulk (ราคา → ชุดราคา pos_import_prices · ทีละตัวผ่าน pos_review_product) · ปิดขาย = PATCH /api/admin/product-review
//   สิทธิ์เดิมของระบบ: product.bulk_activate + admin.product_manage + report.cost + ระดับบริษัท (+ price.list เมื่อเปลี่ยนราคา)
export async function previewProducts(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number): Promise<Preview> {
  const L = pick(lang), can = has(w);
  const now = new Date().toISOString();
  const recs = templateRecords(wb, t, b), tpl = templateIssues(wb, t, b, L);
  const brands = await brandsFor(w, "sales.view");
  const [prods, bn, cn] = await Promise.all([productsIn(sb, brands, "id,sku,name_th,brand_id,category_id,price,cost,is_active,kind,vat_rate,track_serial,unit_condition"), sb.from("brands").select("id,name").limit(2000), sb.from("categories").select("id,name_th").limit(5000)]);
  const bySku = new Map(prods.map((p) => [p.sku.trim().toUpperCase(), p]));
  const bName = new Map((bn.data ?? []).map((x) => [x.id as string, x.name as string])), cName = new Map((cn.data ?? []).map((x) => [x.id as string, x.name_th as string]));
  const bId = new Map((bn.data ?? []).filter((x) => inBrands(brands, x.id as string)).map((x) => [String(x.name).trim().toLowerCase(), x.id as string])), cId = new Map((cn.data ?? []).map((x) => [String(x.name_th).trim().toLowerCase(), x.id as string]));
  const ids = recs.map((x) => bySku.get(String(x.rec.sku ?? "").trim().toUpperCase())?.id).filter((x): x is string => !!x);
  const inv = new Set<string>();
  for (let i = 0; i < ids.length; i += 300) {
    const [lv, sn] = await Promise.all([sb.from("stock_levels").select("product_id,qty_on_hand,qty_otwo,qty_reserved").in("product_id", ids.slice(i, i + 300)), sb.from("serials").select("product_id").in("product_id", ids.slice(i, i + 300)).limit(5000)]);
    for (const l of lv.data ?? []) if (Number(l.qty_on_hand) !== 0 || Number(l.qty_otwo ?? 0) !== 0 || Number(l.qty_reserved ?? 0) !== 0) inv.add(l.product_id as string);
    for (const s of sn.data ?? []) inv.add(s.product_id as string);
  }
  const blockers: string[] = [];
  if (!can("product.bulk_activate")) blockers.push(L("ไม่มีสิทธิ์ตรวจและเปิดขายหลายรายการ (product.bulk_activate)", "No product.bulk_activate permission", "缺少批量上架权限"));
  if (!can("admin.product_manage") || !can("report.cost") || (!w.authz.isSuperadmin && w.authz.data_scope !== "company")) blockers.push(L("ต้องมีสิทธิ์จัดการสินค้าและต้นทุนระดับบริษัท (เส้นทางเดิมของระบบ)", "Requires company-level product + cost management (the system's own rule)", "需公司级商品与成本管理权限"));
  if (!w.authz.employee_id) blockers.push(L("บัญชีนี้ไม่ได้ผูกพนักงาน", "Account not linked to an employee", "账号未关联员工"));
  const out: PvRow[] = [], seen = new Set<string>(), plan: ProductPlanItem[] = [], expect: PvExpect[] = [];
  for (const x of recs) {
    const sku = String(x.rec.sku ?? "").trim(), p = bySku.get(sku.toUpperCase());
    const msgs: PvMsg[] = [...(tpl.byRow.get(x.r) ?? [])];
    if (!p) { out.push({ r: x.r, cell: addr(x.r, 0), sku, name: null, product_id: null, status: "error", msgs: [...msgs, { level: "error", code: "unknown_sku", text: L("ไม่พบ SKU (หรืออยู่นอกแบรนด์ที่คุณดูแล)", "SKU not found (or outside your brands)", "未找到 SKU") }], cells: {} }); continue; }
    if (seen.has(p.id)) msgs.push({ level: "error", code: "duplicate", text: L("SKU ซ้ำ — ระบบไม่ยอมรับรายการซ้ำ", "Duplicate SKU — rejected by the system", "SKU 重复") }); seen.add(p.id);
    const price0 = Number(p.price), priceN = typeof x.rec.price === "number" ? x.rec.price : price0;
    const brandTxt = typeof x.rec.brand === "string" ? x.rec.brand.trim() : null, catTxt = typeof x.rec.category === "string" ? x.rec.category.trim() : null;
    const brandN = brandTxt ? bId.get(brandTxt.toLowerCase()) ?? null : p.brand_id, catN = catTxt ? cId.get(catTxt.toLowerCase()) ?? null : p.category_id;
    if (brandTxt && !bId.has(brandTxt.toLowerCase())) msgs.push({ level: "error", code: "unknown_brand", text: L(`ไม่พบแบรนด์ “${brandTxt}” (หรืออยู่นอกสิทธิ์)`, `Brand “${brandTxt}” not found`, `未找到品牌“${brandTxt}”`) });
    if (catTxt && !cId.has(catTxt.toLowerCase())) msgs.push({ level: "error", code: "unknown_category", text: L(`ไม่พบหมวด “${catTxt}”`, `Category “${catTxt}” not found`, `未找到类别“${catTxt}”`) });
    const tsN = typeof x.rec.track_serial === "boolean" ? x.rec.track_serial : !!p.track_serial, actN = typeof x.rec.activate === "boolean" ? x.rec.activate : p.is_active;
    if (tsN !== !!p.track_serial && inv.has(p.id)) msgs.push({ level: "error", code: "serial_policy", text: L("มีสต๊อกหรือ SN อยู่แล้ว — เปลี่ยนการติดตาม SN ไม่ได้จนกว่าจะกระทบยอด", "Has stock/SNs — serial tracking can't change", "已有库存/序列号 — 不能修改") });
    if (actN && !p.is_active) {
      const miss = [priceN > 0 ? null : L("ราคา", "price", "价格"), brandN ? null : L("แบรนด์", "brand", "品牌"), catN ? null : L("หมวด", "category", "类别")].filter(Boolean);
      if (miss.length) msgs.push({ level: "error", code: "not_ready", text: L(`เปิดขายไม่ได้ — ยังขาด ${miss.join(" / ")}`, `Can't activate — missing ${miss.join(" / ")}`, `无法上架 — 缺少 ${miss.join(" / ")}`) });
      if (Number(p.vat_rate ?? 7) !== 7) msgs.push({ level: "error", code: "vat", text: L("อัตรา VAT ไม่ใช่ 7% — หน้าร้านยังขายไม่ได้", "VAT is not 7% — POS can't sell it", "增值税非 7%") });
      if (p.kind === "bundle") msgs.push({ level: "error", code: "bundle", text: L("สินค้าชุด — ต้องตั้งส่วนประกอบ (BOM) ก่อน", "Bundle — needs a BOM first", "套装需先设置 BOM") });
    }
    if (!actN && p.is_active) msgs.push({ level: "warn", code: "deactivate", text: L("จะปิดขายสินค้านี้ (ผ่านหน้าตรวจสินค้า · หน้าร้านขายไม่ได้ทันที)", "This takes the product off sale (via product review · POS stops selling it)", "将下架此商品") });
    if (priceN !== price0 && !can("price.list")) msgs.push({ level: "error", code: "no_price_perm", text: L("ไม่มีสิทธิ์ตั้งราคาหลัก (price.list) — ระบบจะไม่ยอมบันทึกทั้งชุด เอาราคาออกหรือขอสิทธิ์", "No price.list permission — the whole batch would be refused; remove the price or get the permission", "无标价权限") });
    if (priceN !== price0 && price0 > 0 && typoRatio(price0, priceN)) msgs.push({ level: "warn", code: "typo_digits", text: L(`ราคาใหม่ต่างจากเดิมราว 10 เท่า — พิมพ์ผิดหรือไม่?`, "New price ~10× the old — typo?", "新价格约为原价10倍") });
    const ucRaw = x.raw.unit_condition?.v;
    if (ucRaw != null && ucRaw !== "" && typeof x.rec.unit_condition === "string" && x.rec.unit_condition !== (p.unit_condition ?? null)) msgs.push({ level: "warn", code: "ignored_col", text: L("สภาพสินค้ามาจากคลังกลาง — ระบบไม่นำค่าในชีตไปใช้", "Unit condition comes from the central catalog — the sheet value is ignored", "商品状态来自中央目录 — 表格值不会使用") });
    const cells: Record<string, PvCell> = {
      price: { cur: price0, next: priceN, changed: priceN !== price0, pct: priceN !== price0 ? pctCh(price0, priceN) : null },
      brand: { cur: p.brand_id ? bName.get(p.brand_id) ?? null : null, next: brandN ? bName.get(brandN) ?? brandTxt : null, changed: brandN !== p.brand_id },
      category: { cur: p.category_id ? cName.get(p.category_id) ?? null : null, next: catN ? cName.get(catN) ?? catTxt : null, changed: catN !== p.category_id },
      track_serial: { cur: !!p.track_serial, next: tsN, changed: tsN !== !!p.track_serial },
      activate: { cur: p.is_active, next: actN, changed: actN !== p.is_active },
      unit_condition: { cur: p.unit_condition ?? null, next: p.unit_condition ?? null },
    };
    const changed = Object.values(cells).some((c) => c.changed);
    const st = statusOf(msgs, changed ? "ok" : "skip");
    out.push({ r: x.r, cell: addr(x.r, 0), sku: p.sku, name: p.name_th, product_id: p.id, status: st, msgs, cells });
    if (changed && st !== "error") {
      const it: ProductPlanItem = { product_id: p.id, sku: p.sku };
      if (priceN !== price0) it.price = priceN;
      if (brandN !== p.brand_id) it.brand_id = brandN;
      if (catN !== p.category_id) it.category_id = catN;
      if (tsN !== !!p.track_serial) it.track_serial = tsN;
      if (actN && !p.is_active) it.activate = true;
      if (!actN && p.is_active) it.deactivate = true;
      plan.push(it);
      expect.push({ product_id: p.id, sku: p.sku, vals: { price: priceN, brand_id: brandN, category_id: catN, track_serial: tsN, is_active: actN } });
    }
  }
  const notes = [L("นำไปใช้ผ่าน “ตรวจและเปิดขายหลายรายการ” (ตัวตรวจเดียวกับหน้าสินค้า) · ราคาเข้าเป็นชุดราคา ย้อนได้ · ผลรายตัว", "Applied via bulk review & activate (same validator as the product page) · prices go in as a revertible price batch · per-row results", "通过批量审核上架应用 · 价格为可撤销批次 · 逐行结果")];
  if (plan.length > 500) notes.push(L(`${plan.length} รายการ — ระบบจะส่งทีละ 500`, `${plan.length} items — sent in chunks of 500`, `${plan.length} 项 — 每批 500`));
  for (const x of blockers) notes.push(`⛔ ${x}`);
  return finish({ template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, can_cost: false, applyable: !blockers.length && tpl.structureOk, review_only: false,
    columns: [{ key: "price", fmt: "money", ...L3("ราคาขาย", "Price", "售价") }, { key: "brand", fmt: "text", ...L3("แบรนด์", "Brand", "品牌") }, { key: "category", fmt: "text", ...L3("หมวด", "Category", "类别") }, { key: "track_serial", fmt: "bool", ...L3("ต้องสแกน SN", "Track serial", "需扫序列号") }, { key: "activate", fmt: "bool", ...L3("เปิดขาย", "On sale", "上架") }, { key: "unit_condition", fmt: "text", ...L3("สภาพสินค้า", "Unit condition", "商品状态") }],
    rows: out, findings: [], notes, expect, plan: { kind: "product_bulk", items: plan }, apply_opts: { needs_reason: true, blockers } }, tpl.structureOk ? 0 : tpl.structural.length);
}

/** พรีวิวตามแม่แบบของไฟล์ */
export async function buildPreview(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number, opts: PreviewOpts = {}): Promise<Preview> {
  switch (t.id) {
    case "price": return previewPrice(sb, w, t, b, wb, lang, sheetVersion, opts);
    case "cost": return previewCost(sb, w, t, b, wb, lang, sheetVersion, opts);
    case "stock_count": return previewCount(sb, w, t, b, wb, lang, sheetVersion);
    case "campaign_sku": return previewCampaign(sb, w, t, b, wb, lang, sheetVersion);
    case "product_bulk": return previewProducts(sb, w, t, b, wb, lang, sheetVersion);
    case "commission": return (await import("@/lib/server/commission-preview")).previewCommission(sb, w, t, b, wb, lang, sheetVersion);
    case "transfer_request": return (await import("@/lib/server/transfer-request-sheet")).previewTransferRequest(sb, w, t, b, wb, lang, sheetVersion);
  }
  throw new PosError("แม่แบบนี้ยังไม่มีพรีวิว");
}

/** หลังนำไปใช้: อ่านระบบจริงอีกครั้งแล้วเทียบกับที่พรีวิวคาดไว้ → "ตรงตามพรีวิว n/n" */
export type ReconcileOut = { total: number; matched: number; mismatches: { sku: string; field: string; expected: unknown; actual: unknown }[] };
export async function reconcile(sb: SupabaseClient, w: Who, template: string, expect: PvExpect[]): Promise<ReconcileOut> {
  const items = expect.filter((e) => typeof e.product_id === "string" && /^[0-9a-f-]{36}$/i.test(e.product_id)).slice(0, 20_000);
  if (template === "stock_count" || template === "campaign_sku" || template === "product_bulk") return reconcileServer(sb, w, template, items);
  const ids = [...new Set(items.map((e) => e.product_id))];
  const brands = template === "cost" ? await brandsFor(w, "report.cost") : await brandsFor(w, "sales.view");
  const prods = new Map<string, { price: number; cost: number | null; brand_id: string | null }>();
  for (let i = 0; i < ids.length; i += 300) { const r = await sb.from("products").select("id,price,cost,brand_id").in("id", ids.slice(i, i + 300)); for (const p of r.data ?? []) if (inBrands(brands, p.brand_id as string | null)) prods.set(p.id as string, { price: Number(p.price), cost: p.cost == null ? null : Number(p.cost), brand_id: p.brand_id as string | null }); }
  const mism: { sku: string; field: string; expected: unknown; actual: unknown }[] = [];
  if (template === "cost") {
    if (!(await costAccess(w)).any) throw new PosError("ไม่มีสิทธิ์ดูต้นทุน", 403);
    for (const e of items) { const a = prods.get(e.product_id)?.cost ?? null; if (e.cost != null && (a == null || Math.abs(a - e.cost) > 0.00005)) mism.push({ sku: e.sku, field: "cost", expected: e.cost, actual: a }); }
    return { total: items.length, matched: items.length - new Set(mism.map((m) => m.sku)).size, mismatches: mism.slice(0, 200) };
  }
  const nowIso = new Date().toISOString();
  const groups = new Map<string, string[]>();
  for (const e of items) { const at = e.at && e.at > nowIso ? e.at : nowIso; const k = `${e.branch && /^[0-9a-f-]{36}$/i.test(e.branch) ? e.branch : NONE}|${at}`; groups.set(k, [...(groups.get(k) ?? []), e.product_id]); (e as PvExpect & { _k?: string })._k = k; }
  const effBy = new Map<string, Awaited<ReturnType<typeof effectivePrices>>>();
  await Promise.all([...groups].map(async ([k, list]) => { const [br, at] = k.split("|"); effBy.set(k, await effectivePrices(sb, br, [...new Set(list)], at)); }));
  for (const e of items as (PvExpect & { _k?: string })[]) {
    const p = prods.get(e.product_id);
    const er = effBy.get(e._k!)?.get(e.product_id), ef = er?.price ?? null, lp = p ? er?.list_price ?? p.price : null;
    if (e.list != null && (lp == null || Math.abs(lp - e.list) > 0.004)) mism.push({ sku: e.sku, field: "list", expected: e.list, actual: lp });
    if (e.eff != null && (ef == null || Math.abs(ef - e.eff) > 0.004)) mism.push({ sku: e.sku, field: "eff", expected: e.eff, actual: ef });
  }
  return { total: items.length, matched: items.length - new Set(mism.map((m) => m.sku)).size, mismatches: mism.slice(0, 200) };
}

/** หลังนำไปใช้ (นับสต๊อก/แคมเปญ/ข้อมูลสินค้า): อ่านระบบอีกครั้ง — ตรวจสิทธิ์เดิม (สาขาของรอบนับ / แบรนด์แคมเปญ / แบรนด์สินค้า) ก่อนอ่าน */
async function reconcileServer(sb: SupabaseClient, w: Who, template: string, items: PvExpect[]): Promise<ReconcileOut> {
  const mism: ReconcileOut["mismatches"] = [];
  const done = () => ({ total: items.length, matched: items.length - new Set(mism.map((m) => m.sku)).size, mismatches: mism.slice(0, 200) });
  if (!items.length) return done();
  const ref = items[0].ref;
  if (template === "stock_count") {
    if (!ref || !/^[0-9a-f-]{36}$/i.test(ref) || items.some((e) => e.ref !== ref)) throw new PosError("ข้อมูลเทียบไม่ถูกต้อง");
    const s = (await sb.from("pos_count_sessions").select("branch_id").eq("id", ref).maybeSingle()).data;
    const vb = await visibleBranchIds(w.authz);
    if (!s || (vb !== null && !vb.includes(s.branch_id as string))) throw new PosError("รอบนับนี้อยู่นอกสาขาที่คุณดูแล", 403);
    const ls = new Map<string, Record<string, unknown>>();
    const ids = items.map((e) => e.product_id);
    for (let i = 0; i < ids.length; i += 300) { const r = await sb.from("pos_count_lines").select("product_id,count1,count2,count1_sns,count2_sns,count1_by,count2_by,skipped").eq("session_id", ref).in("product_id", ids.slice(i, i + 300)); for (const l of r.data ?? []) ls.set(l.product_id as string, l); }
    const me = w.authz.employee_id ?? null;
    for (const e of items) {
      const l = ls.get(e.product_id);
      const r2n = e.round === 2;
      const q = l ? (r2n ? l.count2 : l.count1) : null, by = l ? (r2n ? l.count2_by : l.count1_by) : null;
      if (q == null || Number(q) !== e.qty) mism.push({ sku: e.sku, field: "qty", expected: e.qty, actual: q == null ? null : Number(q) });
      if (e.sns) { const got = snNorm((l ? (r2n ? l.count2_sns : l.count1_sns) : null) as string[] | null); if (!sameSet(got, snNorm(e.sns))) mism.push({ sku: e.sku, field: "sn", expected: e.sns.length, actual: got.length }); }
      if (me && by !== me) mism.push({ sku: e.sku, field: "counted_by", expected: "me", actual: by ? "other" : null });
    }
    return done();
  }
  if (template === "campaign_sku") {
    if (!ref || !/^[0-9a-f-]{36}$/i.test(ref) || items.some((e) => e.ref !== ref)) throw new PosError("ข้อมูลเทียบไม่ถูกต้อง");
    const c = (await sb.from("campaigns").select("brand_ids").eq("id", ref).maybeSingle()).data;
    const scope = visibleBrandIds(w.authz), bids = (c?.brand_ids as string[] | null) ?? [];
    if (!c || (scope !== null && bids.length && !bids.some((x) => scope.includes(x)))) throw new PosError("แคมเปญนี้อยู่นอกแบรนด์ที่คุณดูแล", 403);
    const cur = (await sb.from("campaign_products").select("product_id,sku,role,gift_qty,gift_group,gift_priority").eq("campaign_id", ref)).data ?? [];
    const key = (pid: string, role: unknown) => `${pid}|${role}`;
    const got = new Map(cur.map((x) => [key(x.product_id as string, x.role), x]));
    const want = new Set<string>();
    for (const e of items) {
      const v = e.vals ?? {}; const k = key(e.product_id, v.role); want.add(k);
      const x = got.get(k);
      if (!x) { mism.push({ sku: e.sku, field: "missing", expected: v.role, actual: null }); continue; }
      if (v.role === "gift") for (const f of ["gift_qty", "gift_group", "gift_priority"] as const) { const a = x[f] ?? null, b = v[f] ?? null; if (String(a) !== String(b)) mism.push({ sku: e.sku, field: f, expected: b, actual: a }); }
    }
    for (const x of cur) if (!want.has(key(x.product_id as string, x.role))) mism.push({ sku: String(x.sku), field: "extra", expected: null, actual: x.role });
    const extra = cur.filter((x) => !want.has(key(x.product_id as string, x.role))).length;
    return { total: items.length + extra, matched: items.length + extra - new Set(mism.map((m) => `${m.sku}`)).size, mismatches: mism.slice(0, 200) };
  }
  // product_bulk
  const brands = await brandsFor(w, "sales.view");
  const ids = items.map((e) => e.product_id);
  const ps = new Map<string, Record<string, unknown>>();
  for (let i = 0; i < ids.length; i += 300) { const r = await sb.from("products").select("id,price,brand_id,category_id,track_serial,is_active").in("id", ids.slice(i, i + 300)); for (const p of r.data ?? []) if (inBrands(brands, p.brand_id as string | null)) ps.set(p.id as string, p); }
  for (const e of items) {
    const p = ps.get(e.product_id), v = e.vals ?? {};
    if (!p) { mism.push({ sku: e.sku, field: "product", expected: "visible", actual: null }); continue; }
    for (const f of ["price", "brand_id", "category_id", "track_serial", "is_active"] as const) {
      if (!(f in v)) continue;
      const a = f === "price" ? Number(p[f]) : p[f] ?? null, b = v[f] ?? null;
      if (f === "price" ? Math.abs(Number(a) - Number(b)) > 0.004 : a !== b) mism.push({ sku: e.sku, field: f, expected: b, actual: a });
    }
  }
  return done();
}
