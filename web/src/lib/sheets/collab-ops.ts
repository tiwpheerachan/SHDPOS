// =====================================================================
// ชีตงาน — แก้พร้อมกันหลายคน: คำสั่งแก้ (op) + ใช้กับสมุดงาน + แปลงตำแหน่ง + ตัวรวมฝั่งเซิร์ฟเวอร์ + สถานะฝั่งลูกข่าย (pure ทั้งหมด)
//
//   หลักการ (ศูนย์กลางที่เซิร์ฟเวอร์ — ไม่ไว้ใจข้อมูลจากลูกข่าย):
//   • ทุกการแก้ = ชุดคำสั่ง (batch) ส่งพร้อม base_seq (seq ล่าสุดที่ลูกข่ายรวมแล้ว)
//   • เซิร์ฟเวอร์แปลงตำแหน่งชุดนั้นผ่านทุกชุดที่เกิดหลัง base_seq (แทรก/ลบแถว-คอลัมน์ · เปลี่ยนชื่อ/ลบชีต) → ใช้กับข้อมูลล่าสุด → ให้ seq ถัดไป
//   • ช่องเดียวกันแก้พร้อมกัน = คนที่ถึงเซิร์ฟเวอร์ทีหลังชนะ (last-writer-wins) + รายงาน "ชน" ให้ผู้ส่ง (ค่าเดิมที่เห็น ≠ ค่าปัจจุบัน)
//   • ลูกข่ายทุกคนใช้ชุดคำสั่ง "หลังแปลงแล้ว" ตามลำดับ seq เดียวกัน ด้วยฟังก์ชันเดียวกัน → ข้อมูลตรงกันทุกเครื่อง
//   • คำสั่งโครงสร้าง (แทรก/ลบแถว-คอลัมน์ · เพิ่ม/ลบ/เปลี่ยนชื่อ/ย้ายชีต) ส่งทีละชุดเดี่ยว และ "ไม่แสดงล่วงหน้า"
//     — แสดงเมื่อเซิร์ฟเวอร์ยืนยัน (≈ 1 รอบเครือข่าย) แล้วการแก้ที่ยังค้างส่งจะถูกแปลงตำแหน่งตาม → ไม่ต้องล็อก ไม่ต้องรอคนอื่น
//     (การแก้ช่อง/คุณสมบัติชีตแสดงทันที เพราะไม่เลื่อนตำแหน่งของใคร)
// =====================================================================
import { LIMITS, addr, changedKeys, cleanSheetName, copyCells, extent, parseAddr, sanitizeWorkbook, type Cell, type Sheet, type Workbook } from "./model";
import { deleteSheet, grownSheet, moveSheet, renameSheet, setCells, setSheetProps, shiftStructure, writeCells } from "./ops";
import { renameSheetRefs, structuralShift } from "./formula";

// ── ชนิดคำสั่ง ─────────────────────────────────────────────
/** เขียน/ลบช่อง · b = ค่าที่ผู้แก้เห็นก่อนแก้ (ใช้ตรวจ "ชน" — ไม่ส่ง = ไม่ตรวจ) */
export type CellOp = { t: "cell"; s: string; a: string; v: Cell | null; b?: Cell | null };
/** แทรก (n>0) / ลบ (n<0) แถวหรือคอลัมน์ที่ตำแหน่ง at (0-based) */
export type AxisOp = { t: "rows" | "cols"; s: string; at: number; n: number };
export type SheetAddOp = { t: "sheet_add"; name: string; sheet?: Sheet; at?: number };
export type SheetDelOp = { t: "sheet_del"; name: string };
export type SheetRenameOp = { t: "sheet_rename"; from: string; to: string };
export type SheetMoveOp = { t: "sheet_move"; name: string; to: number };
/** คุณสมบัติชีต 1 คีย์ (ความกว้างคอลัมน์ ผสานเซลล์ ตัวกรอง ตรวจข้อมูล ฯลฯ — ไม่ใช่ cells/name) · v = undefined → ลบคีย์ */
export type PropsOp = { t: "props"; s: string; k: string; v?: unknown };
/** คุณสมบัติสมุดงาน (ชื่อช่วง · ป้องกันโครงสร้าง) */
export type WbOp = { t: "wb"; k: "names" | "protect"; v?: unknown };
export type Op = CellOp | AxisOp | SheetAddOp | SheetDelOp | SheetRenameOp | SheetMoveOp | PropsOp | WbOp;

