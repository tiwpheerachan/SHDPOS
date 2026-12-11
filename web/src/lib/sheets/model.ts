// =====================================================================
// ชีตงาน (Excel ในแอป) — โครงข้อมูลกลาง ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์
//   Workbook = { sheets: Sheet[] } · Sheet.cells = แผนที่แบบเบาบาง "A1" → { v, f?, fmt? }
//   v = ค่าที่เก็บ (ตัวเลข/ข้อความ/จริงเท็จ) · f = สูตร (ไม่มี "=" นำหน้า) · fmt = รูปแบบตัวเลข
//   ขีดจำกัด: ช่องต่อไฟล์ตามเพดาน (lib/sheets/limits — ไฟล์ทั่วไป 200,000 · รายงานระบบ/รายไฟล์ ≤ เพดานทางเทคนิค) · ไม่จำกัดขนาด JSON
//            ≤ 50 ชีต · ≤ 200 คอลัมน์ · ≤ 1,048,576 แถว (เท่า Excel)
// =====================================================================
import { detectHint, parseLooseDateTime, sanitizeBillRef, sanitizeRef, type BillRef, type SheetHint, type TableRef } from "./table-types";
import { SHEET_HARD_CAP } from "./limits";

export type CellValue = number | string | boolean | null;
export type NumFmt = "general" | "number" | "int" | "percent" | "thb" | "date" | "datetime" | "time" | "text";
/** เส้นขอบ 1 ด้าน: s = แบบเส้น · c = สี #rrggbb */
export type BorderSide = { s: "thin" | "medium" | "thick" | "dashed" | "dotted" | "double"; c?: string };
/** รูปแบบช่อง (ทุกช่องเป็นทางเลือก — ไม่มี = ค่าเริ่มต้น) */
export type CellStyle = {
  ff?: string; fs?: number; b?: boolean; i?: boolean; u?: boolean; s?: boolean; fc?: string; bg?: string;
  ha?: "left" | "center" | "right" | "justify"; va?: "top" | "middle" | "bottom"; wrap?: boolean; rot?: number; ind?: number;
  bt?: BorderSide; bb?: BorderSide; bl?: BorderSide; br?: BorderSide;
  /** ปลดล็อกช่อง (แก้ได้แม้ชีตถูกป้องกัน) */
  unlocked?: boolean;
};
/** v = ค่า · f = สูตร · fmt = รูปแบบตัวเลขแบบเดิม (ชุดสำเร็จ) · nf = รหัสรูปแบบแบบ Excel (มีก่อน fmt) · st = รูปแบบช่อง */
/** คนที่แท็กในช่อง (@) — k = คีย์คน (อีเมล/รหัส) · n = ชื่อที่แสดง · a = รูป */
export type Person = { k: string; n: string; a?: string };
export type Cell = { v: CellValue; f?: string; fmt?: NumFmt; nf?: string; st?: CellStyle; /** แท็กคน — v เก็บชื่อคั่นด้วย ", " ให้สูตร/กรอง/เรียง/ส่งออกเห็นเป็นข้อความ */ ppl?: Person[]; /** หมายเหตุ */ note?: string; /** ลิงก์ */ link?: string;
  /** แถวตัวอย่าง (ปุ่ม “ดูตัวอย่างที่กรอกแล้ว”) — ตัวตรวจ/พรีวิว/นำไปใช้ข้ามทั้งแถว · แก้ช่องในแถว = กลายเป็นแถวจริง */ ex?: boolean;
  /** เลขบิลที่เปิดดูได้ (ช่องชนิด bill) — v = เลขบิล (ข้อความ) · ผูกโดยเซิร์ฟเวอร์หลังตรวจสิทธิ์/สาขาแล้วเท่านั้น */ bill?: BillRef };
/** แถวที่เป็นตัวอย่าง (มีช่องใดในแถวติดป้ายตัวอย่าง) */
export function exampleRows(sh: { cells: Record<string, Cell> } | undefined | null): Set<number> {
  const out = new Set<number>();
  for (const [k, c] of Object.entries(sh?.cells ?? {})) if (c.ex) { const m = /^[A-Z]+(\d+)$/.exec(k); if (m) out.add(Number(m[1]) - 1); }
  return out;
}
/** ชนิดช่องแบบ Lark (ตั้งต่อคอลัมน์หรือช่วง) */
export type ColKind = "person" | "date" | "time" | "datetime" | "check" | "select" | "multi" | "number" | "money" | "percent" | "url" | "rating" | "progress" | "email" | "phone"
  /** ชนิดของชีตแม่แบบ (ระบบตั้งให้): ตัวเลือกสินค้า · ตัวเลือกจากรายการของระบบ · ราคา/ส่วนลด · ระบบเติมให้ (อ่านอย่างเดียว) */
  | "product" | "lookup" | "pricedisc" | "info"
  /** เลขบิล (จากรายงาน) — ช่องมีปุ่มเปิดบิล · ค่าเป็นข้อความเสมอ */
  | "bill";
