// =====================================================================
// ชีตงาน — แม่แบบที่ผูกกับระบบ (ข้อมูลต้องถูกต้อง): หัวตาราง/คอลัมน์ล็อก · ชนิดข้อมูล + ตรวจค่า · คอลัมน์หลัก · เครื่องมือที่อนุญาต · ปลายทาง "นำไปใช้"
//   ใช้ทั้งเบราว์เซอร์ (ไฮไลต์ช่องผิด/ปิดปุ่มที่ห้าม) และเซิร์ฟเวอร์ (ตรวจซ้ำทุกครั้งที่บันทึก/ส่งคำสั่งแก้/นำไปใช้)
//   ผูกแม่แบบ: app_sheets.template = { id, sheet } (ชีตไหนในไฟล์เป็นตัวแม่แบบ) — ชีตอื่นในไฟล์แก้ได้อิสระ
//   หลัก: แม่แบบ = ข้อมูลที่จะเข้าระบบ → ห้ามเพิ่ม/ลบ/เปลี่ยนชื่อคอลัมน์แม่แบบ, ห้ามสูตรในคอลัมน์แม่แบบ (ค่าต้องนิ่ง),
//         เพิ่มคอลัมน์ "ช่วยคิด/หมายเหตุ" ทางขวาได้ถ้าแม่แบบอนุญาต (ระบบไม่อ่าน) · เรียง/กรอง/ค้นหา/สูตรในคอลัมน์ช่วย ใช้ได้
// =====================================================================
import { addr, colName, parseAddr, type Cell, type Workbook } from "./model";
import type { Guard, Op } from "./collab-ops";
import { parseDateCell, parsePriceValue } from "../pricing/import-parse";

export type T3 = { th: string; en: string; zh: string };
export type ColType = "sku" | "text" | "money" | "price_or_discount" | "int" | "number" | "percent" | "date" | "enum" | "bool" | "branch_list";
export type TplCol = T3 & {
  key: string; type: ColType; required?: boolean; min?: number; max?: number;
  /** ค่าที่ใช้ได้ (enum) — เทียบแบบไม่สนตัวพิมพ์ */
  values?: string[];
  /** ระบบเติมให้ (ชื่อสินค้า/ยอดเดิม) — ผู้ใช้แก้ได้แต่ระบบไม่อ่าน · แสดงเป็นสีเทา */
  info?: boolean;
};
export type TplTools = { sort: boolean; filter: boolean; find: boolean; helperFormulas: boolean; insertRows: boolean; deleteRows: boolean; extraCols: boolean; format: boolean };
export type SheetTemplate = T3 & {
  id: string;
  desc: T3;
  /** แถวหัวตาราง (0-based) — ข้อมูลเริ่มแถวถัดไป */
  headerRow: number;
  columns: TplCol[];
  keyCol: string;
  /** กฎข้ามคอลัมน์ในแถวเดียว (เช่น วันสิ้นสุด ≥ วันเริ่ม) */
  rowRules?: { id: string; msg: T3; test: (row: Record<string, unknown>) => boolean }[];
  tools: TplTools;
  /** ปลายทาง "นำไปใช้กับระบบ" (ใช้เส้นทางเดิม — แม่แบบไม่เขียนระบบเอง) · null = เก็บ/แชร์/ดาวน์โหลดเท่านั้น */
  apply: { target: "price" | "cost"; route: string; perms: string[]; perm_mode: "any" | "all" } | null;
  maxRows: number;
};
export type TemplateBinding = { id: string; sheet: string };
export type TplIssue = { sheet: string; cell: string; col: string | null; row: number; code: string; level: "error" | "warn"; msg: T3 };

const t3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const BASE_TOOLS: TplTools = { sort: true, filter: true, find: true, helperFormulas: true, insertRows: true, deleteRows: true, extraCols: true, format: true };