export const STRUCTURAL = new Set<Op["t"]>(["rows", "cols", "sheet_add", "sheet_del", "sheet_rename", "sheet_move"]);
export const isStructural = (op: Op) => STRUCTURAL.has(op.t);
/** แทรก/ลบแถว-คอลัมน์ — เลื่อนพิกัดช่อง (คำสั่งระดับชีต เพิ่ม/ลบ/เปลี่ยนชื่อ/ย้าย ไม่เลื่อนพิกัด) */
export const isAxis = (op: Op) => op.t === "rows" || op.t === "cols";
const PROP_SKIP = new Set(["name", "cells"]);

/** รายการที่ชน/ถูกตัด — แจ้งผู้ส่ง (และเก็บใน op-log) */
export type CollabConflict =
  | { kind: "cell"; s: string; a: string; yours: Cell | null; theirs: Cell | null; by?: string | null }
  | { kind: "dropped"; op: Op; reason: "row_deleted" | "col_deleted" | "sheet_deleted" | "range_deleted" | "sheet_missing" }
  | { kind: "rejected"; op: Op; reason: string };

/** 1 รายการใน op-log (ตามที่เซิร์ฟเวอร์ใช้จริง) */
export type LogEntry = { seq: number; client_id: string; batch_id: string; ops: Op[]; by_name?: string | null; version?: number; kind?: "edit" | "structural" | "ai"; resync?: boolean; at?: string };

// ── ตัวช่วย ────────────────────────────────────────────────
export function stableJson(x: unknown): string {
  if (x === undefined) return "u";
  if (x === null || typeof x !== "object") return JSON.stringify(x);
  if (Array.isArray(x)) return `[${x.map(stableJson).join(",")}]`;
  const o = x as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stableJson(o[k])}`).join(",")}}`;
}
export const sameCell = (a: Cell | null | undefined, b: Cell | null | undefined) => stableJson(a ?? null) === stableJson(b ?? null);
export function sheetIndex(wb: Workbook, name: string): number {
  const i = wb.sheets.findIndex((s) => s.name === name);
  if (i >= 0) return i;
  const low = name.toLowerCase();
  return wb.sheets.findIndex((s) => s.name.toLowerCase() === low);
}
const clone = <T,>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const opSheet = (op: Op): string | null => ("s" in op ? op.s : null);

// ── ใช้คำสั่งกับสมุดงาน (deterministic — ทุกเครื่องได้ผลเท่ากัน) ────────
export function applyOp(wb: Workbook, op: Op): Workbook {
  switch (op.t) {
    case "cell": {
      const si = sheetIndex(wb, op.s);
      if (si < 0 || !parseAddr(op.a)) return wb;
      return setCells(wb, si, { [op.a]: op.v ? clone(op.v) : null });
    }
    case "rows": case "cols": {
      const si = sheetIndex(wb, op.s);
      if (si < 0 || !op.n) return wb;
      return shiftStructure(wb, si, op.t === "rows" ? "row" : "col", op.at, op.n);
    }
    case "props": {
      const si = sheetIndex(wb, op.s);
      if (si < 0 || PROP_SKIP.has(op.k)) return wb;
      return setSheetProps(wb, si, { [op.k]: clone(op.v) } as Partial<Sheet>);
    }
    case "wb": {
      const o: Workbook = { ...wb };
      if (op.v === undefined) delete (o as Record<string, unknown>)[op.k]; else (o as Record<string, unknown>)[op.k] = clone(op.v);
      return o;
    }
    case "sheet_add": {
      if (wb.sheets.length >= LIMITS.sheets) return wb;
      const name = cleanSheetName(op.name, wb.sheets.map((s) => s.name));
      const sh: Sheet = op.sheet ? { ...clone(op.sheet), name } : { name, cells: {}, rows: 100, cols: 26, frozen: 0 };
      const sheets = [...wb.sheets];
      const at = op.at == null ? sheets.length : Math.max(0, Math.min(sheets.length, op.at));
      sheets.splice(at, 0, sh);
      return { ...wb, sheets };
    }
    case "sheet_del": { const si = sheetIndex(wb, op.name); return si < 0 ? wb : deleteSheet(wb, si); }
    case "sheet_rename": { const si = sheetIndex(wb, op.from); return si < 0 ? wb : renameSheet(wb, si, op.to); }
    case "sheet_move": { const si = sheetIndex(wb, op.name); return si < 0 ? wb : moveSheet(wb, si, Math.max(0, Math.min(wb.sheets.length - 1, op.to))); }
  }
  return wb;
}
/** ใช้คำสั่งแก้ช่องโดยเขียนลงอ็อบเจกต์ช่องที่คัดลอกไว้แล้วในรอบนี้ (owned) — ชีตใหญ่ไม่ต้องคัดลอกทั้งชีตทุกคำสั่ง · ผลเท่ากับ applyOp */
function applyOpOwned(wb: Workbook, op: Op, owned: WeakSet<object>): Workbook {
  if (op.t !== "cell") return applyOp(wb, op);
  const si = sheetIndex(wb, op.s);
  if (si < 0 || !parseAddr(op.a)) return wb;
  const s = wb.sheets[si];
  let cells = s.cells;
  if (!owned.has(cells)) { cells = copyCells(cells); owned.add(cells); }
  const { needR, needC } = writeCells(cells, { [op.a]: op.v ? clone(op.v) : null });
  const ns = grownSheet(s, cells, needR, needC);
  return { ...wb, sheets: wb.sheets.map((x, i) => (i === si ? ns : x)) };
}
/** ใช้หลายคำสั่งตามลำดับ (ผลเท่ากับ ops.reduce(applyOp) — แต่คัดลอกช่องของแต่ละชีตครั้งเดียวต่อรอบ) */
export function applyOps(wb: Workbook, ops: Op[]): Workbook {
  if (!ops.length) return wb;
  const owned = new WeakSet<object>();
  for (const op of ops) wb = applyOpOwned(wb, op, owned);
  return wb;
}