export const COL_KINDS: ColKind[] = ["person", "date", "time", "datetime", "check", "select", "multi", "number", "money", "percent", "url", "rating", "progress", "email", "phone", "product", "lookup", "pricedisc", "info", "bill"];
export type SelectOpt = { v: string; c?: string };
/** ที่มาของตัวเลือกแบบ lookup (โหลดจากระบบตอนเปิดไฟล์ — ไม่เก็บรายการในไฟล์) */
export type LookupSrc = "branch" | "brand" | "category" | "promo" | "price_type" | "gift_group" | "plan_code";
export const LOOKUP_SRCS: LookupSrc[] = ["branch", "brand", "category", "promo", "price_type", "gift_group", "plan_code"];
export type TypeDef = {
  t: ColKind; opts?: SelectOpt[]; be?: boolean;
  /** lookup: ที่มาของตัวเลือก · many = หลายค่า (คั่นด้วย ", ") · free = พิมพ์ค่าใหม่ได้ */
  src?: LookupSrc; many?: boolean; free?: boolean;
  /** select ที่ผูกค่าในระบบ (มีตรรกะ) — เพิ่มตัวเลือกใหม่ไม่ได้ */
  lock?: boolean;
  /** อ่านอย่างเดียว (ระบบเติมให้) · hint = เหตุผล/วิธีแก้ของช่องนี้ (ขึ้นเมื่อกดช่อง) */
  ro?: boolean; hint?: string;
  /** number/money: ช่วงค่า + จำนวนเต็ม */
  min?: number; max?: number; int?: boolean;
  /** product: คอลัมน์ชื่อสินค้าที่เติมให้อัตโนมัติ · pricedisc: คอลัมน์ราคาหลักที่ใช้คิดราคาหลังลด (ตัวแรกที่มีค่า) */
  fill?: number; base?: number[];
};
export type ChartDef = { id: string; ref: string; type: "bar" | "line" | "pie"; title?: string; r: number; c: number; w: number; h: number };
export type SavedView = { name: string; filters?: Record<string, ColFilterLite>; hiddenRows?: number[]; hiddenCols?: number[]; zoom?: number; frozen?: number; frozenCols?: number };
export type PrintSetup = { area?: string; titles?: number; landscape?: boolean; fitWidth?: boolean };
export type ColFilterLite = { values?: string[]; op?: string; a?: string; b?: string; color?: string; ck?: "bg" | "fc" };
export type ValidationOp = "between" | "notBetween" | "eq" | "neq" | "gt" | "lt" | "gte" | "lte";
export type Validation = {
  ref: string; type: "list" | "whole" | "decimal" | "date" | "time" | "textLength" | "custom";
  op?: ValidationOp; a?: string; b?: string; list?: string; blank?: boolean; dropdown?: boolean;
  prompt?: { t?: string; m?: string }; err?: { style: "stop" | "warning" | "information"; t?: string; m?: string };
};
export type CfStyle = { bg?: string; fc?: string; b?: boolean; i?: boolean; u?: boolean; s?: boolean };
export type CfType = "cell" | "text" | "blank" | "noblank" | "dup" | "unique" | "top" | "bottom" | "aboveAvg" | "belowAvg" | "bar" | "scale" | "icons" | "formula";
export type CfRule = {
  id: string; ref: string; type: CfType;
  op?: ValidationOp; a?: string; b?: string;
  textOp?: "contains" | "notContains" | "begins" | "ends"; text?: string;
  n?: number; pct?: boolean; color?: string; colors?: string[]; icons?: "arrows3" | "traffic3" | "symbols3" | "flags3"; f?: string;
  style?: CfStyle; stop?: boolean;
};
export type TableDef = { ref: string; style: string; header?: boolean; banded?: boolean; name?: string };
export type Group = { a: number; b: number; collapsed?: boolean };
export type SheetProtect = { hash?: string; allow?: { formatCells?: boolean; formatColumns?: boolean; formatRows?: boolean; insertRows?: boolean; insertColumns?: boolean; deleteRows?: boolean; deleteColumns?: boolean; sort?: boolean; autoFilter?: boolean } };
export type Sheet = {
  name: string;
  cells: Record<string, Cell>;
  /** ความกว้างคอลัมน์ (px) ตามเลขคอลัมน์ 0-based */
  colWidths?: Record<string, number>;
  /** ความสูงแถว (px) ตามเลขแถว 0-based */
  rowHeights?: Record<string, number>;
  /** จำนวนแถวบนที่ตรึงไว้ */
  frozen?: number;
  /** จำนวนคอลัมน์ซ้ายที่ตรึงไว้ */
  frozenCols?: number;
  /** ขนาดตารางที่แสดง (อย่างน้อยเท่าข้อมูลจริง) */
  rows?: number;
  cols?: number;
  /** ตัวกรองต่อคอลัมน์ (ซ่อนแถวที่ไม่ตรง — ไม่ลบข้อมูล) */
  filters?: Record<string, ColFilterLite>;
  /** แถวหัวของตัวกรอง (ไม่มี = ใช้แถวตรึงเป็นหัว แบบเดิม) */
  autoFilter?: { r: number; c1: number; c2: number };
  hiddenRows?: number[]; hiddenCols?: number[];
  /** ช่วงที่ผสานเซลล์ เช่น "A1:C1" */
  merges?: string[];
  hidden?: boolean; tabColor?: string; noGrid?: boolean;
  protect?: SheetProtect;
  validations?: Validation[];
  cf?: CfRule[];
  tables?: TableDef[];
  rowGroups?: Group[]; colGroups?: Group[];
  /** ชนิดคอลัมน์ (Lark-style) — ค่าเดิม "person" ยังอ่านได้ */
  colTypes?: Record<string, TypeDef | "person">;
  /** ชนิดช่องตามช่วง (มีก่อนชนิดคอลัมน์) */
  rangeTypes?: (TypeDef & { ref: string })[];
  charts?: ChartDef[];
  views?: SavedView[];
  print?: PrintSetup;
  zoom?: number;
};
export type NamedRange = { name: string; ref: string; note?: string };
export type Workbook = { sheets: Sheet[]; names?: NamedRange[]; protect?: { structure: boolean; hash?: string } };

/** ขีดจำกัดชีต — cells = เพดานทางเทคนิค (ตัวทำความสะอาดปฏิเสธเกินนี้เสมอ · เพดานรายไฟล์/ค่าเริ่ม 200,000 ตรวจแยกที่ lib/sheets/limits)
 *  ไม่จำกัดขนาด JSON (ส่งตารางใหญ่แบบแบ่งส่ง · lib/sheets-client) · แถวสูงสุดเท่า Excel (1,048,576) เพื่อให้ดาวน์โหลด .xlsx ได้ครบ */
export const NO_LIMIT = Number.MAX_SAFE_INTEGER;
export const LIMITS = { cells: SHEET_HARD_CAP, bytes: NO_LIMIT, sheets: 50, cols: 200, rows: 1_048_576, formula: 4000, text: 32_000 };
export const NUM_FMTS: NumFmt[] = ["general", "number", "int", "percent", "thb", "date", "datetime", "time", "text"];