// ── ทะเบียนแม่แบบ ───────────────────────────────────────────
//   หัวคอลัมน์ราคา/ต้นทุนตรงกับตัวจับหัวตารางเดิม (lib/pricing/import-parse HEADERS, apply-dialog detect) → "นำไปใช้" จับคอลัมน์ได้เองทันที
export const TEMPLATES: SheetTemplate[] = [
  {
    id: "price", ...t3("ตั้งราคาสินค้า", "Product prices", "商品定价"),
    desc: t3("ราคาหลักใหม่ / ราคาพิเศษช่วงเวลา ราย SKU → นำไปใช้ผ่านหน้าตั้งราคาเดิม", "New list price / period special price per SKU → applied via the existing pricing flow", "按 SKU 设置新标价/时段特价 → 通过现有定价流程应用"),
    headerRow: 0, keyCol: "sku", maxRows: 20_000,
    columns: [
      { key: "sku", type: "sku", required: true, ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "new_list", type: "money", min: 0, ...t3("ราคาหลักใหม่", "New list price", "新标价") },
      { key: "special", type: "price_or_discount", ...t3("ราคาพิเศษ / ส่วนลด", "Special price / discount", "特价 / 折扣") },
      { key: "start", type: "date", ...t3("วันเริ่ม", "Start date", "开始日期") },
      { key: "end", type: "date", ...t3("วันสิ้นสุด", "End date", "结束日期") },
      { key: "branches", type: "branch_list", ...t3("สาขา", "Branches", "门店") },
      // ประเภท/ปัดเศษ: รับป้ายได้หลายภาษา — ตัวนำเข้าราคาเดิม (ImportPricesModal) เป็นผู้แปลงและตรวจตอน "นำไปใช้"
      { key: "type", type: "text", ...t3("ประเภทราคา", "Price type", "价格类型") },
      { key: "promo", type: "text", ...t3("ชื่อโปร", "Promo name", "促销名称") },
      { key: "rounding", type: "text", ...t3("ปัดเศษ", "Rounding", "取整") },
    ],
    rowRules: [
      { id: "need_price", msg: t3("ต้องมีราคาหลักใหม่หรือราคาพิเศษอย่างน้อย 1 ช่อง", "Enter a new list price or a special price", "需填写新标价或特价"), test: (r) => r.sku == null || r.new_list != null || r.special != null },
      { id: "special_dates", msg: t3("ราคาพิเศษต้องมีวันเริ่มและวันสิ้นสุด", "Special price needs start and end dates", "特价需要开始和结束日期"), test: (r) => r.special == null || (r.start != null && r.end != null) },
      { id: "date_order", msg: t3("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End date is before start date", "结束日期早于开始日期"), test: (r) => !(typeof r.start === "string" && typeof r.end === "string") || r.end >= r.start },
    ],
    tools: { ...BASE_TOOLS },
    apply: { target: "price", route: "/api/admin/pricing", perms: ["price.list", "price.period"], perm_mode: "any" },
  },
  {
    id: "cost", ...t3("ต้นทุนสินค้า", "Product costs", "商品成本"),
    desc: t3("ต้นทุนใหม่ราย SKU → นำไปใช้ผ่านหน้าต้นทุนเดิม (มีเหตุผล + ย้อนได้)", "New cost per SKU → applied via the existing cost flow (with reason, revertible)", "按 SKU 设置新成本 → 通过现有成本流程应用（可撤销）"),
    headerRow: 0, keyCol: "sku", maxRows: 20_000,
    columns: [
      { key: "sku", type: "sku", required: true, ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "current", type: "money", info: true, ...t3("ต้นทุนปัจจุบัน", "Current cost", "当前成本") },
      { key: "cost", type: "money", required: true, min: 0, ...t3("ต้นทุนใหม่", "New cost", "新成本") },
    ],
    tools: { ...BASE_TOOLS },
    apply: { target: "cost", route: "/api/admin/costs", perms: ["product.cost_manage", "report.cost"], perm_mode: "all" },
  },
  {
    id: "stock_count", ...t3("ผลนับสต๊อก", "Stock count results", "盘点结果"),
    desc: t3("ผลนับรายสินค้า (ยอดระบบ / นับได้ / SN) — ใช้ตรวจทานและแชร์ ส่วนการปรับยอดจริงทำในหน้านับสต๊อก", "Counted quantities per item — for review/sharing; actual adjustment stays in the count page", "按商品的盘点数量 — 用于核对与共享；实际调整仍在盘点页完成"),
    headerRow: 0, keyCol: "sku", maxRows: 50_000,
    columns: [
      { key: "sku", type: "sku", required: true, ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "system", type: "int", info: true, ...t3("ยอดในระบบ", "System qty", "系统数量") },
      { key: "counted", type: "int", min: 0, ...t3("นับได้", "Counted", "实盘数量") },
      { key: "serial", type: "text", ...t3("SN", "Serial no.", "序列号") },
      { key: "note", type: "text", ...t3("หมายเหตุ", "Note", "备注") },
    ],
    tools: { ...BASE_TOOLS, insertRows: false, deleteRows: false },
    apply: null,
  },
  {
    id: "campaign_sku", ...t3("สินค้าในแคมเปญ", "Campaign SKUs", "活动商品"),
    desc: t3("รายการ SKU ร่วมแคมเปญ + ของแถม — ตรวจก่อนกรอกในหน้าแคมเปญ (ยังไม่นำเข้าอัตโนมัติ)", "Campaign SKUs + gifts — checked before entering in the campaign page (no auto-import yet)", "活动 SKU + 赠品 — 在活动页录入前核对（暂不自动导入）"),
    headerRow: 0, keyCol: "sku", maxRows: 400,
    columns: [
      { key: "sku", type: "sku", required: true, ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "role", type: "enum", required: true, values: ["eligible", "gift", "ร่วมรายการ", "ของแถม"], ...t3("บทบาท", "Role", "角色") },
      { key: "qty", type: "int", min: 1, ...t3("จำนวนแถม", "Gift qty", "赠送数量") },
      { key: "start", type: "date", ...t3("วันเริ่ม", "Start date", "开始日期") },
      { key: "end", type: "date", ...t3("วันสิ้นสุด", "End date", "结束日期") },
    ],
    rowRules: [{ id: "date_order", msg: t3("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End date is before start date", "结束日期早于开始日期"), test: (r) => !(typeof r.start === "string" && typeof r.end === "string") || r.end >= r.start }],
    tools: { ...BASE_TOOLS },
    apply: null,
  },
  {
    id: "product_bulk", ...t3("ข้อมูลสินค้าหลายรายการ", "Product bulk fields", "批量商品字段"),
    desc: t3("ราคาขาย / ต้องสแกน SN / สภาพสินค้า ราย SKU — ตรวจทานก่อน \"ตรวจและเปิดขายหลายรายการ\"", "Selling price / serial tracking / unit condition per SKU — review before bulk activation", "按 SKU 的售价/序列号/商品状态 — 批量上架前核对"),
    headerRow: 0, keyCol: "sku", maxRows: 10_000,
    columns: [
      { key: "sku", type: "sku", required: true, ...t3("SKU", "SKU", "SKU") },
      { key: "name", type: "text", info: true, ...t3("ชื่อสินค้า", "Product name", "商品名称") },
      { key: "price", type: "money", min: 0, ...t3("ราคาขาย", "Price", "售价") },
      { key: "track_serial", type: "bool", ...t3("ต้องสแกน SN", "Track serial", "需扫序列号") },
      { key: "unit_condition", type: "enum", values: ["normal", "display", "damaged", "spare", "sample", "unreviewed", "ปกติ", "ตัวโชว์", "ชำรุด", "อะไหล่", "ตัวอย่าง", "รอตรวจ"], ...t3("สภาพสินค้า", "Unit condition", "商品状态") },
    ],
    tools: { ...BASE_TOOLS },
    apply: null,
  },
];
export const templateById = (id: string | null | undefined) => TEMPLATES.find((t) => t.id === id) ?? null;
export function parseBinding(x: unknown): TemplateBinding | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && templateById(o.id) && typeof o.sheet === "string" && o.sheet ? { id: o.id, sheet: o.sheet.slice(0, 100) } : null;
}