// ── แปลงตำแหน่ง: op (เกิดพร้อมกัน) ผ่าน prior (ใช้ไปก่อนแล้ว) — ทั้งคู่อ้างสภาพเดียวกัน ──
type Tx = { ops: Op[]; dropped?: CollabConflict };
const drop = (op: Op, reason: Extract<CollabConflict, { kind: "dropped" }>["reason"]): Tx => ({ ops: [], dropped: { kind: "dropped", op, reason } });

function shiftCellFormula(c: Cell | null | undefined, fn: (f: string) => string): Cell | null | undefined {
  if (!c || !c.f) return c;
  const f = fn(c.f);
  return f === c.f ? c : { ...c, f };
}
/** ช่วง [lo,hi] หลังลบ [at, at+k) — null = ถูกลบทั้งช่วง */
function spanAfterDelete(lo: number, hi: number, at: number, k: number): [number, number] | null {
  const end = at + k;
  if (lo >= at && hi < end) return null;
  const nlo = lo < at ? lo : lo >= end ? lo - k : at;
  const nhi = hi < at ? hi : hi >= end ? hi - k : at - 1;
  return nhi < nlo ? null : [nlo, nhi];
}
/** คุณสมบัติชีตที่มีตำแหน่ง (ผสานเซลล์ ตรวจข้อมูล ความกว้าง ฯลฯ) — ใช้ตัวเลื่อนตัวเดียวกับการแทรก/ลบจริง */
function shiftProp(k: string, v: unknown, sheet: string, axis: "row" | "col", at: number, n: number): unknown {
  if (v === undefined) return v;
  const fake: Workbook = { sheets: [{ name: sheet, cells: {}, [k]: clone(v) } as Sheet] };
  return (shiftStructure(fake, 0, axis, at, n).sheets[0] as Record<string, unknown>)[k];
}

