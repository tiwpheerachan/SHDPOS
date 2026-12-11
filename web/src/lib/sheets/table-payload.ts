// =====================================================================
// "เปิดใน Excel ของแอป" — ข้อมูลตารางจากรายงาน → ชีต (ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์ · ไม่มี import ฝั่งเดียว)
//   ทางเดียวของข้อมูล (single source of truth):
//     หน้าเว็บ  tableFromExcel (lib/export — ค่าเดียวกับไฟล์ดาวน์โหลด) → TablePayload (แถวเป็นอาร์เรย์ · gzip)
//     ทั้งสองฝั่ง decodeTable → sheetFromTable (ฟังก์ชันเดียวกัน) → ชีต
//     เซิร์ฟเวอร์ resolveTableRefs → RefLinks (เลขบิล/คนที่ผูกได้) → applyRefLinks → sanitizeWorkbook → บันทึก + wbHash
//     หน้าเว็บ  applyRefLinks(links เดียวกัน) → sanitizeWorkbook → wbHash ต้องตรงกับเซิร์ฟเวอร์ ไม่ตรง = โหลดจากเซิร์ฟเวอร์แทน
//   รูปแบบเดิม (rows เป็นอ็อบเจกต์) ยังรับได้ — decodeTable แปลงให้เหมือนกัน
// =====================================================================
import { LIMITS, parseAddr, type Person, type Sheet, type TableColumn, type Workbook } from "./model";
import { SHEET_HINTS, sanitizeRef, type BillRef, type SheetHint, type TableRef } from "./table-types";

/** แถวข้อมูลสูงสุด (ไม่รวมหัวตาราง) ที่ชีตรับได้เมื่อมี n คอลัมน์ ภายใต้เพดาน cap ช่อง (ค่าเริ่ม = เพดานทางเทคนิค · ไฟล์ทั่วไปส่ง SHEET_CELL_CAP — lib/sheets/limits) · ไม่เกินแถวสูงสุดของ Excel */
export const tableMaxRows = (ncols: number, cap: number = LIMITS.cells) => Math.max(1, Math.min(Math.floor(Math.min(cap, LIMITS.cells) / Math.max(1, ncols)) - 1, LIMITS.rows - 1));

/** ค่าในช่องที่ส่งได้ (วันที่ → YYYY-MM-DD · อาร์เรย์ → คั่นจุลภาค · อ็อบเจกต์ → JSON) */
export function plainCell(v: unknown): string | number | boolean | null {
  if (v == null) return null;
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.toISOString().slice(0, 10) : null;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") return v;
  if (Array.isArray(v)) return v.map((x) => String(x ?? "")).join(", ");
  if (typeof v === "object") { try { return JSON.stringify(v); } catch { return String(v); } }
  return String(v);
}

/** v:2 — rows[i][j] = ค่าของคอลัมน์ j · refs[key][i] = ข้อมูลอ้างอิงของแถว i */
export type TablePayload = { v: 2; columns: TableColumn[]; rows: (string | number | boolean | null)[][]; refs?: Record<string, (TableRef | null)[]> };

/** คอลัมน์ที่ใช้ได้ (มีคีย์ · ไม่เกิน 200 · ชนิดที่รู้จัก) · dedupe: คีย์ซ้ำได้รับคีย์ใหม่ (key~2) เพื่อให้แต่ละคอลัมน์มีค่าของตัวเองเหมือนไฟล์ดาวน์โหลด (v2 — แถวเป็นอาร์เรย์) */
export function cleanColumns(src: unknown[], dedupe = true): TableColumn[] {
  const seen = new Set<string>();
  const out: TableColumn[] = [];
  for (const x of src) {
    if (out.length >= LIMITS.cols) break;
    const o = (x ?? {}) as Record<string, unknown>;
    let key = String(o.key ?? "");
    if (!key) continue;
    if (dedupe && seen.has(key)) { let n = 2; while (seen.has(`${key}~${n}`)) n++; key = `${key}~${n}`; }
    seen.add(key);
    out.push({ key, label: String(o.label ?? o.key ?? ""), ...((SHEET_HINTS as unknown[]).includes(o.type) ? { type: o.type as SheetHint } : {}) });
  }
  return out;
}