/** สร้างชีตเปล่าตามแม่แบบ (หัวตาราง + ตรึงแถวหัว + ความกว้าง) — ใช้ตอนสร้างไฟล์ใหม่จากแม่แบบ */
export function templateSheet(t: SheetTemplate, name?: string, lang: keyof T3 = "th") {
  const cells: Record<string, Cell> = {};
  t.columns.forEach((c, i) => { cells[addr(t.headerRow, i)] = { v: c[lang], st: { b: true, bg: c.info ? "#e5e7eb" : "#ede7fb" } }; });
  return { name: name ?? t[lang], cells, frozen: t.headerRow + 1, rows: 200, cols: Math.max(10, t.columns.length + 3), colWidths: Object.fromEntries(t.columns.map((c, i) => [i, c.type === "text" ? 220 : 120])) };
}

// ── ตรวจค่าในช่อง ───────────────────────────────────────────
const L3 = (th: string, en: string, zh: string) => ({ th, en, zh });
const isBlank = (c: Cell | undefined | null) => !c || ((c.v == null || c.v === "") && !c.f);
const headerOk = (v: unknown, col: TplCol) => { const s = String(v ?? "").trim().toLowerCase(); return s === col.th.toLowerCase() || s === col.en.toLowerCase() || s === col.zh.toLowerCase(); };
/** อ่านค่าเป็นข้อมูลที่ระบบจะใช้ (ตัวเลข/วันที่ YYYY-MM-DD/ข้อความ) หรือ error */
export function readTplValue(col: TplCol, c: Cell | undefined | null): { value: unknown } | { error: T3 } {
  if (isBlank(c)) return { value: null };
  if (c!.f) return { error: L3("คอลัมน์แม่แบบใช้สูตรไม่ได้ — คำนวณในคอลัมน์ช่วยแล้ววางเป็นค่า", "Template columns can't hold formulas — compute in a helper column and paste values", "模板列不能使用公式 — 请在辅助列计算后粘贴为值") };
  const v = c!.v;
  const s = typeof v === "string" ? v.trim() : v;
  switch (col.type) {
    case "sku": case "text": case "branch_list": return { value: String(s) };
    case "money": case "number": case "int": case "percent": {
      const n = typeof s === "number" ? s : Number(String(s).replace(/[,\s฿%]|บาท/g, ""));
      if (!Number.isFinite(n)) return { error: L3(`"${String(s).slice(0, 30)}" ไม่ใช่ตัวเลข`, `"${String(s).slice(0, 30)}" is not a number`, `"${String(s).slice(0, 30)}" 不是数字`) };
      if (col.type === "int" && !Number.isInteger(n)) return { error: L3("ต้องเป็นจำนวนเต็ม", "Must be a whole number", "必须为整数") };
      if (col.min != null && n < col.min) return { error: L3(`ต้องไม่น้อยกว่า ${col.min}`, `Must be ≥ ${col.min}`, `必须 ≥ ${col.min}`) };
      if (col.max != null && n > col.max) return { error: L3(`ต้องไม่เกิน ${col.max}`, `Must be ≤ ${col.max}`, `必须 ≤ ${col.max}`) };
      return { value: n };
    }
    case "price_or_discount": {
      const p = parsePriceValue(s);
      if (p && "error" in p) return { error: L3(p.error, "Can't read this price/discount (e.g. 990, -10%, ลด 100)", "无法读取价格/折扣（如 990、-10%）") };
      return { value: p ? `${p.mode}:${p.value}` : null };
    }
    case "date": {
      const d = parseDateCell(s);
      if (d && typeof d === "object") return { error: L3("วันที่ไม่ถูกต้อง", "Invalid date", "日期无效") };
      return { value: d };
    }
    case "enum": {
      const ok = (col.values ?? []).some((x) => x.toLowerCase() === String(s).toLowerCase());
      return ok ? { value: String(s) } : { error: L3(`ใช้ได้เฉพาะ: ${(col.values ?? []).join(", ")}`, `Allowed: ${(col.values ?? []).join(", ")}`, `允许值：${(col.values ?? []).join(", ")}`) };
    }
    case "bool": {
      const t = String(s).toLowerCase();
      if (s === true || ["true", "1", "yes", "y", "ใช่", "ต้อง", "✓"].includes(t)) return { value: true };
      if (s === false || ["false", "0", "no", "n", "ไม่", "ไม่ต้อง", ""].includes(t)) return { value: false };
      return { error: L3("ใส่ ใช่/ไม่ (TRUE/FALSE)", "Use TRUE/FALSE", "请填 TRUE/FALSE") };
    }
  }
  return { value: s };
}