export function transformOp(op: Op, prior: Op): Tx {
  const one = (o: Op): Tx => ({ ops: [o] });
  switch (prior.t) {
    case "cell": case "props": case "wb": case "sheet_add": case "sheet_move":
      return one(op);
    case "rows": case "cols": {
      const axis = prior.t === "rows" ? "row" : "col";
      const ps = prior.s, at = prior.at, n = prior.n;
      if (op.t === "cell") {
        const shiftF = (f: string) => structuralShift(f, op.s, ps, axis, at, n);
        let o: CellOp = { ...op, v: shiftCellFormula(op.v, shiftF) ?? null, ...(op.b !== undefined ? { b: shiftCellFormula(op.b, shiftF) ?? null } : {}) };
        if (op.s.toLowerCase() === ps.toLowerCase()) {
          const p = parseAddr(op.a)!;
          const v = axis === "row" ? p.r : p.c;
          let nv = v;
          if (n > 0) nv = v >= at ? v + n : v;
          else { const k = -n; if (v >= at && v < at + k) return drop(op, axis === "row" ? "row_deleted" : "col_deleted"); nv = v >= at + k ? v - k : v; }
          if ((axis === "row" && nv >= LIMITS.rows) || (axis === "col" && nv >= LIMITS.cols)) return drop(op, axis === "row" ? "row_deleted" : "col_deleted");
          o = { ...o, a: axis === "row" ? addr(nv, p.c) : addr(p.r, nv) };
        }
        return one(o);
      }
      if (op.t === "props") return op.s.toLowerCase() === ps.toLowerCase() ? one({ ...op, v: shiftProp(op.k, op.v, op.s, axis, at, n) }) : one(op);
      if (op.t === "wb" && op.k === "names" && Array.isArray(op.v)) {
        const fake: Workbook = { sheets: [{ name: ps, cells: {} }], names: clone(op.v) as Workbook["names"] };
        return one({ ...op, v: shiftStructure(fake, 0, axis, at, n).names });
      }
      if ((op.t === "rows" || op.t === "cols") && op.t === prior.t && op.s.toLowerCase() === ps.toLowerCase()) {
        if (n > 0) {
          if (op.n > 0) return one({ ...op, at: op.at >= at ? op.at + n : op.at });
          const k = -op.n, end = op.at + k;
          if (op.at >= at) return one({ ...op, at: op.at + n });
          if (end <= at) return one(op);
          // ลบช่วงที่มีการแทรกอยู่ตรงกลาง → ลบสองส่วนเดิม (ไม่ลบแถวที่คนอื่นเพิ่งแทรก) · ลบส่วนล่างก่อนให้ตำแหน่งส่วนบนไม่เลื่อน
          return { ops: [{ ...op, at: at + n, n: -(end - at) }, { ...op, at: op.at, n: -(at - op.at) }] };
        }
        const k = -n;
        if (op.n > 0) return one({ ...op, at: op.at >= at + k ? op.at - k : op.at > at ? at : op.at });
        const sp = spanAfterDelete(op.at, op.at - op.n - 1, at, k);
        if (!sp) return drop(op, "range_deleted");
        return one({ ...op, at: sp[0], n: -(sp[1] - sp[0] + 1) });
      }
      return one(op);
    }
    case "sheet_rename": {
      const from = prior.from, to = prior.to;
      const ren = (s: string) => (s.toLowerCase() === from.toLowerCase() ? to : s);
      const fx = (f: string) => renameSheetRefs(f, from, to);
      if (op.t === "cell") return one({ ...op, s: ren(op.s), v: shiftCellFormula(op.v, fx) ?? null, ...(op.b !== undefined ? { b: shiftCellFormula(op.b, fx) ?? null } : {}) });
      if (op.t === "rows" || op.t === "cols" || op.t === "props") return one({ ...op, s: ren(op.s) });
      if (op.t === "sheet_rename") return one({ ...op, from: ren(op.from) });
      if (op.t === "sheet_del" || op.t === "sheet_move") return one({ ...op, name: ren(op.name) });
      return one(op);
    }
    case "sheet_del": {
      const gone = prior.name.toLowerCase();
      const fx = (f: string) => renameSheetRefs(f, prior.name, null);
      const s = opSheet(op) ?? (op.t === "sheet_rename" ? op.from : op.t === "sheet_del" || op.t === "sheet_move" ? op.name : null);
      if (s && s.toLowerCase() === gone && op.t !== "sheet_add") return drop(op, "sheet_deleted");
      if (op.t === "cell") return one({ ...op, v: shiftCellFormula(op.v, fx) ?? null, ...(op.b !== undefined ? { b: shiftCellFormula(op.b, fx) ?? null } : {}) });
      return one(op);
    }
  }
  return one(op);
}

/** แปลงชุดคำสั่ง (ตามลำดับ) ผ่านคำสั่งที่ใช้ไปก่อน (ตามลำดับ) */
export function transformOps(ops: Op[], priors: Op[], onDrop?: (c: CollabConflict) => void): Op[] {
  let cur = ops;
  for (const p of priors) {
    const next: Op[] = [];
    for (const o of cur) { const r = transformOp(o, p); if (r.dropped && onDrop) onDrop(r.dropped); next.push(...r.ops); }
    cur = next;
  }
  return cur;
}

