// =====================================================================
// พรีวิว "ปัจจุบัน vs หลังแก้" ของชีตแม่แบบ — รันตัวตรวจ/ตัวคิดของระบบจริงแบบจำลอง (ไม่เขียนอะไรลงระบบ)
//   ราคา   : ตาราง = priceTemplateGrid (ตัวเดียวกับปุ่มนำไปใช้) → parsePriceRows (ตัวเดียวกับหน้านำเข้าราคา)
//            ปัจจุบัน = pos_effective_prices จริง (สาขา/เวลาเดียวกับกฎใหม่) · หลังแก้ = simulateEffective (สูตรเดียวกับ SQL) + กฎใหม่
//            เตือน: ต่ำกว่าทุน · เปลี่ยนแรง · พิมพ์ผิดหลัก · ช่วงเวลาทับ/กฎเดิมชนะ · สินค้าปิดขาย · ปัดเศษเปลี่ยนค่า · สาขานอกสิทธิ์ · ราคาตั้งล่วงหน้าทับ
//   ต้นทุน : matchCostRows (ตัวเดียวกับ /api/admin/costs preview) + กำไรขั้นต้นก่อน/หลัง (ราคาขายจริงจากตัวคิดกลาง)
//   นับสต๊อก: รอบนับต้นทาง (binding.src.run_id) — ยอดระบบ/นับในระบบ vs ในชีต · มูลค่าผลต่างเฉพาะผู้มีสิทธิ์ต้นทุน
//   แคมเปญ : campaign_products ปัจจุบัน vs ชีต + campaignReferences (ตัวตรวจเดียวกับตอนบันทึกแคมเปญ)
//   สินค้า : ราคา/แบรนด์/หมวด/SN/เปิดขาย ปัจจุบัน vs ชีต + ความพร้อมเปิดขาย (กติกาเดียวกับ pos_review_product)
//   ต้นทุน/กำไรส่งเฉพาะผู้มีสิทธิ์ report.cost (+ สิทธิ์รายแบรนด์ · ไม่ถูกซ่อนคอลัมน์ต้นทุน) — ทดสอบระดับฟังก์ชันใน scripts/test-sheet-template-preview.ts
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PermissionKey } from "@/lib/permissions";
import { hasPerm } from "@/lib/sso/guard";
import { aclBrands, aclFor } from "@/lib/sso/access";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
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
export type PvExpect = { product_id: string; sku: string; list?: number; eff?: number; cost?: number; at?: string; branch?: string };
export type Preview = {
  template: string; fp: string; sheet_version: number; generated_at: string; lang: Lang;
  columns: PvCol[]; rows: PvRow[]; findings: PvFinding[]; notes: string[];
  stats: { rows: number; changed: number; ok: number; warn: number; error: number; skip: number; remove: number };
  blocking: number; can_cost: boolean; applyable: boolean; review_only: boolean; context?: Record<string, unknown>; expect?: PvExpect[];
  /** ปัญหา/คำผิดจากการตรวจด้วยกฎ (lib/sheets/template-lint) — แนบโดย /api/admin/sheets/preview */
  lint?: import("./sheet-lint").LintOut;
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
/** แบรนด์ที่เห็นได้สำหรับฟีเจอร์ k = ACL รายแบรนด์ ∩ ขอบเขตแบรนด์หลัก · null = ทุกแบรนด์ (ตรงกับ /api/admin/pricing · costs) */
export async function brandsFor(w: Who, k: PermissionKey): Promise<string[] | null> {
  const a = aclBrands(await aclFor(w.email, w.authz, k)), s = visibleBrandIds(w.authz);
  return a === null ? s : s === null ? a : a.filter((b) => s.includes(b));
}
/** ผู้ใช้นี้เห็นต้นทุนได้ไหม (สิทธิ์ report.cost + ไม่ถูกซ่อนคอลัมน์ต้นทุน) และเห็นแบรนด์ไหน */
export async function costAccess(w: Who): Promise<{ any: boolean; ok: (brand: string | null) => boolean }> {
  const hidden = !w.authz.isSuperadmin && (w.authz.field_access?.pricing ?? []).includes("cost");
  if (hidden || !hasPerm(w.email, w.authz, "report.cost")) return { any: false, ok: () => false };
  const b = await brandsFor(w, "report.cost");
  return { any: b === null || b.length > 0, ok: (x) => b === null || (!!x && b.includes(x)) };
}
const inBrands = (brands: string[] | null, b: string | null) => brands === null || (!!b && brands.includes(b));

type Prod = { id: string; sku: string; name_th: string; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; kind?: string | null; vat_rate?: number | null; track_serial?: boolean | null; unit_condition?: string | null };
async function productsIn(sb: SupabaseClient, brands: string[] | null, cols = "id,sku,name_th,brand_id,category_id,price,cost,is_active"): Promise<Prod[]> {
  if (brands !== null && !brands.length) return [];
  return pageAll<Prod>((f, t) => { let q = sb.from("products").select(cols).order("sku").order("id").range(f, t); if (brands !== null) q = q.in("brand_id", brands); return q; });
}
function finish(pv: Omit<Preview, "stats" | "blocking">, extraBlocking = 0): Preview {
  const st = { rows: pv.rows.length, changed: 0, ok: 0, warn: 0, error: 0, skip: 0, remove: 0 };
  for (const r of pv.rows) { st[r.status]++; if (r.status !== "skip" && r.status !== "error" && Object.values(r.cells).some((c) => c.changed)) st.changed++; if (r.status === "remove") st.changed++; }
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
export async function previewCount(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number): Promise<Preview> {
  const L = pick(lang);
  const now = new Date().toISOString();
  const recs = templateRecords(wb, t, b), tpl = templateIssues(wb, t, b, L);
  const cost = await costAccess(w);
  const base = { template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, findings: [] as PvFinding[], can_cost: cost.any, applyable: false, review_only: true };
  const cols: PvCol[] = [{ key: "sys", fmt: "num", ...L3("ยอดในระบบ", "System qty", "系统数量") }, { key: "counted", fmt: "num", ...L3("นับได้", "Counted", "实盘") }, { key: "diff", fmt: "num", ...L3("ผลต่าง", "Variance", "差异") },
    ...(cost.any ? [{ key: "value", fmt: "money" as const, cost: true, ...L3("มูลค่าผลต่าง", "Variance value", "差异金额") }] : []), { key: "sn", fmt: "text", ...L3("SN", "SN", "序列号") }];
  const runId = b.src?.run_id;
  if (!runId) return finish({ ...base, columns: cols, rows: [], notes: [L("ไฟล์นี้ไม่ได้สร้างจากรอบนับ — สร้างจากแม่แบบโดยเลือก “จากรอบนับสต๊อก” เพื่อเทียบกับระบบ", "Not created from a count run — create it “From a stock count run” to compare", "非盘点轮次创建 — 无法对比")] });
  const br = await runBranch(sb, runId);
  const vb = await visibleBranchIds(w.authz);
  if (!br || (vb !== null && !vb.includes(br))) throw new PosError("รอบนี้อยู่นอกสาขาที่คุณดูแล", 403);
  const d = await loadRunDetail(sb, runId, { actorId: w.authz.employee_id ?? null, canApprove: hasPerm(w.email, w.authz, "inventory.count_approve") });
  if (!d) throw new PosError("ไม่พบรอบนับ", 404);
  const lines = new Map(d.lines.map((l) => [String(l.sku ?? "").toUpperCase(), l]));
  // มูลค่าผลต่าง = ต้นทุนต่อหน่วย → เฉพาะแบรนด์ที่ผู้ใช้ดูต้นทุนได้
  const brandOf = new Map<string, string | null>();
  if (cost.any) { const pids = d.lines.map((l) => l.product_id); for (let i = 0; i < pids.length; i += 300) { const r = await sb.from("products").select("id,brand_id").in("id", pids.slice(i, i + 300)); for (const p of r.data ?? []) brandOf.set(p.id as string, (p.brand_id as string | null) ?? null); } }
  // แถวซ้ำ SKU (เช่น แยกแถวตาม SN) → รวมจำนวน
  const agg = new Map<string, { rows: TplRecord[]; counted: number | null; sns: string[] }>();
  for (const x of recs) { const k = String(x.rec.sku ?? "").trim().toUpperCase(); if (!k) continue; const a = agg.get(k) ?? { rows: [], counted: null, sns: [] }; a.rows.push(x); if (typeof x.rec.counted === "number") a.counted = (a.counted ?? 0) + x.rec.counted; if (typeof x.rec.serial === "string") a.sns.push(...x.rec.serial.split(/[,\s]+/).filter(Boolean)); agg.set(k, a); }
  const out: PvRow[] = [];
  for (const [k, a] of agg) {
    const l = lines.get(k), x0 = a.rows[0], msgs: PvMsg[] = a.rows.flatMap((x) => tpl.byRow.get(x.r) ?? []);
    if (!l) { out.push({ r: x0.r, cell: addr(x0.r, 0), sku: String(x0.rec.sku), name: null, product_id: null, status: "error", msgs: [...msgs, { level: "error", code: "not_in_run", text: L("SKU นี้ไม่อยู่ในรอบนับ", "SKU is not in this count run", "SKU 不在本次盘点中") }], cells: {} }); continue; }
    const sys = d.hidden ? null : l.sys, nextDiff = sys != null && a.counted != null ? a.counted - sys : null;
    if (a.counted != null && l.counted != null && a.counted !== l.counted) msgs.push({ level: "warn", code: "count_differs", text: L(`ชีตนับได้ ${a.counted} แต่ในระบบบันทึก ${l.counted}`, `Sheet says ${a.counted}, system recorded ${l.counted}`, `表格 ${a.counted} / 系统 ${l.counted}`) });
    if (nextDiff != null && sys != null && (Math.abs(nextDiff) >= 5 || (sys > 0 && Math.abs(nextDiff) / sys >= 0.2))) msgs.push({ level: "warn", code: "big_variance", text: L(`ผลต่างมาก ${nextDiff > 0 ? "+" : ""}${nextDiff}`, `Large variance ${nextDiff}`, `差异较大 ${nextDiff}`) });
    if (l.track_serial && a.counted != null && a.sns.length && a.sns.length !== a.counted) msgs.push({ level: "warn", code: "sn_count", text: L(`SN ${a.sns.length} ตัว ไม่เท่ากับจำนวนนับ ${a.counted}`, `${a.sns.length} SNs vs counted ${a.counted}`, `序列号 ${a.sns.length} ≠ 数量 ${a.counted}`) });
    if (l.skipped) msgs.push({ level: "info", code: "skipped", text: L(`ในระบบ: ข้าม${l.skip_reason ? ` (${l.skip_reason})` : ""}`, "Skipped in system", "系统中已跳过") });
    const uc = cost.ok(brandOf.get(l.product_id) ?? null) ? l.unit_cost : null;
    const cells: Record<string, PvCell> = {
      sys: { cur: sys, next: sys }, counted: { cur: l.counted, next: a.counted, changed: a.counted !== l.counted },
      diff: { cur: l.diff, next: nextDiff, changed: nextDiff !== l.diff }, sn: { cur: l.sn ? `✓${l.sn.match} ✗${l.sn.missing}` : null, next: a.sns.length ? `${a.sns.length}` : null },
    };
    if (cost.any) cells.value = uc == null ? { cur: null, next: null } : { cur: l.diff_value, next: nextDiff != null ? r2(nextDiff * uc) : null, changed: nextDiff !== l.diff };
    out.push({ r: x0.r, cell: addr(x0.r, 0), sku: l.sku ?? k, name: l.name, product_id: l.product_id, status: statusOf(msgs, a.counted == null ? "skip" : "ok"), msgs, cells });
  }
  const inSheet = new Set(agg.keys());
  const missing = d.lines.filter((l) => !inSheet.has(String(l.sku ?? "").toUpperCase()));
  const notes = [L(`รอบนับ ${d.run.run_date} · ${d.run.branch_name}${d.session ? ` · ${d.session.count_no} (${d.session.status})` : ""}`, `Count run ${d.run.run_date} · ${d.run.branch_name}`, `盘点 ${d.run.run_date} · ${d.run.branch_name}`)];
  if (d.hidden) notes.push(L("นับแบบปิดยอด — ซ่อนยอดระบบตามกฎของหน้านับ", "Blind count — system qty hidden", "盲盘 — 隐藏系统数量"));
  if (missing.length) notes.push(L(`${missing.length} รายการในรอบนับไม่อยู่ในชีต`, `${missing.length} run item(s) missing from the sheet`, `${missing.length} 个盘点项不在表格中`));
  notes.push(L("ตรวจทานเท่านั้น — ปรับยอดจริงที่หน้านับสต๊อก (อนุมัติรอบนับ)", "Review only — post adjustments from the count page", "仅核对 — 请在盘点页审批调整"));
  return finish({ ...base, columns: cols, rows: out, notes, context: { run_id: runId, hidden: d.hidden, missing: missing.slice(0, 50).map((l) => l.sku) } });
}

// ═════════════════════ สินค้าในแคมเปญ ═════════════════════
export async function previewCampaign(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number): Promise<Preview> {
  const L = pick(lang);
  const now = new Date().toISOString();
  const recs = templateRecords(wb, t, b), tpl = templateIssues(wb, t, b, L);
  const cols: PvCol[] = [{ key: "role", fmt: "text", ...L3("บทบาท", "Role", "角色") }, { key: "qty", fmt: "int", ...L3("จำนวนแถม", "Gift qty", "赠送数量") }, { key: "group", fmt: "text", ...L3("กลุ่มของแถม", "Gift group", "赠品组") }, { key: "priority", fmt: "int", ...L3("ลำดับสำรอง", "Backup order", "备选顺序") }, { key: "active", fmt: "bool", ...L3("สินค้าเปิดขาย", "Product on sale", "商品在售") }];
  const base = { template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, can_cost: false, applyable: false, review_only: true, columns: cols };
  const cid = b.src?.campaign_id;
  const roleTxt = (r: unknown) => (r === "gift" ? L("ของแถม", "Gift", "赠品") : r === "eligible" ? L("ร่วมรายการ", "Eligible", "参与") : r == null ? null : String(r));
  const camp = cid ? (await sb.from("campaigns").select("id,name,active,promo_type,eligible_scope,starts_at,ends_at,brand_ids,gift_mode").eq("id", cid).maybeSingle()).data : null;
  if (camp) { const scope = visibleBrandIds(w.authz), bids = (camp.brand_ids as string[] | null) ?? []; if (scope !== null && bids.length && !bids.some((x) => scope.includes(x))) throw new PosError("แคมเปญนี้อยู่นอกแบรนด์ที่คุณดูแล", 403); }
  const curRows = cid ? ((await sb.from("campaign_products").select("product_id,sku,name,role,gift_qty,gift_group,gift_priority").eq("campaign_id", cid)).data ?? []) : [];
  const skus = [...new Set([...recs.map((x) => String(x.rec.sku ?? "").trim()).filter(Boolean), ...curRows.map((x) => String(x.sku))])];
  const prods: CampaignProduct[] = [];
  for (let i = 0; i < skus.length; i += 200) { const r = await sb.from("products").select("id,sku,name_th,is_active").in("sku", skus.slice(i, i + 200)); prods.push(...((r.data ?? []) as CampaignProduct[])); }
  const bySku = new Map(prods.map((p) => [p.sku.toUpperCase(), p]));
  const curBy = new Map(curRows.map((x) => [`${x.role}|${String(x.sku).toUpperCase()}`, x]));
  const out: PvRow[] = [], seen = new Map<string, number>();
  const groups = new Map<string, number[]>();
  for (const x of recs) {
    const sku = String(x.rec.sku ?? "").trim(), role = x.rec.role as string | null, p = bySku.get(sku.toUpperCase());
    const msgs: PvMsg[] = [...(tpl.byRow.get(x.r) ?? [])];
    if (!p) msgs.push({ level: "error", code: "unknown_sku", text: L("ไม่พบ SKU ในแคตตาล็อก POS", "SKU not in the POS catalog", "POS 目录中无此 SKU") });
    const k = `${role}|${sku.toUpperCase()}`;
    if (seen.has(k)) msgs.push({ level: "error", code: "duplicate", text: L(`ซ้ำกับแถว ${seen.get(k)! + 1} (บทบาทเดียวกัน) — ระบบไม่ยอมบันทึก`, `Duplicate of row ${seen.get(k)! + 1} (same role)`, `与第 ${seen.get(k)! + 1} 行重复`) }); else seen.set(k, x.r);
    if (p && camp?.active && !p.is_active) msgs.push({ level: "error", code: "inactive", text: L(`แคมเปญเปิดอยู่ แต่สินค้า ${p.sku} ยังปิดขาย — ระบบไม่ยอมบันทึก`, `Campaign is active but ${p.sku} is not on sale — save will fail`, `活动启用中但商品未上架`) });
    else if (p && !p.is_active) msgs.push({ level: "warn", code: "inactive", text: L("สินค้ายังปิดขาย — เปิดแคมเปญไม่ได้จนกว่าจะเปิดขาย", "Product not on sale — campaign can't be activated", "商品未上架") });
    if (role === "gift" && typeof x.rec.gift_group === "string" && x.rec.gift_group.trim()) { const g = x.rec.gift_group.trim(); groups.set(g, [...(groups.get(g) ?? []), x.r]); }
    if (role === "eligible" && camp && camp.eligible_scope !== "selected") msgs.push({ level: "warn", code: "scope_all", text: L("แคมเปญตั้งเป็น “ทุกสินค้า” — ระบบไม่ใช้รายการร่วมรายการนี้", "Campaign applies to all products — eligible list is ignored", "活动适用全部商品 — 此列表被忽略") });
    if (role === "gift" && camp && camp.promo_type !== "gift") msgs.push({ level: "warn", code: "not_gift_promo", text: L("แคมเปญนี้ไม่ใช่แบบของแถม — ระบบไม่ใช้ของแถม", "Not a gift campaign — gifts are ignored", "非赠品活动 — 赠品被忽略") });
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
    out.push({ r: x.r, cell: addr(x.r, 0), sku: p?.sku ?? sku, name: p?.name_th ?? null, product_id: p?.id ?? null, status: statusOf(msgs), msgs, cells });
  }
  for (const [g, rs] of groups) if (rs.length === 1) { const row = out.find((o) => o.r === rs[0]); row?.msgs.push({ level: "info", code: "group_single", text: L(`กลุ่ม “${g}” มีตัวเลือกเดียว — เท่ากับแถมแน่นอน`, `Group “${g}” has one option`, `组“${g}”只有一个选项`) }); }
  const inSheet = new Set(out.map((o) => `${recs.find((x) => x.r === o.r)?.rec.role}|${o.sku.toUpperCase()}`));
  for (const c of curRows) if (!inSheet.has(`${c.role}|${String(c.sku).toUpperCase()}`)) out.push({ r: null, cell: null, sku: String(c.sku), name: String(c.name ?? ""), product_id: c.product_id as string, status: "remove", msgs: [{ level: "warn", code: "removed", text: L("อยู่ในแคมเปญตอนนี้ แต่ไม่อยู่ในชีต — ถ้าบันทึกตามชีตจะถูกเอาออก", "In the campaign now but not in the sheet — would be removed", "活动中有但表格中没有 — 将被移除") }], cells: { role: { cur: roleTxt(c.role), next: null, changed: true }, qty: { cur: c.role === "gift" ? Number(c.gift_qty) : null, next: null } } });
  // ตัวตรวจเดียวกับตอนบันทึกแคมเปญ (ยอดรวม ≤ 200/บทบาท · ซ้ำ · ปิดขาย · ต้องมีของแถม/สินค้าร่วมรายการ)
  const notes: string[] = [];
  const findings: PvFinding[] = [];
  if (camp) {
    notes.push(L(`แคมเปญ “${camp.name}” · ${camp.active ? "เปิดอยู่" : "ปิดอยู่"} · ${camp.starts_at ?? "…"} – ${camp.ends_at ?? "…"} (วันที่อยู่ระดับแคมเปญ)`, `Campaign “${camp.name}” · ${camp.active ? "active" : "inactive"} · ${camp.starts_at ?? "…"} – ${camp.ends_at ?? "…"}`, `活动“${camp.name}”`));
    const valid = recs.filter((x) => bySku.has(String(x.rec.sku ?? "").trim().toUpperCase()));
    const elig = valid.filter((x) => x.rec.role === "eligible").map((x) => ({ sku: String(x.rec.sku).trim() }));
    const gifts = valid.filter((x) => x.rec.role === "gift").map((x) => ({ sku: String(x.rec.sku).trim(), gift_qty: typeof x.rec.qty === "number" ? x.rec.qty : 1, gift_group: x.rec.gift_group ?? null, gift_priority: x.rec.gift_priority ?? 0 }));
    try {
      if (elig.length > 200 || gifts.length > 200) throw Error(L("เกิน 200 รายการต่อบทบาท", "More than 200 per role", "每个角色超过 200 项"));
      const refs = campaignReferences(camp.eligible_scope === "selected" ? elig : [], camp.promo_type === "gift" ? gifts : [], prods, !!camp.active, camp.eligible_scope === "selected");
      if (camp.promo_type === "gift" && !refs.some((x) => x.role === "gift")) throw Error("กรุณาเลือกสินค้าของแถม");
      findings.push({ id: "system_ok", severity: "info", title: L("ตัวตรวจของหน้าแคมเปญ: ผ่าน", "Campaign validator: passes", "活动校验：通过"), detail: L(`ร่วมรายการ ${refs.filter((x) => x.role === "eligible").length} · ของแถม ${refs.filter((x) => x.role === "gift").length}`, `${refs.filter((x) => x.role === "eligible").length} eligible · ${refs.filter((x) => x.role === "gift").length} gifts`, ""), skus: [] });
    } catch (e) { findings.push({ id: "system_fail", severity: "high", title: L("ตัวตรวจของหน้าแคมเปญ: ไม่ผ่าน", "Campaign validator: fails", "活动校验：未通过"), detail: e instanceof Error ? e.message : String(e), skus: [] }); }
  } else notes.push(L("ไฟล์นี้ไม่ได้สร้างจากแคมเปญ — ตรวจเฉพาะ SKU/บทบาท/ซ้ำ (เทียบแคมเปญไม่ได้)", "Not created from a campaign — only SKU/role/duplicate checks", "非活动创建 — 仅基础校验"));
  notes.push(L("ตรวจทานเท่านั้น — กรอกจริงที่หน้าแคมเปญ", "Review only — enter in the campaign page", "仅核对 — 请在活动页录入"));
  return finish({ ...base, rows: out, notes, findings, context: { campaign_id: cid ?? null } }, findings.some((f) => f.id === "system_fail") ? 1 : 0);
}

// ═════════════════════ ข้อมูลสินค้าหลายรายการ ═════════════════════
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
  const out: PvRow[] = [], seen = new Set<string>();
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
    if (!actN && p.is_active) msgs.push({ level: "warn", code: "deactivate", text: L("จะปิดขายสินค้านี้ — แต่ “ตรวจและเปิดขาย” ปิดขายให้ไม่ได้ ต้องทำที่หน้าสินค้า", "This would take the product off sale — bulk activation can't do that", "批量上架无法下架") });
    if (priceN !== price0 && !can("price.list")) msgs.push({ level: "warn", code: "no_price_perm", text: L("ไม่มีสิทธิ์ตั้งราคาหลัก (price.list) — ระบบจะไม่ยอมบันทึกราคา", "No price.list permission — price change will be refused", "无标价权限") });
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
    out.push({ r: x.r, cell: addr(x.r, 0), sku: p.sku, name: p.name_th, product_id: p.id, status: statusOf(msgs, changed ? "ok" : "skip"), msgs, cells });
  }
  const notes = [L("ตรวจทานเท่านั้น — ทำจริงที่ สินค้าและราคา › ตรวจและเปิดขายหลายรายการ (ราคาเข้าเป็นชุดราคา ย้อนได้)", "Review only — act in Products › Bulk review & activate", "仅核对 — 请在商品页批量上架")];
  if (!can("product.bulk_activate")) notes.push(L("คุณยังไม่มีสิทธิ์ตรวจและเปิดขายหลายรายการ (product.bulk_activate)", "You lack product.bulk_activate", "缺少批量上架权限"));
  return finish({ template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: now, lang, can_cost: false, applyable: false, review_only: true,
    columns: [{ key: "price", fmt: "money", ...L3("ราคาขาย", "Price", "售价") }, { key: "brand", fmt: "text", ...L3("แบรนด์", "Brand", "品牌") }, { key: "category", fmt: "text", ...L3("หมวด", "Category", "类别") }, { key: "track_serial", fmt: "bool", ...L3("ต้องสแกน SN", "Track serial", "需扫序列号") }, { key: "activate", fmt: "bool", ...L3("เปิดขาย", "On sale", "上架") }, { key: "unit_condition", fmt: "text", ...L3("สภาพสินค้า", "Unit condition", "商品状态") }],
    rows: out, findings: [], notes }, tpl.structureOk ? 0 : tpl.structural.length);
}