export type ValidateCtx = { skuExists?: (sku: string) => boolean | undefined; maxIssues?: number };
/** ตรวจทั้งชีตตามแม่แบบ → รายช่องที่ผิด (error = ห้ามนำไปใช้/ห้ามบันทึกเพิ่ม · warn = เตือน) */
export function validateAgainstTemplate(wb: Workbook, t: SheetTemplate, b: TemplateBinding, ctx: ValidateCtx = {}): { issues: TplIssue[]; rows: number; structureOk: boolean } {
  const out: TplIssue[] = [];
  const max = ctx.maxIssues ?? 2000;
  const sh = wb.sheets.find((s) => s.name === b.sheet);
  if (!sh) return { issues: [{ sheet: b.sheet, cell: "", col: null, row: -1, code: "sheet_missing", level: "error", msg: L3(`ไม่พบชีตแม่แบบ "${b.sheet}"`, `Template sheet "${b.sheet}" is missing`, `缺少模板工作表 "${b.sheet}"`) }], rows: 0, structureOk: false };
  const push = (i: Omit<TplIssue, "sheet">) => { if (out.length < max) out.push({ sheet: sh.name, ...i }); };
  let structureOk = true;
  t.columns.forEach((col, ci) => {
    const a = addr(t.headerRow, ci);
    if (!headerOk(sh.cells[a]?.v, col)) { structureOk = false; push({ cell: a, col: col.key, row: t.headerRow, code: "header", level: "error", msg: L3(`หัวคอลัมน์ ${colName(ci)} ต้องเป็น "${col.th}"`, `Header ${colName(ci)} must be "${col.en}"`, `列 ${colName(ci)} 标题必须为 "${col.zh}"`) }); }
  });
  // แถวข้อมูล
  const rows = new Map<number, Record<string, unknown>>();
  let lastRow = t.headerRow;
  for (const [k, c] of Object.entries(sh.cells)) {
    const p = parseAddr(k); if (!p || p.r <= t.headerRow || isBlank(c)) continue;
    if (p.c >= t.columns.length) { if (!t.tools.extraCols) push({ cell: k, col: null, row: p.r, code: "extra_col", level: "error", msg: L3("แม่แบบนี้ไม่อนุญาตคอลัมน์เพิ่ม", "This template doesn't allow extra columns", "此模板不允许额外列") }); continue; }
    lastRow = Math.max(lastRow, p.r);
    if (!rows.has(p.r)) rows.set(p.r, {});
  }
  if (lastRow - t.headerRow > t.maxRows) push({ cell: addr(lastRow, 0), col: null, row: lastRow, code: "too_many_rows", level: "error", msg: L3(`เกิน ${t.maxRows.toLocaleString()} แถว`, `More than ${t.maxRows.toLocaleString()} rows`, `超过 ${t.maxRows.toLocaleString()} 行`) });
  const keySeen = new Map<string, number>();
  const keyIdx = t.columns.findIndex((c) => c.key === t.keyCol);
  for (const [r, rec] of [...rows].sort((x, y) => x[0] - y[0])) {
    t.columns.forEach((col, ci) => {
      const a = addr(r, ci), c = sh.cells[a];
      const res = readTplValue(col, c);
      if ("error" in res) { if (!col.info) push({ cell: a, col: col.key, row: r, code: "type", level: "error", msg: res.error }); return; }
      rec[col.key] = res.value;
      if (res.value == null && col.required) push({ cell: a, col: col.key, row: r, code: "required", level: "error", msg: L3(`ต้องกรอก ${col.th}`, `${col.en} is required`, `必须填写 ${col.zh}`) });
    });
    const key = rec[t.keyCol];
    if (typeof key === "string" && key) {
      const kk = key.trim().toUpperCase();
      const prev = keySeen.get(kk);
      if (prev != null && t.id !== "stock_count" && t.id !== "campaign_sku") push({ cell: addr(r, keyIdx), col: t.keyCol, row: r, code: "duplicate", level: "error", msg: L3(`ซ้ำกับแถว ${prev + 1}`, `Duplicate of row ${prev + 1}`, `与第 ${prev + 1} 行重复`) });
      else keySeen.set(kk, r);
      if (ctx.skuExists && ctx.skuExists(key.trim()) === false) push({ cell: addr(r, keyIdx), col: t.keyCol, row: r, code: "sku_unknown", level: "warn", msg: L3(`ไม่พบ SKU "${key}" ในระบบ`, `SKU "${key}" not found`, `系统中找不到 SKU "${key}"`) });
    }
    for (const rule of t.rowRules ?? []) if (!rule.test(rec)) push({ cell: addr(r, 0), col: null, row: r, code: `rule:${rule.id}`, level: "error", msg: rule.msg });
  }
  return { issues: out, rows: rows.size, structureOk };
}
/** SKU ทั้งหมดในชีตแม่แบบ (ให้เซิร์ฟเวอร์ตรวจว่ามีจริงครั้งเดียว) */
export function templateKeys(wb: Workbook, t: SheetTemplate, b: TemplateBinding): string[] {
  const sh = wb.sheets.find((s) => s.name === b.sheet); if (!sh) return [];
  const ci = t.columns.findIndex((c) => c.key === t.keyCol);
  const out = new Set<string>();
  for (const [k, c] of Object.entries(sh.cells)) { const p = parseAddr(k); if (p && p.c === ci && p.r > t.headerRow && typeof c.v === "string" && c.v.trim()) out.add(c.v.trim()); }
  return [...out];
}