// ── ทำความสะอาดคำสั่งด้วยกติกาเดียวกับการบันทึกทั้งไฟล์ (กันข้อมูลแปลกจากลูกข่าย) ──
function cleanCell(v: unknown): Cell | null {
  if (v == null || typeof v !== "object") return null;
  try { return (sanitizeWorkbook({ sheets: [{ name: "S", cells: { A1: v } }] }).wb.sheets[0].cells.A1 as Cell | undefined) ?? null; } catch { return null; }
}
const SHEET_NAME_MAX = 100;
const str = (x: unknown, max = SHEET_NAME_MAX) => (typeof x === "string" ? x.slice(0, max) : "");
/** ตรวจ/ทำความสะอาดคำสั่งจากลูกข่าย — คืน null ถ้าใช้ไม่ได้ */
export function sanitizeOp(x: unknown): Op | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  switch (o.t) {
    case "cell": {
      const a = str(o.a, 12).toUpperCase(), s = str(o.s); const p = parseAddr(a);
      if (!s || !p || p.r >= LIMITS.rows || p.c >= LIMITS.cols) return null;
      const op: CellOp = { t: "cell", s, a, v: cleanCell(o.v) };
      if ("b" in o) op.b = cleanCell(o.b);
      return op;
    }
    case "rows": case "cols": {
      const s = str(o.s), at = Number(o.at), n = Number(o.n);
      const max = o.t === "rows" ? LIMITS.rows : LIMITS.cols;
      if (!s || !Number.isInteger(at) || !Number.isInteger(n) || at < 0 || at >= max || !n || Math.abs(n) > 5000) return null;
      return { t: o.t, s, at, n };
    }
    case "props": {
      const s = str(o.s), k = str(o.k, 40);
      if (!s || !k || PROP_SKIP.has(k)) return null;
      if (o.v === undefined || o.v === null) return { t: "props", s, k };
      // ผ่านตัวทำความสะอาดชีต — คีย์ที่ไม่รู้จัก/ค่าผิด = ลบคีย์นั้น
      let v: unknown;
      try { v = (sanitizeWorkbook({ sheets: [{ name: "S", cells: {}, [k]: o.v }] }).wb.sheets[0] as Record<string, unknown>)[k]; } catch { return null; }
      return v === undefined ? { t: "props", s, k } : { t: "props", s, k, v };
    }
    case "wb": {
      if (o.k !== "names" && o.k !== "protect") return null;
      if (o.v == null) return { t: "wb", k: o.k };
      let v: unknown;
      try { v = (sanitizeWorkbook({ sheets: [{ name: "S", cells: {} }], [o.k]: o.v }).wb as Record<string, unknown>)[o.k]; } catch { return null; }
      return v === undefined ? { t: "wb", k: o.k } : { t: "wb", k: o.k, v };
    }
    case "sheet_add": {
      const name = str(o.name) || "Sheet";
      let sheet: Sheet | undefined;
      if (o.sheet && typeof o.sheet === "object") { try { sheet = sanitizeWorkbook({ sheets: [{ ...(o.sheet as object), name }] }).wb.sheets[0]; } catch { return null; } }
      const at = Number(o.at);
      return { t: "sheet_add", name, ...(sheet ? { sheet } : {}), ...(Number.isInteger(at) && at >= 0 ? { at } : {}) };
    }
    case "sheet_del": { const name = str(o.name); return name ? { t: "sheet_del", name } : null; }
    case "sheet_rename": { const from = str(o.from), to = str(o.to); return from && to ? { t: "sheet_rename", from, to } : null; }
    case "sheet_move": { const name = str(o.name), to = Number(o.to); return name && Number.isInteger(to) && to >= 0 ? { t: "sheet_move", name, to } : null; }
  }
  return null;
}

// ── ตัวรวมฝั่งเซิร์ฟเวอร์ ──────────────────────────────────────
export type Guard = (op: Op, wb: Workbook) => string | null;
/**
 * รวมชุดคำสั่งที่เข้ามากับข้อมูลล่าสุด
 *   current    : ข้อมูลล่าสุดในฐานข้อมูล
 *   concurrent : op-log หลัง base_seq ของผู้ส่ง (ตามลำดับ seq) — ผู้ส่งยังไม่เห็น
 *   incoming   : ชุดคำสั่งของผู้ส่ง (ทำความสะอาดแล้ว)
 *   guard      : กติกาแม่แบบ/สิทธิ์ (คืนเหตุผล = ปฏิเสธคำสั่งนั้น)
 * คืน ข้อมูลใหม่ + คำสั่งที่ใช้จริง (เก็บลง op-log ให้ทุกเครื่องใช้ซ้ำ) + รายการชน
 */