/** พรีวิวตามแม่แบบของไฟล์ */
export async function buildPreview(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number, opts: PreviewOpts = {}): Promise<Preview> {
  switch (t.id) {
    case "price": return previewPrice(sb, w, t, b, wb, lang, sheetVersion, opts);
    case "cost": return previewCost(sb, w, t, b, wb, lang, sheetVersion, opts);
    case "stock_count": return previewCount(sb, w, t, b, wb, lang, sheetVersion);
    case "campaign_sku": return previewCampaign(sb, w, t, b, wb, lang, sheetVersion);
    case "product_bulk": return previewProducts(sb, w, t, b, wb, lang, sheetVersion);
  }
  throw new PosError("แม่แบบนี้ยังไม่มีพรีวิว");
}

/** หลังนำไปใช้: อ่านระบบจริงอีกครั้งแล้วเทียบกับที่พรีวิวคาดไว้ → "ตรงตามพรีวิว n/n" */
export async function reconcile(sb: SupabaseClient, w: Who, template: string, expect: PvExpect[]): Promise<{ total: number; matched: number; mismatches: { sku: string; field: string; expected: number; actual: number | null }[] }> {
  const items = expect.filter((e) => typeof e.product_id === "string" && /^[0-9a-f-]{36}$/i.test(e.product_id)).slice(0, 20_000);
  const ids = [...new Set(items.map((e) => e.product_id))];
  const brands = template === "cost" ? await brandsFor(w, "report.cost") : await brandsFor(w, "sales.view");
  const prods = new Map<string, { price: number; cost: number | null; brand_id: string | null }>();
  for (let i = 0; i < ids.length; i += 300) { const r = await sb.from("products").select("id,price,cost,brand_id").in("id", ids.slice(i, i + 300)); for (const p of r.data ?? []) if (inBrands(brands, p.brand_id as string | null)) prods.set(p.id as string, { price: Number(p.price), cost: p.cost == null ? null : Number(p.cost), brand_id: p.brand_id as string | null }); }
  const mism: { sku: string; field: string; expected: number; actual: number | null }[] = [];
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