// ── กติกาสำหรับคำสั่งแก้ (ตรวจที่เซิร์ฟเวอร์ใน /api/admin/sheets/ops และฝั่งตัวแก้เพื่อปิดปุ่ม) ──
export function templateGuard(t: SheetTemplate, b: TemplateBinding): Guard {
  const isTpl = (s: string) => s.toLowerCase() === b.sheet.toLowerCase();
  const width = t.columns.length;
  return (op: Op, wb: Workbook) => {
    void wb;
    switch (op.t) {
      case "sheet_del": return isTpl(op.name) ? "template_sheet_locked" : null;
      case "sheet_rename": return isTpl(op.from) ? "template_sheet_locked" : null;
      case "cols": if (!isTpl(op.s)) return null; return op.at >= width && t.tools.extraCols ? null : "template_columns_locked";
      case "rows": {
        if (!isTpl(op.s)) return null;
        if (op.at <= t.headerRow) return "template_header_locked";
        if (op.n > 0 && !t.tools.insertRows) return "template_rows_locked";
        if (op.n < 0 && !t.tools.deleteRows) return "template_rows_locked";
        return null;
      }
      case "props": {
        if (!isTpl(op.s)) return null;
        // ป้องกัน/ผสานเซลล์ทับหัวตารางเปลี่ยนความหมาย → ห้าม · ตัวกรอง/ความกว้าง/รูปแบบ ทำได้
        if (op.k === "merges" && Array.isArray(op.v) && op.v.some((m) => { const r = /^[A-Z]+(\d+)/.exec(String(m)); return r && Number(r[1]) - 1 <= t.headerRow; })) return "template_header_locked";
        return null;
      }
      case "cell": {
        if (!isTpl(op.s)) return null;
        const p = parseAddr(op.a); if (!p) return null;
        if (p.c >= width) return t.tools.extraCols ? null : "template_columns_locked";
        const col = t.columns[p.c];
        if (p.r === t.headerRow) return op.v && headerOk(op.v.v, col) ? null : "template_header_locked";
        if (p.r < t.headerRow) return null;
        // ค่าผิดชนิดแบบชัดเจน (ติดลบ/ไม่ใช่ตัวเลข/สูตร) ปฏิเสธทันที · ช่องว่าง/SKU ไม่พบ = เตือนตอนตรวจ
        const res = readTplValue(col, op.v);
        return "error" in res ? `template_value:${col.key}:${res.error.th}` : null;
      }
    }
    return null;
  };
}