export function integrate(current: Workbook, concurrent: Pick<LogEntry, "ops" | "by_name">[], incoming: Op[], guard?: Guard): { wb: Workbook; applied: Op[]; conflicts: CollabConflict[] } {
  const conflicts: CollabConflict[] = [];
  // ใครเขียนช่องนั้นล่าสุดในช่วงที่ผู้ส่งยังไม่เห็น — ติดตามตำแหน่งไปพร้อมการแปลง
  let ops = incoming;
  const lastBy = new Map<string, string | null>();
  for (const e of concurrent) {
    for (const p of e.ops) {
      if (p.t === "cell") ops.forEach((o, i) => { if (o.t === "cell" && o.s.toLowerCase() === p.s.toLowerCase() && o.a === p.a) lastBy.set(`${i}`, e.by_name ?? null); });
      const next: Op[] = [];
      const idxMap = new Map<number, number>();
      ops.forEach((o, i) => { const r = transformOp(o, p); if (r.dropped) conflicts.push(r.dropped); if (r.ops.length === 1) idxMap.set(i, next.length); next.push(...r.ops); });
      // ย้ายป้าย "ใครเขียน" ตามตำแหน่งใหม่ของคำสั่ง
      const moved = new Map<string, string | null>(); for (const [k, v] of lastBy) { const j = idxMap.get(Number(k)); if (j != null) moved.set(`${j}`, v); }
      lastBy.clear(); for (const [k, v] of moved) lastBy.set(k, v);
      ops = next;
    }
  }
  let wb = current;
  const applied: Op[] = [];
  const owned = new WeakSet<object>(); // ช่องที่คัดลอกแล้วในรอบนี้ (ไม่แตะ current)
  ops.forEach((op0, i) => {
    let op = op0;
    const why = guard?.(op, wb);
    if (why) { conflicts.push({ kind: "rejected", op, reason: why }); return; }
    const s = opSheet(op);
    if (s != null && sheetIndex(wb, s) < 0 && op.t !== "sheet_add") { conflicts.push({ kind: "dropped", op, reason: "sheet_missing" }); return; }
    if (op.t === "cell") {
      const cur = wb.sheets[sheetIndex(wb, op.s)].cells[op.a] ?? null;
      if (op.b !== undefined && !sameCell(cur, op.b) && !sameCell(cur, op.v)) conflicts.push({ kind: "cell", s: op.s, a: op.a, yours: op.v, theirs: cur, by: lastBy.get(`${i}`) ?? null });
      if (sameCell(cur, op.v)) return; // ไม่เปลี่ยนอะไร
      op = { t: "cell", s: wb.sheets[sheetIndex(wb, op.s)].name, a: op.a, v: op.v }; // ตัด b ออกจาก log (ไม่จำเป็นต่อการใช้ซ้ำ)
    }
    // ชื่อชีตสุดท้ายที่ระบบตั้งจริง (ซ้ำ/อักขระต้องห้าม) — เก็บชื่อจริงใน log
    if (op.t === "sheet_add") { const name = cleanSheetName(op.name, wb.sheets.map((x) => x.name)); op = { ...op, name, ...(op.sheet ? { sheet: { ...op.sheet, name } } : {}) }; }
    if (op.t === "sheet_rename") { const si = sheetIndex(wb, op.from); const to = cleanSheetName(op.to, wb.sheets.filter((_, j) => j !== si).map((x) => x.name)); op = { ...op, from: wb.sheets[si].name, to }; if (op.from === to) return; }
    const next = applyOpOwned(wb, op, owned);
    if (next === wb) return;
    wb = next; applied.push(op);
  });
  return { wb, applied, conflicts };
}

// ── ทางลัดชีตใหญ่ (เซิร์ฟเวอร์): ทำความสะอาดเฉพาะช่องที่แก้ แล้วยืนยันว่าเท่ากับ sanitizeWorkbook ทั้งไฟล์ ──
//   ใช้เมื่อ next มาจาก prev ด้วยการแก้ช่อง/คุณสมบัติ (สายการคัดลอก copyCells) และไฟล์ใหญ่กว่า bigCells ช่อง
//   ผลไม่ตรง/ไม่รู้ = null → ผู้เรียกใช้ทางเต็มเหมือนเดิม · cells = จำนวนช่องหลังแก้ (prevCells + เพิ่ม − ลบ)
export function sanitizeDelta(prev: Workbook, next: Workbook, prevCells: number, bigCells = 50_000): { cells: number } | null {
  if (prevCells <= bigCells || prev.sheets.length !== next.sheets.length) return null;
  const keys: Set<string>[] = [];
  for (let i = 0; i < next.sheets.length; i++) {
    if (prev.sheets[i].name !== next.sheets[i].name) return null;
    const k = changedKeys(prev.sheets[i].cells, next.sheets[i].cells);
    if (!k) return null;
    keys.push(k);
  }
  const metaOf = (o: object, skip: string) => { const m: Record<string, unknown> = {}; for (const [k, v] of Object.entries(o)) if (k !== skip && k !== "cells") m[k] = v; return m; };
  const mini = { ...metaOf(next, "sheets"), sheets: next.sheets.map((s, i) => { const cells: Record<string, Cell> = {}; for (const k of keys[i]) if (s.cells[k]) cells[k] = s.cells[k]; return { ...s, cells }; }) };
  let san: Workbook;
  try { san = sanitizeWorkbook(mini).wb; } catch { return null; }
  if (stableJson(metaOf(san, "sheets")) !== stableJson(metaOf(next, "sheets"))) return null;
  let cells = prevCells;
  for (let i = 0; i < next.sheets.length; i++) {
    const a = san.sheets[i], b = next.sheets[i];
    if (stableJson(metaOf(a, "name")) !== stableJson(metaOf(b, "name")) || a.name !== b.name) return null;
    const ex = extent(b);
    if (ex.rows > (a.rows ?? 0) || ex.cols > (a.cols ?? 0)) return null;
    for (const k of keys[i]) {
      if (stableJson(a.cells[k] ?? null) !== stableJson(b.cells[k] ?? null)) return null;
      cells += (k in b.cells ? 1 : 0) - (k in prev.sheets[i].cells ? 1 : 0);
    }
  }
  return { cells };
}

