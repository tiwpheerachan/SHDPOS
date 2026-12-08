// =====================================================================
// ชีตงาน — ตัวกรองแถว (pure · ใช้ทั้งตัวแก้และฟังก์ชัน SUBTOTAL)
//   แถวหัวตัวกรอง = sheet.autoFilter.r (ถ้ามี) ไม่อย่างนั้น = แถวตรึงสุดท้าย (แบบเดิม)
//   ตัวกรองต่อคอลัมน์: ค่าที่ติ๊ก · เงื่อนไข (ข้อความ/ตัวเลข/วันที่) · สีพื้น/สีอักษรของช่อง
// =====================================================================
import { addr, extent, parseAddr, type ColFilterLite, type Sheet } from "./model";
import type { Engine } from "./formula";
import { FErr } from "./formula";
import { formatValue } from "./formula";

export type ColType = "text" | "number" | "date";
export const BLANK = "(ว่าง)";
const num = (s: string) => Number(String(s).replace(/[,\s฿%]/g, ""));

/** แถวแรกของข้อมูลที่กรองได้ */
export function filterStart(sh: Sheet): number {
  return sh.autoFilter ? sh.autoFilter.r + 1 : Math.max(0, sh.frozen ?? 0);
}
/** ค่าสำหรับกรอง: ตัวเลขดิบ · วันที่ YYYY-MM-DD */
export function filterText(eng: Engine, si: number, r: number, c: number): string {
  const sh = eng.wb.sheets[si];
  const v = eng.value(si, r, c), f = sh.cells[addr(r, c)]?.fmt;
  if (v instanceof FErr) return v.code;
  if (typeof v === "number" && (f === "date" || f === "datetime")) return formatValue(v, "date");
  if (typeof v === "number") return String(v);
  return formatValue(v);
}
export function colTypeOf(sh: Sheet, c: number, from: number): ColType {
  let n = 0, t = 0, d = 0;
  for (const [k, cell] of Object.entries(sh.cells)) { const p = parseAddr(k)!; if (p.c !== c || p.r < from) continue; if (cell.fmt === "date" || cell.fmt === "datetime") d++; else if (typeof cell.v === "number" || cell.f) n++; else if (cell.v != null) t++; }
  return d > n && d > t ? "date" : n > t ? "number" : "text";
}
/** เหมือน matchCol ของ xgrid + กรองตามสี */
export function matchFilter(text: string, f: ColFilterLite, type: ColType, color?: { bg?: string; fc?: string }): boolean {
  if (f.color) {
    const have = (f.ck === "fc" ? color?.fc : color?.bg) ?? "none";
    if (have.toLowerCase() !== f.color) return false;
  }
  const t = (text ?? "").trim();
  if (f.values && !f.values.includes(t === "" ? BLANK : t)) return false;
  if (!f.op) return true;
  if (f.op === "empty") return t === "";
  if (f.op === "notempty") return t !== "";
  const a = f.a ?? "", b = f.b ?? "";
  if (type === "number") {
    if (t === "") return false;
    const x = num(t), A = num(a), B = num(b);
    switch (f.op) { case "eq": return x === A; case "neq": return x !== A; case "gt": return x > A; case "gte": return x >= A; case "lt": return x < A; case "lte": return x <= A; case "between": return x >= Math.min(A, B) && x <= Math.max(A, B); default: break; }
  }
  if (type === "date" && ["gt", "gte", "lt", "lte", "between", "eq", "neq"].includes(f.op)) {
    if (t === "") return false;
    switch (f.op) { case "eq": return t === a; case "neq": return t !== a; case "gt": return t > a; case "gte": return t >= a; case "lt": return t < a; case "lte": return t <= a; case "between": return t >= (a < b ? a : b) && t <= (a < b ? b : a); default: break; }
  }
  const x = t.toLowerCase(), y = a.toLowerCase();
  switch (f.op) {
    case "contains": return x.includes(y); case "ncontains": return !x.includes(y); case "eq": return x === y; case "neq": return x !== y;
    case "starts": return x.startsWith(y); case "ends": return x.endsWith(y); default: return true;
  }
}
/** แถวที่ถูกตัวกรองซ่อน (ไม่รวมแถวที่ผู้ใช้ซ่อนเอง) */
export function filteredOutRows(eng: Engine, si: number): Set<number> {
  const sh = eng.wb.sheets[si];
  const out = new Set<number>();
  const fs = sh?.filters;
  if (!fs || !Object.keys(fs).length) return out;
  const from = filterStart(sh), to = extent(sh).rows - 1;
  const keys = Object.keys(fs);
  const types = Object.fromEntries(keys.map((k) => [k, colTypeOf(sh, Number(k), from)]));
  for (let r = from; r <= to; r++) {
    for (const k of keys) {
      const c = Number(k), st = sh.cells[addr(r, c)]?.st;
      if (!matchFilter(filterText(eng, si, r, c), fs[k], types[k], { bg: st?.bg, fc: st?.fc })) { out.add(r); break; }
    }
  }
  return out;
}
/** แถวที่ซ่อนด้วยมือ + กลุ่มที่ยุบไว้ */
export function manualHiddenRows(sh: Sheet): Set<number> {
  const s = new Set<number>(sh.hiddenRows ?? []);
  for (const g of sh.rowGroups ?? []) if (g.collapsed) for (let r = g.a; r <= g.b; r++) s.add(r);
  return s;
}
export function manualHiddenCols(sh: Sheet): Set<number> {
  const s = new Set<number>(sh.hiddenCols ?? []);
  for (const g of sh.colGroups ?? []) if (g.collapsed) for (let c = g.a; c <= g.b; c++) s.add(c);
  return s;
}