/** คำอธิบายเหตุผลที่ปฏิเสธ (สำหรับแจ้งผู้ใช้) */
export function guardReasonText(reason: string): T3 {
  if (reason.startsWith("template_value:")) { const msg = reason.split(":").slice(2).join(":"); return L3(`ค่าไม่ตรงแม่แบบ: ${msg}`, `Value doesn't fit the template: ${msg}`, `值不符合模板：${msg}`); }
  switch (reason) {
    case "template_sheet_locked": return L3("ชีตแม่แบบลบ/เปลี่ยนชื่อไม่ได้", "The template sheet can't be deleted or renamed", "模板工作表不能删除或重命名");
    case "template_columns_locked": return L3("คอลัมน์แม่แบบเพิ่ม/ลบ/ย้ายไม่ได้ (เพิ่มคอลัมน์ช่วยได้ทางขวา)", "Template columns are locked (add helper columns on the right)", "模板列已锁定（可在右侧添加辅助列）");
    case "template_header_locked": return L3("หัวตารางแม่แบบแก้ไม่ได้", "Template header is locked", "模板标题行已锁定");
    case "template_rows_locked": return L3("แม่แบบนี้เพิ่ม/ลบแถวไม่ได้", "Rows can't be inserted/deleted in this template", "此模板不能插入/删除行");
    case "view_only": return L3("ไฟล์นี้แชร์ให้ดูอย่างเดียว", "This file is view-only", "此文件仅可查看");
  }
  return L3(reason, reason, reason);
}