// ── ส่วนต่างสองสมุดงาน → คำสั่ง (ใช้ในตัวแก้: prev → next ของการแก้แต่ละครั้ง) ──
//   ชีตจับคู่ด้วยชื่อ · ชีตใหม่ = sheet_add · ชีตหาย = sheet_del · การเปลี่ยนชื่อ/แทรก-ลบแถว ต้องส่งเป็นคำสั่งโครงสร้างเอง (collab.structural)
export function diffToOps(prev: Workbook, next: Workbook): Op[] {
  const out: Op[] = [];
  const prevBy = new Map(prev.sheets.map((s) => [s.name, s]));
  const nextNames = new Set(next.sheets.map((s) => s.name));
  for (const s of prev.sheets) if (!nextNames.has(s.name)) out.push({ t: "sheet_del", name: s.name });
  next.sheets.forEach((sb, j) => {
    const sa = prevBy.get(sb.name);
    if (!sa) { out.push({ t: "sheet_add", name: sb.name, sheet: clone(sb), at: j }); return; }
    if (sa === sb) return;
    if (sa.cells !== sb.cells) {
      // ชีตใหญ่: รู้คีย์ที่แก้จากสายการคัดลอก → เทียบเฉพาะคีย์นั้น (ช่องอื่นเป็นอ็อบเจกต์เดียวกัน) · ไม่รู้ = เทียบทั้งชีต
      for (const k of changedKeys(sa.cells, sb.cells) ?? new Set([...Object.keys(sa.cells), ...Object.keys(sb.cells)])) {
        const ca = sa.cells[k] ?? null, cb = sb.cells[k] ?? null;
        if (ca === cb || sameCell(ca, cb)) continue;
        out.push({ t: "cell", s: sb.name, a: k, v: cb ? clone(cb) : null, b: ca ? clone(ca) : null });
      }
    }
    for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) {
      if (PROP_SKIP.has(k)) continue;
      const va = (sa as Record<string, unknown>)[k], vb = (sb as Record<string, unknown>)[k];
      if (va === vb || stableJson(va) === stableJson(vb)) continue;
      out.push(vb === undefined ? { t: "props", s: sb.name, k } : { t: "props", s: sb.name, k, v: clone(vb) });
    }
  });
  // ลำดับชีต (เฉพาะชีตที่มีทั้งสองฝั่ง)
  const common = next.sheets.map((s) => s.name).filter((n) => prevBy.has(n));
  const prevOrder = prev.sheets.map((s) => s.name).filter((n) => nextNames.has(n));
  if (common.join("\u0000") !== prevOrder.join("\u0000")) common.forEach((name) => out.push({ t: "sheet_move", name, to: next.sheets.findIndex((s) => s.name === name) }));
  for (const k of ["names", "protect"] as const) if (stableJson(prev[k]) !== stableJson(next[k])) out.push(next[k] === undefined ? { t: "wb", k } : { t: "wb", k, v: clone(next[k]) });
  return out;
}