// ── A1 ↔ ตำแหน่ง ─────────────────────────────────────────────
export function colName(c: number): string {
  let s = "", n = c + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
export function colIndex(name: string): number {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
export const addr = (r: number, c: number) => `${colName(c)}${r + 1}`;
const ADDR = /^([A-Z]{1,3})([1-9][0-9]{0,6})$/;
export function parseAddr(a: string): { r: number; c: number } | null {
  const m = ADDR.exec(a);
  return m ? { r: Number(m[2]) - 1, c: colIndex(m[1]) } : null;
}

// ── ช่องที่เปลี่ยนตามสายการคัดลอก (ชีตใหญ่: เทียบ/คำนวณเฉพาะช่องที่แก้ แทนการไล่ทั้งชีตทุกครั้ง) ──────────
//   copyCells(เดิม) → อ็อบเจกต์ช่องใหม่ที่จำ "มาจากไหน + คีย์ที่เขียนหลังคัดลอก" (คุณสมบัติซ่อน · ไม่ติดไปกับ JSON/Object.keys)
//   ทุกการเขียนลงอ็อบเจกต์ที่ได้จาก copyCells ต้องผ่าน writeCells (lib/sheets/ops) หรือ markCell — ที่อื่นสร้างอ็อบเจกต์ใหม่เสมอ (ไม่มีสาย = เทียบทั้งชีตตามเดิม)
const DELTA = Symbol("cellsDelta");
type CellsDelta = { base: WeakRef<object> | { deref: () => object }; keys: Set<string> };
const weak = (o: object): CellsDelta["base"] => (typeof WeakRef === "function" ? new WeakRef(o) : { deref: () => o });
/** คัดลอกอ็อบเจกต์ช่อง (ตื้น) + จำที่มา — เร็วกว่า {...cells} ราว 2 เท่าเมื่อมีหลายแสนช่อง */
export function copyCells(cells: Record<string, Cell>): Record<string, Cell> {
  const n: Record<string, Cell> = {};
  for (const k in cells) n[k] = cells[k];
  Object.defineProperty(n, DELTA, { value: { base: weak(cells), keys: new Set<string>() } satisfies CellsDelta, enumerable: false });
  return n;
}
/** จดว่าเขียนคีย์นี้ (ใช้คู่กับ copyCells) */
export function markCell(cells: Record<string, Cell>, k: string): void { ((cells as unknown as Record<symbol, CellsDelta | undefined>)[DELTA])?.keys.add(k); }
/** คีย์ที่อาจต่างกันระหว่าง from → to (ตามสายการคัดลอก) · null = ไม่รู้ ต้องเทียบทั้งชีต */
export function changedKeys(from: object, to: object, maxDepth = 64): Set<string> | null {
  if (from === to) return new Set();
  const out = new Set<string>();
  let cur: object = to;
  for (let i = 0; i < maxDepth; i++) {
    const d = (cur as Record<symbol, CellsDelta | undefined>)[DELTA];
    if (!d) return null;
    for (const k of d.keys) out.add(k);
    const b = d.base.deref();
    if (!b) return null;
    if (b === from) return out;
    cur = b;
  }
  return null;
}

/** ขนาดจริงของข้อมูลในชีต (แถว/คอลัมน์สุดท้ายที่มีค่า + 1) — จำผลต่ออ็อบเจกต์ช่อง · มีสายการคัดลอก = คำนวณต่อจากเดิมเฉพาะช่องที่แก้ */
const extentCache = new WeakMap<object, { rows: number; cols: number }>();
export function extent(sh: Sheet): { rows: number; cols: number } {
  const cells = sh.cells;
  const hit = extentCache.get(cells);
  if (hit) return { ...hit };
  let out: { rows: number; cols: number } | null = null;
  const d = (cells as unknown as Record<symbol, CellsDelta | undefined>)[DELTA];
  const base = d?.base.deref(), prev = base ? extentCache.get(base) : undefined;
  if (d && prev) {
    // เพิ่ม/แก้ช่อง = ขยายได้อย่างเดียว · ลบช่องที่อยู่ขอบ = ต้องนับใหม่ทั้งชีต
    let rows = prev.rows, cols = prev.cols, edge = false;
    for (const k of d.keys) {
      const p = parseAddr(k); if (!p) continue;
      if (k in cells) { if (p.r + 1 > rows) rows = p.r + 1; if (p.c + 1 > cols) cols = p.c + 1; }
      else if (p.r + 1 >= prev.rows || p.c + 1 >= prev.cols) { edge = true; break; }
    }
    if (!edge) out = { rows, cols };
  }
  if (!out) {
    let rows = 0, cols = 0;
    for (const k of Object.keys(cells)) { const p = parseAddr(k); if (p) { if (p.r + 1 > rows) rows = p.r + 1; if (p.c + 1 > cols) cols = p.c + 1; } }
    out = { rows, cols };
  }
  extentCache.set(cells, out);
  return { ...out };
}
/** ตัดสมุดงานให้ไม่เกิน cap ช่อง — เก็บทีละแถวตามลำดับ (ชีตแรกก่อน) · ใช้ตอนนำเข้า "เปิดเฉพาะแถวแรก" (lib/sheets/limits) */
export function capWorkbook(wb: Workbook, cap: number): { wb: Workbook; cells: number; keptRows: number; totalRows: number; cols: number; truncated: boolean } {
  let budget = cap, kept = 0, total = 0, cols = 0, cells = 0, truncated = false;
  const sheets = wb.sheets.map((s) => {
    const byRow = new Map<number, string[]>();
    for (const k of Object.keys(s.cells)) { const p = parseAddr(k); if (!p) continue; const a = byRow.get(p.r); if (a) a.push(k); else byRow.set(p.r, [k]); if (p.c + 1 > cols) cols = p.c + 1; }
    const rows = [...byRow.keys()].sort((a, b) => a - b);
    total += rows.length;
    const out: Record<string, Cell> = {};
    for (const r of rows) {
      const ks = byRow.get(r)!;
      if (ks.length > budget) { truncated = true; budget = 0; break; }
      for (const k of ks) out[k] = s.cells[k];
      budget -= ks.length; cells += ks.length; kept++;
    }
    return { ...s, cells: out };
  });
  return { wb: { ...wb, sheets }, cells, keptRows: kept, totalRows: total, cols, truncated };
}
export function cellCount(wb: Workbook): number {
  return wb.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0);
}

export function blankSheet(name = "Sheet1"): Sheet {
  return { name, cells: {}, rows: 100, cols: 26, frozen: 0 };
}

/** ชื่อชีตที่ใช้ได้ (ห้ามอักขระที่ Excel ไม่รับ · ยาวไม่เกิน 31) และไม่ซ้ำกับชีตอื่น */
export function cleanSheetName(raw: string, taken: string[] = []): string {
  let base = String(raw ?? "").replace(/[\\/?*[\]:']/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "Sheet";
  const low = new Set(taken.map((t) => t.toLowerCase()));
  if (!low.has(base.toLowerCase())) return base;
  for (let i = 2; i < 1000; i++) { const n = `${base.slice(0, 27)} (${i})`; if (!low.has(n.toLowerCase())) { base = n; break; } }
  return base;
}

/** ตัวเลขจากข้อความที่ผู้ใช้พิมพ์/วาง (1,234.50 · ฿99 · 12% · -3) — คืน null ถ้าไม่ใช่ตัวเลข */
export function parseNumberText(s: string): { n: number; fmt?: NumFmt } | null {
  const t = s.trim();
  if (!t || t.length > 40) return null;
  const pct = /%$/.test(t), thb = /^฿|บาท$/.test(t);
  const core = t.replace(/^฿|บาท$|%$/g, "").replace(/,/g, "").trim();
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(core)) return null;
  // รหัสที่ขึ้นต้นด้วย 0 (เช่น 0812345678, 00123) = ข้อความ ไม่ใช่ตัวเลข
  if (/^[-+]?0\d/.test(core)) return null;
  const n = Number(core);
  if (!Number.isFinite(n)) return null;
  return pct ? { n: n / 100, fmt: "percent" } : thb ? { n, fmt: "thb" } : { n };
}

// ── วันที่ (เลขลำดับแบบ Excel: 1 = 1900-01-01, ใช้ฐาน 1899-12-30) ───────────────
const EPOCH = Date.UTC(1899, 11, 30);
export const serialFromDate = (d: Date) => (d.getTime() - EPOCH) / 86_400_000;
export const dateFromSerial = (n: number) => new Date(EPOCH + Math.round(n * 86_400_000));
export function parseDateText(s: string): number | null {
  const t = s.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(t);
  if (m) { const d = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)); return Number.isFinite(d) ? (d - EPOCH) / 86_400_000 : null; }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) { let y = +m[3]; if (y > 2400) y -= 543; const d = Date.UTC(y, +m[2] - 1, +m[1]); return Number.isFinite(d) ? (d - EPOCH) / 86_400_000 : null; }
  return null;
}