/** ข้อมูลที่ส่งมา (v2 หรือแบบเดิม) → คอลัมน์ + แถว (อ็อบเจกต์ตามคีย์) + refs — ใช้ก่อน sheetFromTable ทั้งสองฝั่ง */
export function decodeTable(b: Record<string, unknown>): { cols: TableColumn[]; rows: Record<string, unknown>[]; refs: Record<string, unknown[]>; total: number } {
  const cols = Array.isArray(b.columns) ? cleanColumns(b.columns as unknown[], b.v === 2) : [];
  let rows: Record<string, unknown>[];
  if (b.v === 2 && Array.isArray(b.rows)) {
    rows = [];
    for (const a of b.rows as unknown[]) {
      if (!Array.isArray(a)) continue;
      const o: Record<string, unknown> = {};
      for (let j = 0; j < cols.length; j++) o[cols[j].key] = a[j];
      rows.push(o);
    }
  } else rows = Array.isArray(b.rows) ? (b.rows as Record<string, unknown>[]).filter((r) => r && typeof r === "object") : [];
  // ข้อมูลอ้างอิงต่อคอลัมน์ (บิล/คน) — ใช้จับคู่แล้วทิ้ง · จำกัดขนาด
  const refs: Record<string, unknown[]> = {};
  if (b.refs && typeof b.refs === "object" && !Array.isArray(b.refs)) for (const [k, v] of Object.entries(b.refs as Record<string, unknown>).slice(0, 20)) if (Array.isArray(v) && cols.some((c) => c.key === k)) refs[k] = v.slice(0, rows.length);
  const total = typeof b.total === "number" && Number.isFinite(b.total) ? Math.max(rows.length, Math.floor(b.total)) : rows.length;
  return { cols, rows, refs, total };
}

// ── ผลการผูกเลขบิล/คน (เซิร์ฟเวอร์คำนวณ · ทั้งสองฝั่งใช้ applyRefLinks ตัวเดียวกัน) ──
/** billCols = คอลัมน์ชนิดเลขบิล (ล้าง ref เดิมทั้งคอลัมน์ก่อน) · bills = [ช่อง, ref ที่ตรวจแล้ว] · people = [ช่อง, คน] */
export type RefLinks = { billCols: number[]; bills: [string, BillRef][]; people: [string, Person][] };

export function applyRefLinks(sheet: Sheet, links: RefLinks): void {
  if (links.billCols.length) {
    const cols = new Set(links.billCols);
    for (const [a, c] of Object.entries(sheet.cells)) {
      if (!c.bill) continue;
      const p = parseAddr(a);
      if (p && p.r > 0 && cols.has(p.c)) delete c.bill;
    }
  }
  for (const [a, ref] of links.bills) { const c = sheet.cells[a]; if (c) c.bill = ref; }
  for (const [a, person] of links.people) { const c = sheet.cells[a]; if (c) sheet.cells[a] = { ...c, v: person.n, ppl: [person] }; }
}

/** ลายนิ้วมือข้อมูลทั้งไฟล์ (cyrb53 ของ JSON) — เทียบชีตในเครื่องกับที่เซิร์ฟเวอร์บันทึก */
export function wbHash(wb: Workbook): string {
  const s = JSON.stringify(wb);
  let h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${s.length.toString(36)}-${(h2 >>> 0).toString(36)}${(h1 >>> 0).toString(36)}`;
}

/** ref ต่อแถวของคอลัมน์ (ทำความสะอาดแล้ว) — ไม่มี ref เลย = undefined */
export function cleanRefColumn(src: (TableRef | null | undefined)[] | undefined, n: number): (TableRef | null)[] | undefined {
  if (!src?.some(Boolean)) return undefined;
  const out: (TableRef | null)[] = new Array(n);
  for (let i = 0; i < n; i++) out[i] = sanitizeRef(src[i]);
  return out;
}

// ── แบ่งส่งตารางใหญ่ (ไม่ติดเพดานขนาดคำขอของเครือข่าย/เซิร์ฟเวอร์) ──
//   ตารางเล็ก (JSON ไม่เกิน partBytes) = ส่วนเดียว (ส่งแบบเดิมทุกอย่าง) · ใหญ่ = แบ่งตามแถว ส่วนละไม่เกิน ~partBytes
//   เซิร์ฟเวอร์ต่อแถว/refs ทุกส่วนตามลำดับก่อนสร้างชีต (ผลเท่ากับส่งก้อนเดียว)
export const UPLOAD_PART_BYTES = 6 * 1024 * 1024;
export function splitTablePayload(p: TablePayload, partBytes = UPLOAD_PART_BYTES): { payload: TablePayload }[] {
  const n = p.rows.length;
  if (n < 2) return [{ payload: p }];
  // ประมาณขนาดจากตัวอย่างแถว (ไม่แปลงทั้งก้อน)
  const step = Math.max(1, Math.floor(n / 200));
  let sample = 0, k = 0;
  for (let i = 0; i < n; i += step) { sample += JSON.stringify(p.rows[i]).length + 1; k++; }
  const perRow = sample / k + (p.refs ? 40 * Object.keys(p.refs).length : 0);
  if (perRow * n <= partBytes) return [{ payload: p }];
  const size = Math.max(1, Math.floor(partBytes / perRow));
  const out: { payload: TablePayload }[] = [];
  for (let a = 0; a < n; a += size) {
    const refs = p.refs ? Object.fromEntries(Object.entries(p.refs).map(([key, v]) => [key, v.slice(a, a + size)])) : undefined;
    out.push({ payload: { v: 2, columns: p.columns, rows: p.rows.slice(a, a + size), ...(refs ? { refs } : {}) } });
  }
  return out;
}