// ── สถานะฝั่งลูกข่าย (ใช้ในตัวแก้ผ่าน useSheetCollab และในสคริปต์ทดสอบ) ────
export type Batch = { batch_id: string; base_seq: number; ops: Op[]; structural: boolean; source?: string };
let _n = 0;
export const newId = (p = "b") => `${p}${Date.now().toString(36)}${(++_n).toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export class CollabDoc {
  confirmed: Workbook;
  seq: number;
  version: number;
  inflight: Batch | null = null;
  queue: Op[] = [];
  needResync = false;
  constructor(public clientId: string, wb: Workbook, seq: number, version: number) { this.confirmed = wb; this.seq = seq; this.version = version; }

  /** สิ่งที่ผู้ใช้เห็น = ข้อมูลยืนยันแล้ว + การแก้ที่ยังค้าง
   *   แทรก/ลบแถว-คอลัมน์ที่ยังรอ "ไม่แสดงล่วงหน้า" (และการแก้หลังจากนั้นอยู่ในพิกัดก่อนแทรก) — แสดงเมื่อเซิร์ฟเวอร์ยืนยัน
   *   คำสั่งระดับชีต (เพิ่ม/ลบ/เปลี่ยนชื่อ/ย้ายชีต) แสดงทันที (ไม่เลื่อนพิกัดช่อง) */
  view(): Workbook {
    const pend = [...(this.inflight ? this.inflight.ops : []), ...this.queue].filter((o) => !isAxis(o));
    return applyOps(this.confirmed, pend);
  }
  get pendingCount() { return (this.inflight?.ops.length ?? 0) + this.queue.length; }
  /** ที่มาของแต่ละคำสั่งในคิว ("" = ผู้ใช้ · "ai:<งาน>" = AI ช่วย) — ส่งแยกชุดตามที่มา เพื่อบันทึกผู้แก้ในประวัติให้ถูก */
  private src: string[] = [];
  local(ops: Op[], source = "") { if (ops.length) { this.queue.push(...ops); this.src.push(...ops.map(() => source)); } }
  /** ชุดถัดไปที่จะส่ง (ทีละชุด) — คำสั่งโครงสร้างไปเดี่ยว ๆ · ที่มาต่างกันไม่รวมชุด */
  take(max = 5000): Batch | null {
    if (this.inflight || !this.queue.length) return this.inflight;
    if (this.src.length !== this.queue.length) this.src = this.queue.map((_, i) => this.src[i] ?? "");
    const source = this.src[0];
    let k = 1;
    if (!isStructural(this.queue[0])) while (k < this.queue.length && k < max && !isStructural(this.queue[k]) && this.src[k] === source) k++;
    const ops = this.queue.splice(0, k); this.src.splice(0, k);
    this.inflight = { batch_id: newId(), base_seq: this.seq, ops, structural: isStructural(ops[0]), ...(source ? { source } : {}) };
    return this.inflight;
  }
  /** รวม op-log จากเซิร์ฟเวอร์ (ทั้งของคนอื่นและการยืนยันของตัวเอง) ตามลำดับ seq */
  receive(entries: LogEntry[]) {
    for (const e of [...entries].sort((a, b) => a.seq - b.seq)) {
      if (e.seq <= this.seq) continue;
      if (e.seq !== this.seq + 1) { this.needResync = true; return; } // ขาดช่วง → โหลดใหม่ทั้งไฟล์
      const mine = this.inflight && e.client_id === this.clientId && e.batch_id === this.inflight.batch_id;
      this.confirmed = applyOps(this.confirmed, e.ops);
      if (mine) {
        // คำสั่งโครงสร้างของเราเพิ่งมีผล → การแก้ที่ยังรอส่งต้องเลื่อนตำแหน่งตาม
        if (this.inflight!.ops.some(isAxis)) this.retransformQueue(e.ops);
        this.inflight = null;
      } else {
        if (this.inflight) this.inflight.ops = transformOps(this.inflight.ops, e.ops);
        this.retransformQueue(e.ops);
      }
      if (e.version != null) { if (e.version !== this.version + 1 && this.version > 0) this.needResync = true; this.version = e.version; }
      if (e.resync) this.needResync = true;
      this.seq = e.seq;
    }
  }
  /** แปลงคิวทีละคำสั่ง (คงที่มาของแต่ละคำสั่งไว้ แม้ถูกตัดหรือแตกเป็นสองคำสั่ง) */
  private retransformQueue(priors: Op[]) {
    const q: Op[] = [], src: string[] = [];
    this.queue.forEach((o, i) => { const out = transformOps([o], priors); q.push(...out); src.push(...out.map(() => this.src[i] ?? "")); });
    this.queue = q; this.src = src;
  }
  /** เซิร์ฟเวอร์ตอบว่าชุดนี้ไม่เปลี่ยนอะไร (ไม่มี seq) */
  ackNoop(batchId: string) { if (this.inflight?.batch_id === batchId) this.inflight = null; }
  /** ส่งไม่สำเร็จแบบถาวร (เช่น ไม่มีสิทธิ์) → ทิ้งชุดนั้น */
  reject(batchId: string) { if (this.inflight?.batch_id === batchId) this.inflight = null; }
  /** โหลดทั้งไฟล์ใหม่ — ชุดที่ส่งไปแล้วถ้ายังไม่ยืนยันจะส่งซ้ำได้ (batch_id เดิม = เซิร์ฟเวอร์ไม่ใช้ซ้ำ) */
  reset(wb: Workbook, seq: number, version: number) { this.confirmed = wb; this.seq = seq; this.version = version; this.needResync = false; if (this.inflight) this.inflight.base_seq = seq; }
}