/** เวลา 13:45 · 1:30 PM · 08:15:30 → เศษของวัน (แบบ Excel) */
export function parseTimeText(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?$/.exec(s.trim());
  if (!m) return null;
  let h = +m[1]; const mi = +m[2], se = +(m[3] ?? 0);
  if (m[4]) { const pm = /pm/i.test(m[4]); if (h > 12) return null; h = (h % 12) + (pm ? 12 : 0); }
  if (h > 23 || mi > 59 || se > 59) return null;
  return (h * 3600 + mi * 60 + se) / 86400;
}
/** แปลงสิ่งที่ผู้ใช้พิมพ์ลงช่อง → Cell (สูตรขึ้นต้นด้วย "=") */
export function cellFromInput(raw: string, keepFmt?: NumFmt): Cell | null {
  if (raw === "") return null;
  if (raw.startsWith("=") && raw.length > 1) return { v: null, f: raw.slice(1).slice(0, LIMITS.formula), ...(keepFmt ? { fmt: keepFmt } : {}) };
  if (keepFmt === "text") return { v: raw.slice(0, LIMITS.text), fmt: "text" };
  if (raw.startsWith("'")) return { v: raw.slice(1).slice(0, LIMITS.text), fmt: "text" };
  const num = parseNumberText(raw);
  if (num) return { v: num.n, ...(num.fmt ? { fmt: num.fmt } : keepFmt ? { fmt: keepFmt } : {}) };
  const d = parseDateText(raw);
  if (d != null) return { v: d, fmt: /\d:\d/.test(raw) ? "datetime" : "date" };
  const tm = parseTimeText(raw);
  if (tm != null) return { v: tm, fmt: "time" };
  if (/^(true|false)$/i.test(raw)) return { v: raw.toUpperCase() === "TRUE" };
  return { v: raw.slice(0, LIMITS.text), ...(keepFmt ? { fmt: keepFmt } : {}) };
}

/** คอลัมน์ของตารางจากรายงาน — type = ชนิดที่หน้ารายงานบอก (ไม่บอก = เดาจากหัว/ค่า) */
export type TableColumn = { key: string; label: string; type?: SheetHint };
/** ตาราง (หัวคอลัมน์ + แถว) → ชีต · ใช้กับ "เปิดใน Excel ของแอป" จากทุกหน้า
 *  refs[key][i] = ข้อมูลอ้างอิงของแถว i (บิล/คน) — ref บิลจากหน้าเว็บเป็นแค่คำใบ้ เซิร์ฟเวอร์ตรวจ/ผูกใหม่ (resolveTableRefs) */
export function sheetFromTable(name: string, columns: TableColumn[], rows: Record<string, unknown>[], refs?: Record<string, unknown[]>): Sheet {
  const cells: Record<string, Cell> = {};
  const cols = columns.slice(0, LIMITS.cols);
  cols.forEach((c, ci) => { cells[addr(0, ci)] = { v: String(c.label ?? c.key).slice(0, 500) }; });
  const maxRows = Math.max(0, Math.min(rows.length, Math.floor(LIMITS.cells / Math.max(1, cols.length)) - 1, LIMITS.rows - 1));
  const colTypes: Record<string, TypeDef> = {};
  cols.forEach((c, ci) => {
    const hint: SheetHint | undefined = c.type ?? detectHint(String(c.label ?? c.key), rows.slice(0, 300).map((r) => (r ?? {})[c.key]));
    const refCol = refs?.[c.key];
    const distinct = new Set<string>();
    for (let ri = 0; ri < maxRows; ri++) {
      const raw = (rows[ri] ?? {})[c.key];
      if (raw == null || raw === "") continue;
      let cell: Cell;
      const s = typeof raw === "string" ? raw : null;
      if (hint === "url" && s != null && /^https?:\/\//i.test(s.trim())) cell = { v: s.trim().slice(0, LIMITS.text), link: s.trim().slice(0, 2000) };
      else if (hint === "bill" || hint === "person" || hint === "text") {
        const t = String(raw).trim().slice(0, LIMITS.text);
        if (!t || t === "—") { cells[addr(ri + 1, ci)] = { v: String(raw).slice(0, LIMITS.text) }; continue; }
        cell = { v: t };
        if (hint === "bill") { const r = sanitizeRef(refCol?.[ri]); if (r?.s) cell.bill = sanitizeBillRef(r); }
      } else if ((hint === "date" || hint === "datetime") && (s != null || raw instanceof Date)) {
        const p = raw instanceof Date ? (Number.isFinite(raw.getTime()) ? { v: serialFromDate(raw), time: hint === "datetime" } : null) : parseLooseDateTime(s!);
        cell = p ? { v: p.v, fmt: hint === "datetime" || p.time ? "datetime" : "date" } : { v: String(raw).slice(0, LIMITS.text) };
      } else if ((hint === "money" || hint === "number") && (typeof raw === "number" || (s != null && s.length <= 24))) {
        const n = typeof raw === "number" ? (Number.isFinite(raw) ? { n: raw } : null) : parseNumberText(s!.replace(/บาท$/, "").trim());
        cell = n ? (hint === "money" ? { v: n.n, fmt: "thb", nf: '"฿"#,##0.00' } : { v: n.n, ...(n.fmt ? { fmt: n.fmt } : {}) }) : { v: String(raw).slice(0, LIMITS.text) };
      } else if (typeof raw === "number") cell = Number.isFinite(raw) ? { v: raw } : { v: String(raw) };
      else if (typeof raw === "boolean") cell = { v: raw };
      else if (raw instanceof Date) cell = { v: serialFromDate(raw), fmt: "date" };
      else {
        const str = String(raw);
        // ค่าที่หน้าเว็บจัดรูปแล้ว (1,234.00 / ฿99) → ตัวเลข เพื่อให้สูตรใช้ได้ · ข้อความอื่นเก็บตามเดิม
        const n = str.length <= 24 ? parseNumberText(str) : null;
        const d = !n && /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(str) ? parseDateText(str) : null;
        cell = n ? { v: n.n, ...(n.fmt ? { fmt: n.fmt } : {}) } : d != null ? { v: d, fmt: str.length > 10 ? "datetime" : "date" } : { v: str.slice(0, LIMITS.text) };
      }
      if ((hint === "branch" || hint === "brand") && typeof cell.v === "string" && !/^[-—–]$/.test(cell.v.trim()) && distinct.size <= 60) distinct.add(cell.v);
      cells[addr(ri + 1, ci)] = cell;
    }
    if (hint === "url") colTypes[ci] = { t: "url" };
    else if (hint === "bill") colTypes[ci] = { t: "bill" };
    else if (hint === "person") colTypes[ci] = { t: "person" };
    else if (hint === "date" || hint === "datetime" || hint === "money") colTypes[ci] = { t: hint };
    else if (hint === "number") colTypes[ci] = { t: "number" };
    else if ((hint === "branch" || hint === "brand") && distinct.size && distinct.size <= 60) colTypes[ci] = { t: "select", opts: [...distinct].sort((a, b) => a.localeCompare(b, "th")).map((v) => ({ v: v.slice(0, 120) })) };
  });
  const widths: Record<string, number> = {};
  cols.forEach((c, ci) => { widths[ci] = Math.min(320, Math.max(({ bill: 190, person: 150, select: 150, datetime: 140, date: 100, money: 100 } as Record<string, number>)[colTypes[ci]?.t ?? ""] ?? 80, String(c.label ?? "").length * 9 + 24)); });
  return { name: cleanSheetName(name), cells, colWidths: widths, frozen: 1, rows: Math.max(100, maxRows + 21), cols: Math.max(26, Math.min(LIMITS.cols, cols.length + 2)), ...(Object.keys(colTypes).length ? { colTypes } : {}) };
}
/** ref ของคอลัมน์ (เซิร์ฟเวอร์ใช้หลังสร้างชีต) — แถว i ของตาราง = แถว i+1 ของชีต */
export const tableRefAt = (refs: Record<string, unknown[]> | undefined, key: string, i: number): TableRef | null => sanitizeRef(refs?.[key]?.[i]);

// ── ตรวจและทำความสะอาดข้อมูลที่ส่งมา (เซิร์ฟเวอร์ใช้ก่อนบันทึกทุกครั้ง) ────────────
export class SheetDataError extends Error {}
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const sStr = (x: unknown, max: number): string | undefined => (typeof x === "string" && x !== "" ? x.slice(0, max) : undefined);
const sColor = (x: unknown): string | undefined => (typeof x === "string" && /^#[0-9a-fA-F]{6}$/.test(x) ? x.toLowerCase() : undefined);
const RANGE_RE = /^\$?[A-Z]{1,3}\$?[1-9]\d{0,6}(:\$?[A-Z]{1,3}\$?[1-9]\d{0,6})?$/;
const sRange = (x: unknown): string | undefined => (typeof x === "string" && RANGE_RE.test(x.trim().toUpperCase()) ? x.trim().toUpperCase().replace(/\$/g, "") : undefined);
const sInt = (x: unknown, lo: number, hi: number): number | undefined => { const n = Number(x); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : undefined; };
const BORDER_S = ["thin", "medium", "thick", "dashed", "dotted", "double"];
function sBorder(x: unknown): BorderSide | undefined {
  if (!isObj(x) || typeof x.s !== "string" || !BORDER_S.includes(x.s)) return undefined;
  const c = sColor(x.c);
  return { s: x.s as BorderSide["s"], ...(c ? { c } : {}) };
}
/** ทำความสะอาดรูปแบบช่อง — เก็บเฉพาะคีย์ที่รู้จัก · คืน undefined ถ้าว่าง */
export function sanitizeStyle(x: unknown): CellStyle | undefined {
  if (!isObj(x)) return undefined;
  const o: CellStyle = {};
  const ff = sStr(x.ff, 60); if (ff) o.ff = ff;
  const fs = sInt(x.fs, 6, 96); if (x.fs != null && fs) o.fs = fs;
  for (const k of ["b", "i", "u", "s", "wrap", "unlocked"] as const) if (x[k] === true) o[k] = true;
  const fc = sColor(x.fc); if (fc) o.fc = fc;
  const bg = sColor(x.bg); if (bg) o.bg = bg;
  if (typeof x.ha === "string" && ["left", "center", "right", "justify"].includes(x.ha)) o.ha = x.ha as CellStyle["ha"];
  if (typeof x.va === "string" && ["top", "middle", "bottom"].includes(x.va)) o.va = x.va as CellStyle["va"];
  if (x.rot != null) { const r = sInt(x.rot, -90, 90); if (r) o.rot = r; }
  if (x.ind != null) { const r = sInt(x.ind, 0, 15); if (r) o.ind = r; }
  for (const k of ["bt", "bb", "bl", "br"] as const) { const b = sBorder(x[k]); if (b) o[k] = b; }
  return Object.keys(o).length ? o : undefined;
}
function sCfStyle(x: unknown): CfStyle | undefined {
  if (!isObj(x)) return undefined;
  const o: CfStyle = {};
  const fc = sColor(x.fc); if (fc) o.fc = fc;
  const bg = sColor(x.bg); if (bg) o.bg = bg;
  for (const k of ["b", "i", "u", "s"] as const) if (x[k] === true) o[k] = true;
  return Object.keys(o).length ? o : undefined;
}
const VOPS = ["between", "notBetween", "eq", "neq", "gt", "lt", "gte", "lte"];
function sValidation(x: unknown): Validation | undefined {
  if (!isObj(x)) return undefined;
  const ref = sRange(x.ref); if (!ref) return undefined;
  if (typeof x.type !== "string" || !["list", "whole", "decimal", "date", "time", "textLength", "custom"].includes(x.type)) return undefined;
  const v: Validation = { ref, type: x.type as Validation["type"] };
  if (typeof x.op === "string" && VOPS.includes(x.op)) v.op = x.op as ValidationOp;
  const a = sStr(x.a, LIMITS.formula); if (a) v.a = a;
  const b = sStr(x.b, LIMITS.formula); if (b) v.b = b;
  const l = sStr(x.list, 4000); if (l) v.list = l;
  if (x.blank === false) v.blank = false;
  if (x.dropdown === false) v.dropdown = false;
  if (isObj(x.prompt)) { const t = sStr(x.prompt.t, 64), m = sStr(x.prompt.m, 500); if (t || m) v.prompt = { ...(t ? { t } : {}), ...(m ? { m } : {}) }; }
  if (isObj(x.err) && typeof x.err.style === "string" && ["stop", "warning", "information"].includes(x.err.style)) { const t = sStr(x.err.t, 64), m = sStr(x.err.m, 500); v.err = { style: x.err.style as "stop", ...(t ? { t } : {}), ...(m ? { m } : {}) }; }
  return v;
}
const CF_TYPES = ["cell", "text", "blank", "noblank", "dup", "unique", "top", "bottom", "aboveAvg", "belowAvg", "bar", "scale", "icons", "formula"];
function sCf(x: unknown, i: number): CfRule | undefined {
  if (!isObj(x)) return undefined;
  const ref = sRange(x.ref); if (!ref) return undefined;
  if (typeof x.type !== "string" || !CF_TYPES.includes(x.type)) return undefined;
  const r: CfRule = { id: sStr(x.id, 40) ?? `cf${i}`, ref, type: x.type as CfType };
  if (typeof x.op === "string" && VOPS.includes(x.op)) r.op = x.op as ValidationOp;
  const a = sStr(x.a, LIMITS.formula); if (a) r.a = a;
  const b = sStr(x.b, LIMITS.formula); if (b) r.b = b;
  if (typeof x.textOp === "string" && ["contains", "notContains", "begins", "ends"].includes(x.textOp)) r.textOp = x.textOp as CfRule["textOp"];
  const t = sStr(x.text, 500); if (t) r.text = t;
  if (x.n != null) { const n = sInt(x.n, 1, 1000); if (n) r.n = n; }
  if (x.pct === true) r.pct = true;
  const c = sColor(x.color); if (c) r.color = c;
  if (Array.isArray(x.colors)) { const cs = x.colors.slice(0, 3).map(sColor).filter(Boolean) as string[]; if (cs.length >= 2) r.colors = cs; }
  if (typeof x.icons === "string" && ["arrows3", "traffic3", "symbols3", "flags3"].includes(x.icons)) r.icons = x.icons as CfRule["icons"];
  const f = sStr(x.f, LIMITS.formula); if (f) r.f = f;
  const st = sCfStyle(x.style); if (st) r.style = st;
  if (x.stop === true) r.stop = true;
  return r;
}
function sGroups(x: unknown, max: number): Group[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out: Group[] = [];
  for (const g of x.slice(0, 200)) { if (!isObj(g)) continue; const a = sInt(g.a, 0, max - 1), b = sInt(g.b, 0, max - 1); if (a == null || b == null || b < a) continue; out.push({ a, b, ...(g.collapsed === true ? { collapsed: true } : {}) }); }
  return out.length ? out : undefined;
}
const sIdx = (x: unknown, max: number): number[] | undefined => { if (!Array.isArray(x)) return undefined; const set = new Set<number>(); for (const v of x.slice(0, max)) { const n = Number(v); if (Number.isInteger(n) && n >= 0 && n < max) set.add(n); } return set.size ? [...set].sort((a, b) => a - b) : undefined; };
function sTypeDef(x: unknown): TypeDef | undefined {
  if (x === "person") return { t: "person" };
  if (!isObj(x) || typeof x.t !== "string" || !(COL_KINDS as string[]).includes(x.t)) return undefined;
  const d: TypeDef = { t: x.t as ColKind };
  if (Array.isArray(x.opts)) { const o = x.opts.slice(0, 200).filter(isObj).map((y) => ({ v: sStr(y.v, 120) ?? "", ...(sColor(y.c) ? { c: sColor(y.c) } : {}) })).filter((y) => y.v); if (o.length) d.opts = o; }
  if (x.be === true) d.be = true;
  if (typeof x.src === "string" && (LOOKUP_SRCS as string[]).includes(x.src)) d.src = x.src as LookupSrc;
  for (const k of ["many", "free", "lock", "ro", "int"] as const) if (x[k] === true) d[k] = true;
  for (const k of ["min", "max"] as const) if (typeof x[k] === "number" && Number.isFinite(x[k])) d[k] = x[k] as number;
  if (Number.isInteger(x.fill) && (x.fill as number) >= 0 && (x.fill as number) < LIMITS.cols) d.fill = x.fill as number;
  if (Array.isArray(x.base)) { const b = x.base.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < LIMITS.cols).slice(0, 4); if (b.length) d.base = b; }
  return d;
}
const sHash = (x: unknown) => (typeof x === "string" && /^[0-9a-f]{64}$/.test(x) ? x : undefined);
const ALLOW_KEYS = ["formatCells", "formatColumns", "formatRows", "insertRows", "insertColumns", "deleteRows", "deleteColumns", "sort", "autoFilter"] as const;
export const NAME_RE = /^[A-Za-z_\u0E00-\u0E7F][A-Za-z0-9_.\u0E00-\u0E7F]{0,254}$/;

export function sanitizeWorkbook(raw: unknown): { wb: Workbook; cells: number; bytes: number } {
  const src = raw && typeof raw === "object" ? (raw as { sheets?: unknown }).sheets : null;
  if (!Array.isArray(src) || !src.length) throw new SheetDataError("ไฟล์ต้องมีอย่างน้อย 1 ชีต");
  if (src.length > LIMITS.sheets) throw new SheetDataError(`มีได้ไม่เกิน ${LIMITS.sheets} ชีต`);
  const sheets: Sheet[] = [];
  let total = 0;
  for (const s0 of src) {
    const s = (s0 && typeof s0 === "object" ? s0 : {}) as Record<string, unknown>;
    const name = cleanSheetName(String(s.name ?? ""), sheets.map((x) => x.name));
    const cells: Record<string, Cell> = {};
    const rc = s.cells && typeof s.cells === "object" ? (s.cells as Record<string, unknown>) : {};
    for (const [k, c0] of Object.entries(rc)) {
      const p = parseAddr(k);
      if (!p || p.c >= LIMITS.cols || p.r >= LIMITS.rows) continue;
      if (!c0 || typeof c0 !== "object") continue;
      const c = c0 as Record<string, unknown>;
      const v = c.v;
      const cell: Cell = { v: typeof v === "number" ? (Number.isFinite(v) ? v : null) : typeof v === "boolean" ? v : typeof v === "string" ? v.slice(0, LIMITS.text) : null };
      if (typeof c.f === "string" && c.f.trim()) cell.f = c.f.slice(0, LIMITS.formula);
      if (typeof c.fmt === "string" && (NUM_FMTS as string[]).includes(c.fmt) && c.fmt !== "general") cell.fmt = c.fmt as NumFmt;
      if (typeof c.nf === "string" && c.nf.trim() && c.nf !== "General") cell.nf = c.nf.slice(0, 200);
      const st = sanitizeStyle(c.st); if (st) cell.st = st;
      if (Array.isArray(c.ppl)) {
        const ppl = c.ppl.slice(0, 20).filter(isObj).map((x) => ({ k: sStr(x.k, 200) ?? "", n: sStr(x.n, 120) ?? "", ...(typeof x.a === "string" && /^https?:\/\//.test(x.a) ? { a: x.a.slice(0, 500) } : {}) })).filter((x) => x.k && x.n);
        if (ppl.length) { cell.ppl = ppl; cell.v = peopleText(ppl); delete cell.f; }
      }
      const note = sStr(c.note, 2000); if (note) cell.note = note;
      if (typeof c.link === "string" && /^(https?:\/\/|mailto:|tel:)/i.test(c.link.trim())) cell.link = c.link.trim().slice(0, 2000);
      if (c.ex === true) cell.ex = true;
      if (c.bill && typeof cell.v === "string" && cell.v) { const br = sanitizeBillRef(c.bill); if (br) cell.bill = br; }
      if (cell.v === null && !cell.f && !cell.fmt && !cell.nf && !cell.st && !cell.note) continue;
      cells[k] = cell;
      if (++total > LIMITS.cells) throw new SheetDataError(`ข้อมูลเกิน ${LIMITS.cells.toLocaleString()} ช่อง (เพดานสูงสุดของชีตในแอป) — กรองให้แคบลงหรือแบ่งเป็นหลายไฟล์`);
    }
    const sheet: Sheet = { name, cells };
    if (s.colWidths && typeof s.colWidths === "object") {
      const w: Record<string, number> = {};
      for (const [k, v] of Object.entries(s.colWidths as Record<string, unknown>)) { const i = Number(k), n = Number(v); if (Number.isInteger(i) && i >= 0 && i < LIMITS.cols && Number.isFinite(n)) w[i] = Math.max(30, Math.min(800, Math.round(n))); }
      sheet.colWidths = w;
    }
    if (isObj(s.rowHeights)) {
      const h: Record<string, number> = {};
      for (const [k, v] of Object.entries(s.rowHeights).slice(0, 20_000)) { const i = Number(k), n = Number(v); if (Number.isInteger(i) && i >= 0 && i < LIMITS.rows && Number.isFinite(n)) h[i] = Math.max(8, Math.min(400, Math.round(n))); }
      if (Object.keys(h).length) sheet.rowHeights = h;
    }
    const fr = sInt(s.frozen, 0, 50); if (fr) sheet.frozen = fr;
    const fc = sInt(s.frozenCols, 0, 20); if (fc) sheet.frozenCols = fc;
    const ex = extent(sheet);
    const rr = Number(s.rows), cc = Number(s.cols);
    sheet.rows = Math.min(LIMITS.rows, Math.max(ex.rows, Number.isFinite(rr) ? Math.floor(rr) : 0, 50));
    sheet.cols = Math.min(LIMITS.cols, Math.max(ex.cols, Number.isFinite(cc) ? Math.floor(cc) : 0, 10));
    if (s.filters && typeof s.filters === "object") {
      const f: Record<string, ColFilterLite> = {};
      for (const [k, v] of Object.entries(s.filters as Record<string, unknown>).slice(0, LIMITS.cols)) {
        if (!/^\d{1,3}$/.test(k) || !v || typeof v !== "object") continue;
        const o = v as Record<string, unknown>;
        const x: ColFilterLite = {};
        if (Array.isArray(o.values)) x.values = o.values.slice(0, 5000).map((y) => String(y).slice(0, 200));
        if (typeof o.op === "string") x.op = o.op.slice(0, 12);
        if (typeof o.a === "string") x.a = o.a.slice(0, 200);
        if (typeof o.b === "string") x.b = o.b.slice(0, 200);
        if (typeof o.color === "string" && (o.color === "none" || sColor(o.color))) { x.color = o.color.toLowerCase(); x.ck = o.ck === "fc" ? "fc" : "bg"; }
        if (x.values || x.op || x.color) f[k] = x;
      }
      if (Object.keys(f).length) sheet.filters = f;
    }
    if (isObj(s.autoFilter)) { const r = sInt(s.autoFilter.r, 0, LIMITS.rows - 1), c1 = sInt(s.autoFilter.c1, 0, LIMITS.cols - 1), c2 = sInt(s.autoFilter.c2, 0, LIMITS.cols - 1); if (r != null && c1 != null && c2 != null && c2 >= c1) sheet.autoFilter = { r, c1, c2 }; }
    const hr = sIdx(s.hiddenRows, LIMITS.rows); if (hr) sheet.hiddenRows = hr;
    const hc = sIdx(s.hiddenCols, LIMITS.cols); if (hc) sheet.hiddenCols = hc;
    if (Array.isArray(s.merges)) { const m = s.merges.slice(0, 5000).map(sRange).filter((x): x is string => !!x && x.includes(":")); if (m.length) sheet.merges = m; }
    if (s.hidden === true) sheet.hidden = true;
    if (s.noGrid === true) sheet.noGrid = true;
    const tc = sColor(s.tabColor); if (tc) sheet.tabColor = tc;
    if (isObj(s.protect)) {
      const p: SheetProtect = {}; const h = sHash(s.protect.hash); if (h) p.hash = h;
      if (isObj(s.protect.allow)) { const al: NonNullable<SheetProtect["allow"]> = {}; for (const k of ALLOW_KEYS) if (s.protect.allow[k] === true) al[k] = true; if (Object.keys(al).length) p.allow = al; }
      sheet.protect = p;
    }
    if (Array.isArray(s.validations)) { const v = s.validations.slice(0, 500).map(sValidation).filter((x): x is Validation => !!x); if (v.length) sheet.validations = v; }
    if (Array.isArray(s.cf)) { const v = s.cf.slice(0, 200).map(sCf).filter((x): x is CfRule => !!x); if (v.length) sheet.cf = v; }
    if (Array.isArray(s.tables)) {
      const t: TableDef[] = [];
      for (const x of s.tables.slice(0, 50)) { if (!isObj(x)) continue; const ref = sRange(x.ref); if (!ref) continue; t.push({ ref, style: sStr(x.style, 30) ?? "blue", ...(x.header === false ? { header: false } : {}), ...(x.banded === false ? { banded: false } : {}), ...(sStr(x.name, 60) ? { name: sStr(x.name, 60) } : {}) }); }
      if (t.length) sheet.tables = t;
    }
    if (isObj(s.colTypes)) { const ct: Record<string, TypeDef> = {}; for (const [k, v] of Object.entries(s.colTypes).slice(0, LIMITS.cols)) { const d = sTypeDef(v); if (/^\d{1,3}$/.test(k) && Number(k) < LIMITS.cols && d) ct[k] = d; } if (Object.keys(ct).length) sheet.colTypes = ct; }
    if (Array.isArray(s.rangeTypes)) { const rt = s.rangeTypes.slice(0, 200).map((x) => { const d = sTypeDef(x); const ref = isObj(x) ? sRange(x.ref) : undefined; return d && ref ? { ...d, ref } : null; }).filter((x): x is TypeDef & { ref: string } => !!x); if (rt.length) sheet.rangeTypes = rt; }
    if (Array.isArray(s.charts)) { const ch: ChartDef[] = []; for (const x of s.charts.slice(0, 30)) { if (!isObj(x)) continue; const ref = sRange(x.ref); if (!ref || !["bar", "line", "pie"].includes(String(x.type))) continue; ch.push({ id: sStr(x.id, 40) ?? `ch${ch.length}`, ref, type: x.type as ChartDef["type"], ...(sStr(x.title, 120) ? { title: sStr(x.title, 120) } : {}), r: sInt(x.r, 0, LIMITS.rows - 1) ?? 0, c: sInt(x.c, 0, LIMITS.cols - 1) ?? 0, w: sInt(x.w, 160, 1200) ?? 420, h: sInt(x.h, 120, 900) ?? 260 }); } if (ch.length) sheet.charts = ch; }
    if (Array.isArray(s.views)) { const vs: SavedView[] = []; for (const x of s.views.slice(0, 30)) { if (!isObj(x)) continue; const name = sStr(x.name, 60); if (!name) continue; const v: SavedView = { name }; const hr2 = sIdx(x.hiddenRows, LIMITS.rows); if (hr2) v.hiddenRows = hr2; const hc2 = sIdx(x.hiddenCols, LIMITS.cols); if (hc2) v.hiddenCols = hc2; const z = sInt(x.zoom, 50, 200); if (x.zoom != null && z) v.zoom = z; const f1 = sInt(x.frozen, 0, 50); if (f1) v.frozen = f1; const f2 = sInt(x.frozenCols, 0, 20); if (f2) v.frozenCols = f2; if (isObj(x.filters)) v.filters = JSON.parse(JSON.stringify(x.filters).slice(0, 50_000)) as Record<string, ColFilterLite>; vs.push(v); } if (vs.length) sheet.views = vs; }
    if (isObj(s.print)) { const pr: PrintSetup = {}; const a = sRange(s.print.area); if (a) pr.area = a; const t = sInt(s.print.titles, 0, 20); if (t) pr.titles = t; if (s.print.landscape === true) pr.landscape = true; if (s.print.fitWidth === true) pr.fitWidth = true; if (Object.keys(pr).length) sheet.print = pr; }
    if (s.zoom != null) { const z = sInt(s.zoom, 50, 200); if (z && z !== 100) sheet.zoom = z; }
    const rg = sGroups(s.rowGroups, LIMITS.rows); if (rg) sheet.rowGroups = rg;
    const cg = sGroups(s.colGroups, LIMITS.cols); if (cg) sheet.colGroups = cg;
    sheets.push(sheet);
  }
  const wb: Workbook = { sheets };
  const r0 = raw as Record<string, unknown>;
  if (Array.isArray(r0.names)) {
    const seen = new Set<string>(); const names: NamedRange[] = [];
    for (const x of r0.names.slice(0, 500)) {
      if (!isObj(x) || typeof x.name !== "string" || !NAME_RE.test(x.name) || /^[A-Za-z]{1,3}\d+$/.test(x.name) || seen.has(x.name.toLowerCase())) continue;
      const ref = sStr(x.ref, 1000); if (!ref) continue;
      seen.add(x.name.toLowerCase());
      names.push({ name: x.name, ref, ...(sStr(x.note, 200) ? { note: sStr(x.note, 200) } : {}) });
    }
    if (names.length) wb.names = names;
  }
  if (isObj(r0.protect) && r0.protect.structure === true) { const h = sHash(r0.protect.hash); wb.protect = { structure: true, ...(h ? { hash: h } : {}) }; }
  // ไม่จำกัดขนาด (NO_LIMIT) = ไม่ต้องนับไบต์ทั้งไฟล์ (ชีตใหญ่ใช้เวลาหลายร้อย ms)
  const bytes = LIMITS.bytes >= NO_LIMIT ? -1 : new TextEncoder().encode(JSON.stringify(wb)).length;
  if (bytes > LIMITS.bytes) throw new SheetDataError("ไฟล์ใหญ่เกินกำหนด — แบ่งเป็นหลายไฟล์");
  return { wb, cells: total, bytes };
}

/** ชื่อคนในช่อง → ข้อความ (ใช้กับสูตร/กรอง/เรียง/ส่งออก/ประวัติ) */
export const peopleText = (ppl: Person[]) => ppl.map((p) => p.n).join(", ");
/** "A1:C5" → สี่เหลี่ยม (0-based) · ช่องเดียว "B2" ก็ได้ */
export function parseRange(ref: string): { r1: number; c1: number; r2: number; c2: number } | null {
  const [a, b] = ref.replace(/\$/g, "").toUpperCase().split(":");
  const p = parseAddr(a), q = b ? parseAddr(b) : p;
  if (!p || !q) return null;
  return { r1: Math.min(p.r, q.r), c1: Math.min(p.c, q.c), r2: Math.max(p.r, q.r), c2: Math.max(p.c, q.c) };
}
export function rangeText(r: { r1: number; c1: number; r2: number; c2: number }): string {
  return r.r1 === r.r2 && r.c1 === r.c2 ? addr(r.r1, r.c1) : `${addr(r.r1, r.c1)}:${addr(r.r2, r.c2)}`;
}
