// =====================================================================
// ชีตงาน — การแก้ข้อมูลแบบ pure (คืน Workbook ใหม่ทุกครั้ง · ใช้กับ undo/redo)
//   แทรก/ลบ แถว-คอลัมน์ (เลื่อนสูตร + ผสานเซลล์/ตรวจข้อมูล/จัดรูปแบบตามเงื่อนไข/ชื่อช่วงให้ตาม) · เรียง (หลายระดับ/ตามสี)
//   เติม (ลำดับเลข/วันที่/วัน-เดือนไทย-อังกฤษ/ข้อความมีเลข · Flash Fill) · วาง/วางแบบพิเศษ · รูปแบบช่อง · เส้นขอบ
//   ผสานเซลล์ · ซ่อน/แสดง · จัดกลุ่ม · ลบข้อมูลซ้ำ · แยกข้อความเป็นคอลัมน์ · ค้นหา/แทนที่ · ไปที่แบบพิเศษ · ชีต (ย้าย/ซ่อน/สี)
// =====================================================================
import { renameSheetRefs, shiftFormula, structuralShift, Engine, FErr, editText, type Val } from "./formula";
import { LIMITS, addr, blankSheet, copyCells, markCell, cellFromInput, cleanSheetName, extent, parseAddr, parseRange, rangeText, type Cell, type CellStyle, type BorderSide, type Group, type NumFmt, type Sheet, type Workbook } from "./model";
import { nfKind } from "./numfmt";

export type Rect = { r1: number; c1: number; r2: number; c2: number };
export const norm = (a: { r: number; c: number }, b: { r: number; c: number }): Rect => ({ r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c) });

export function withSheet(wb: Workbook, si: number, fn: (s: Sheet) => Sheet): Workbook {
  return { ...wb, sheets: wb.sheets.map((s, i) => (i === si ? fn(s) : s)) };
}
/** เขียนหลายช่องลงอ็อบเจกต์ช่องที่ผู้เรียกเป็นเจ้าของ (แก้ในที่) — คืนแถว/คอลัมน์ที่ต้องมีอย่างน้อย (ใช้ร่วม setCells + applyOps แบบชุด) */
export function writeCells(cells: Record<string, Cell>, updates: Record<string, Cell | null>): { needR: number; needC: number } {
  let needR = 0, needC = 0;
  for (const k in updates) {
    const v = updates[k];
    markCell(cells, k);
    if (v == null || (v.v === null && !v.f && !v.fmt && !v.nf && !v.st)) delete cells[k];
    else if (v.ppl && (v.f || typeof v.v !== "string")) { const { ppl: _drop, ...rest } = v; void _drop; cells[k] = rest; }
    else { cells[k] = v; const p = parseAddr(k); if (p) { needR = Math.max(needR, p.r + 1); needC = Math.max(needC, p.c + 1); } }
  }
  return { needR, needC };
}
/** ขยายตารางเมื่อข้อมูลใกล้ขอบล่าง/ขวา */
export const grownSheet = (s: Sheet, cells: Record<string, Cell>, needR: number, needC: number): Sheet =>
  ({ ...s, cells, rows: Math.min(LIMITS.rows, Math.max(s.rows ?? 100, needR + 20)), cols: Math.min(LIMITS.cols, Math.max(s.cols ?? 26, needC + 1)) });
/** เขียนหลายช่อง (null = ลบช่อง) */
export function setCells(wb: Workbook, si: number, updates: Record<string, Cell | null>): Workbook {
  return withSheet(wb, si, (s) => {
    const cells = copyCells(s.cells);
    const { needR, needC } = writeCells(cells, updates);
    // ข้อมูลใกล้ขอบล่าง/ขวา → ขยายตารางให้มีที่ว่างต่อ
    return grownSheet(s, cells, needR, needC);
  });
}
export function clearRange(wb: Workbook, si: number, r: Rect, keepFmt = true): Workbook {
  const up: Record<string, Cell | null> = {};
  const s = wb.sheets[si];
  for (const [k, c] of Object.entries(s.cells)) {
    const p = parseAddr(k)!;
    if (p.r >= r.r1 && p.r <= r.r2 && p.c >= r.c1 && p.c <= r.c2) up[k] = keepFmt && (c.fmt || c.nf || c.st) ? { v: null, ...(c.fmt ? { fmt: c.fmt } : {}), ...(c.nf ? { nf: c.nf } : {}), ...(c.st ? { st: c.st } : {}) } : null;
  }
  return setCells(wb, si, up);
}
export function setFormat(wb: Workbook, si: number, r: Rect, fmt: NumFmt): Workbook {
  const up: Record<string, Cell | null> = {};
  const s = wb.sheets[si];
  const area = (r.r2 - r.r1 + 1) * (r.c2 - r.c1 + 1);
  if (area <= 20_000) {
    for (let y = r.r1; y <= r.r2; y++) for (let x = r.c1; x <= r.c2; x++) { const k = addr(y, x), c = s.cells[k]; up[k] = fmt === "general" ? (c ? stripFmt(c) : null) : { ...(c ?? { v: null }), fmt, nf: undefined }; }
  } else {
    // ทั้งคอลัมน์/ทั้งชีต: ตั้งเฉพาะช่องที่มีข้อมูล
    for (const [k, c] of Object.entries(s.cells)) { const p = parseAddr(k)!; if (p.r >= r.r1 && p.r <= r.r2 && p.c >= r.c1 && p.c <= r.c2) up[k] = fmt === "general" ? stripFmt(c) : { ...c, fmt, nf: undefined }; }
  }
  return setCells(wb, si, up);
}

const stripFmt = (c: Cell): Cell => { const o: Cell = { v: c.v }; if (c.f) o.f = c.f; if (c.st) o.st = c.st; return o; };

/** แทรก (n>0) / ลบ (n<0) แถวหรือคอลัมน์ ที่ at — เลื่อนช่อง + แก้สูตรทุกชีตที่อ้างถึงชีตนี้ */
export function shiftStructure(wb: Workbook, si: number, axis: "row" | "col", at: number, n: number): Workbook {
  const target = wb.sheets[si].name;
  const sheets = wb.sheets.map((s, i) => {
    const cells: Record<string, Cell> = {};
    for (const [k, c0] of Object.entries(s.cells)) {
      let c = c0;
      if (c.f) { const f = structuralShift(c.f, s.name, target, axis, at, n); if (f !== c.f) c = { ...c, f }; }
      if (i !== si) { cells[k] = c; continue; }
      const p = parseAddr(k)!;
      const v = axis === "row" ? p.r : p.c;
      if (n < 0 && v >= at && v < at - n) continue;
      const nv = v >= at ? v + n : v;
      if (nv < 0 || (axis === "col" && nv >= LIMITS.cols) || (axis === "row" && nv >= LIMITS.rows)) continue;
      cells[axis === "row" ? addr(nv, p.c) : addr(p.r, nv)] = c;
    }
    if (i !== si) return { ...s, cells };
    return shiftSheetMeta({ ...s, cells }, axis, at, n);
  });
  const names = wb.names?.map((x) => { const ref = structuralShift(x.ref.replace(/^=/, ""), "\u0000", target, axis, at, n); return ref === x.ref ? x : { ...x, ref }; });
  return { ...wb, sheets, ...(names ? { names } : {}) };
}
/** เลื่อนช่วง [a,b] เมื่อแทรก/ลบที่ at (null = ถูกลบทั้งช่วง) */
function shiftSpan(a: number, b: number, at: number, n: number): [number, number] | null {
  if (n > 0) return [a >= at ? a + n : a, b >= at ? b + n : b];
  const k = -n, end = at + k;
  if (a >= at && b < end) return null;
  const na = a < at ? a : a >= end ? a - k : at, nb = b < at ? b : b >= end ? b - k : at - 1;
  return nb < na ? null : [na, nb];
}
function shiftRefText(ref: string, axis: "row" | "col", at: number, n: number): string | null {
  const r = parseRange(ref); if (!r) return ref;
  const sp = axis === "row" ? shiftSpan(r.r1, r.r2, at, n) : shiftSpan(r.c1, r.c2, at, n);
  if (!sp) return null;
  return rangeText(axis === "row" ? { ...r, r1: sp[0], r2: sp[1] } : { ...r, c1: sp[0], c2: sp[1] });
}
function shiftSheetMeta(s: Sheet, axis: "row" | "col", at: number, n: number): Sheet {
  const out: Sheet = { ...s };
  const mvMap = <T,>(m?: Record<string, T>) => { if (!m) return m; const o: Record<string, T> = {}; for (const [k, v] of Object.entries(m)) { const c = Number(k); if (n < 0 && c >= at && c < at - n) continue; o[c >= at ? c + n : c] = v; } return o; };
  const mvIdx = (xs?: number[]) => { if (!xs) return xs; const o = xs.map((v) => (n < 0 && v >= at && v < at - n ? -1 : v >= at ? v + n : v)).filter((v) => v >= 0); return o.length ? o : undefined; };
  const mvGroups = (gs?: Group[]) => { if (!gs) return gs; const o = gs.map((g) => { const sp = shiftSpan(g.a, g.b, at, n); return sp ? { ...g, a: sp[0], b: sp[1] } : null; }).filter((g): g is Group => !!g); return o.length ? o : undefined; };
  const fx = (f?: string) => (f && f.startsWith("=") ? "=" + structuralShift(f.slice(1), s.name, s.name, axis, at, n) : f);
  if (axis === "row") {
    out.rows = Math.max(50, Math.min(LIMITS.rows, (s.rows ?? 100) + n));
    out.rowHeights = mvMap(s.rowHeights);
    out.hiddenRows = mvIdx(s.hiddenRows);
    out.rowGroups = mvGroups(s.rowGroups);
    if (s.autoFilter) { const sp = shiftSpan(s.autoFilter.r, s.autoFilter.r, at, n); out.autoFilter = sp ? { ...s.autoFilter, r: sp[0] } : undefined; if (!sp) out.filters = undefined; }
    if (s.frozen && n < 0 && at < s.frozen) out.frozen = Math.max(0, s.frozen - Math.min(-n, s.frozen - at));
  } else {
    out.cols = Math.max(10, Math.min(LIMITS.cols, (s.cols ?? 26) + n));
    out.colWidths = mvMap(s.colWidths);
    out.filters = mvMap(s.filters);
    out.hiddenCols = mvIdx(s.hiddenCols);
    out.colGroups = mvGroups(s.colGroups);
    if (s.autoFilter) { const sp = shiftSpan(s.autoFilter.c1, s.autoFilter.c2, at, n); out.autoFilter = sp ? { ...s.autoFilter, c1: sp[0], c2: sp[1] } : undefined; }
  }
  const refs = <T extends { ref: string }>(xs?: T[], extra?: (x: T) => T): T[] | undefined => { if (!xs) return xs; const o = xs.map((x) => { const ref = shiftRefText(x.ref, axis, at, n); return ref ? (extra ? extra({ ...x, ref }) : { ...x, ref }) : null; }).filter((x): x is T => !!x); return o.length ? o : undefined; };
  out.merges = s.merges ? s.merges.map((m) => shiftRefText(m, axis, at, n)).filter((m): m is string => !!m && m.includes(":")) : undefined;
  if (out.merges && !out.merges.length) out.merges = undefined;
  out.validations = refs(s.validations, (v) => ({ ...v, a: fx(v.a), b: fx(v.b), list: fx(v.list) }));
  out.cf = refs(s.cf, (r) => (r.f ? { ...r, f: structuralShift(r.f, s.name, s.name, axis, at, n), a: fx(r.a), b: fx(r.b) } : { ...r, a: fx(r.a), b: fx(r.b) }));
  out.tables = refs(s.tables);
  return out;
}

export type SortKey = { c: number; dir: 1 | -1; by?: "value" | "bg" | "fc"; color?: string };
/** เรียงแถว from..to ตามคอลัมน์ col (ค่าที่คำนวณแล้ว) · ช่องว่างไว้ท้ายเสมอ · สูตรเลื่อนแถวตาม */
export function sortRows(wb: Workbook, si: number, col: number, dir: 1 | -1, from: number, to?: number): Workbook {
  const s = wb.sheets[si];
  const last = to ?? extent(s).rows - 1;
  if (last <= from) return wb;
  return sortRange(wb, si, { r1: from, r2: last, c1: 0, c2: Math.max(extent(s).cols - 1, col) }, [{ c: col, dir }]);
}
/** เรียงช่วง (หลายระดับ · ตามค่า/สีพื้น/สีอักษร) — ย้ายเฉพาะคอลัมน์ในช่วง · ช่องว่างไว้ท้าย */
export function sortRange(wb: Workbook, si: number, rg: Rect, keys: SortKey[]): Workbook {
  const s = wb.sheets[si];
  if (rg.r2 <= rg.r1 || !keys.length) return wb;
  const eng = new Engine(wb);
  const idx = Array.from({ length: rg.r2 - rg.r1 + 1 }, (_, i) => rg.r1 + i);
  const cmpKey = (k: SortKey, a: number, b: number): number => {
    if (k.by === "bg" || k.by === "fc") {
      const has = (r: number) => ((k.by === "bg" ? s.cells[addr(r, k.c)]?.st?.bg : s.cells[addr(r, k.c)]?.st?.fc) ?? "none") === (k.color ?? "none");
      const x = has(a), y = has(b);
      return x === y ? 0 : (x ? -1 : 1) * k.dir;
    }
    const x = eng.value(si, a, k.c), y = eng.value(si, b, k.c);
    const ex = x == null || x === "" || x instanceof FErr, ey = y == null || y === "" || y instanceof FErr;
    if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * k.dir;
    if (typeof x === "number") return -1 * k.dir;
    if (typeof y === "number") return 1 * k.dir;
    return String(x).localeCompare(String(y), "th", { numeric: true, sensitivity: "base" }) * k.dir;
  };
  idx.sort((a, b) => { for (const k of keys) { const d = cmpKey(k, a, b); if (d) return d; } return a - b; });
  const byRow = new Map<number, [number, Cell][]>();
  const cells: Record<string, Cell> = {};
  for (const [k, c] of Object.entries(s.cells)) {
    const p = parseAddr(k)!;
    if (p.r < rg.r1 || p.r > rg.r2 || p.c < rg.c1 || p.c > rg.c2) { cells[k] = c; continue; }
    const arr = byRow.get(p.r) ?? []; arr.push([p.c, c]); byRow.set(p.r, arr);
  }
  idx.forEach((oldR, i) => {
    const newR = rg.r1 + i;
    for (const [c, cell] of byRow.get(oldR) ?? []) cells[addr(newR, c)] = cell.f ? { ...cell, f: shiftFormula(cell.f, newR - oldR, 0) } : cell;
  });
  return withSheet(wb, si, (x) => ({ ...x, cells }));
}

export type Clip = { cells: (Cell | null)[][]; from: { r: number; c: number } };
/** ตัดช่วงเป็นตาราง Cell (สำหรับคัดลอกภายในแอป) */
export function grab(s: Sheet, r: Rect): Clip {
  const cells: (Cell | null)[][] = [];
  for (let y = r.r1; y <= r.r2; y++) { const row: (Cell | null)[] = []; for (let x = r.c1; x <= r.c2; x++) row.push(s.cells[addr(y, x)] ?? null); cells.push(row); }
  return { cells, from: { r: r.r1, c: r.c1 } };
}
/** วาง Clip ที่ (r,c) — สูตรเลื่อนตามระยะ · ถ้าคัดลอก 1 ช่องแล้วเลือกหลายช่อง = เติมทุกช่อง */
export function pasteClip(wb: Workbook, si: number, clip: Clip, target: Rect): Workbook {
  const up: Record<string, Cell | null> = {};
  const h = clip.cells.length, w = clip.cells[0]?.length ?? 0;
  if (!h || !w) return wb;
  const tile = (h === 1 && w === 1) || ((target.r2 - target.r1 + 1) % h === 0 && (target.c2 - target.c1 + 1) % w === 0 && (target.r2 - target.r1 + 1 > h || target.c2 - target.c1 + 1 > w));
  const H = tile ? target.r2 - target.r1 + 1 : h, W = tile ? target.c2 - target.c1 + 1 : w;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = target.r1 + y, c = target.c1 + x;
    if (r >= LIMITS.rows || c >= LIMITS.cols) continue;
    const src = clip.cells[y % h][x % w];
    const k = addr(r, c);
    if (!src) { up[k] = null; continue; }
    up[k] = src.f ? { ...src, f: shiftFormula(src.f, r - (clip.from.r + (y % h)), c - (clip.from.c + (x % w))) } : { ...src };
  }
  return setCells(wb, si, up);
}
// ── เติมอัตโนมัติ (ลำดับ) ─────────────────────────────────────
const SERIES_LISTS: string[][] = [
  ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"],
  ["วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์", "วันอาทิตย์"],
  ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."],
  ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"],
  ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."],
  ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ["Q1", "Q2", "Q3", "Q4"],
  ["ไตรมาส 1", "ไตรมาส 2", "ไตรมาส 3", "ไตรมาส 4"],
];
function caseLike(sample: string, s: string): string {
  if (sample === sample.toUpperCase() && sample !== sample.toLowerCase()) return s.toUpperCase();
  if (sample === sample.toLowerCase() && sample !== sample.toUpperCase()) return s.toLowerCase();
  return s;
}
const isDateCell = (c: Cell) => { const k = c.nf ? nfKind(c.nf) : null; return k === "date" || k === "datetime" || (!k && (c.fmt === "date" || c.fmt === "datetime")); };
/** ตัวสร้างลำดับจากช่องต้นทาง (null = คัดลอกวนซ้ำ) · off = ระยะจากช่องแรก (ติดลบได้) */
export function seriesOf(src: (Cell | null)[]): ((off: number) => Cell) | null {
  const n = src.length;
  if (!n || src.some((c) => !c || c.f)) return null;
  const cs = src as Cell[];
  const keep = (off: number, v: Cell["v"]): Cell => { const base = cs[((off % n) + n) % n]; const o: Cell = { v }; if (base.fmt) o.fmt = base.fmt; if (base.nf) o.nf = base.nf; if (base.st) o.st = base.st; return o; };
  if (cs.every((c) => typeof c.v === "number")) {
    const ys = cs.map((c) => c.v as number);
    if (n === 1) return isDateCell(cs[0]) ? (off) => keep(off, ys[0] + off) : null;
    // เส้นตรงที่พอดีที่สุด (ลำดับเลขคณิต = ตรงทุกจุด)
    const mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0; ys.forEach((y, i) => { sxy += (i - mx) * (y - my); sxx += (i - mx) ** 2; });
    const b = sxy / sxx, a = my - b * mx;
    return (off) => keep(off, Number((a + b * off).toPrecision(15)));
  }
  if (cs.every((c) => typeof c.v === "string")) {
    const vs = cs.map((c) => (c.v as string).trim());
    for (const list of SERIES_LISTS) {
      const low = list.map((x) => x.toLowerCase());
      const ix = vs.map((v) => low.indexOf(v.toLowerCase()));
      if (ix.some((i) => i < 0)) continue;
      const L = list.length, step = n >= 2 ? (((ix[1] - ix[0]) % L) + L) % L || 1 : 1;
      return (off) => keep(off, caseLike(vs[0], list[(((ix[0] + step * off) % L) + L) % L]));
    }
    const ms = vs.map((v) => /^(.*?)(\d+)(\D*)$/.exec(v));
    if (ms.every((m) => m && m[1] === ms[0]![1] && m[3] === ms[0]![3])) {
      const nums = ms.map((m) => Number(m![2])), pad = ms[0]![2].length;
      const step = n >= 2 ? nums[1] - nums[0] : 1;
      if (nums.every((x, i) => i === 0 || x - nums[i - 1] === step)) return (off) => { const k = nums[0] + step * off; return keep(off, ms[0]![1] + (k < 0 ? "-" + String(-k).padStart(pad, "0") : String(k).padStart(pad, "0")) + ms[0]![3]); };
    }
  }
  return null;
}
/** ลากเติม: จาก src (ช่วงต้นทาง) ขยายไปถึง to · ลำดับเลข/วันที่/วัน-เดือน/รหัสมีเลข = ต่อลำดับ · นอกนั้นคัดลอกวนซ้ำ (สูตรเลื่อนตาม) */
export function fill(wb: Workbook, si: number, src: Rect, to: Rect, mode: "auto" | "copy" = "auto"): Workbook {
  const s = wb.sheets[si];
  const up: Record<string, Cell | null> = {};
  const down = to.r2 > src.r2 || to.r1 < src.r1;
  if (down) {
    const h = src.r2 - src.r1 + 1;
    for (let c = src.c1; c <= src.c2; c++) {
      const col = Array.from({ length: h }, (_, i) => s.cells[addr(src.r1 + i, c)] ?? null);
      const gen = mode === "auto" ? seriesOf(col) : null;
      for (let r = to.r1; r <= to.r2; r++) {
        if (r >= src.r1 && r <= src.r2) continue;
        const off = r - src.r1, i = ((off % h) + h) % h, base = col[i];
        if (gen) { up[addr(r, c)] = gen(off); continue; }
        up[addr(r, c)] = !base ? null : base.f ? { ...base, f: shiftFormula(base.f, r - (src.r1 + i), 0) } : { ...base };
      }
    }
  } else {
    const w = src.c2 - src.c1 + 1;
    for (let r = src.r1; r <= src.r2; r++) {
      const row = Array.from({ length: w }, (_, i) => s.cells[addr(r, src.c1 + i)] ?? null);
      const gen = mode === "auto" ? seriesOf(row) : null;
      for (let c = to.c1; c <= to.c2; c++) {
        if (c >= src.c1 && c <= src.c2) continue;
        const off = c - src.c1, i = ((off % w) + w) % w, base = row[i];
        if (gen) { up[addr(r, c)] = gen(off); continue; }
        up[addr(r, c)] = !base ? null : base.f ? { ...base, f: shiftFormula(base.f, 0, c - (src.c1 + i)) } : { ...base };
      }
    }
  }
  return setCells(wb, si, up);
}

// ── ชีต ───────────────────────────────────────────────────────
export function addSheet(wb: Workbook, name?: string): Workbook {
  if (wb.sheets.length >= LIMITS.sheets) return wb;
  const n = cleanSheetName(name ?? `Sheet${wb.sheets.length + 1}`, wb.sheets.map((s) => s.name));
  return { ...wb, sheets: [...wb.sheets, blankSheet(n)] };
}
export function renameSheet(wb: Workbook, si: number, raw: string): Workbook {
  const old = wb.sheets[si].name;
  const name = cleanSheetName(raw, wb.sheets.filter((_, i) => i !== si).map((s) => s.name));
  if (name === old) return wb;
  return { ...wb, sheets: wb.sheets.map((s, i) => ({ ...s, name: i === si ? name : s.name, cells: remapFormulas(s.cells, (f) => renameSheetRefs(f, old, name)) })), ...(wb.names ? { names: wb.names.map((x) => ({ ...x, ref: renameSheetRefs(x.ref.replace(/^=/, ""), old, name) })) } : {}) };
}
export function deleteSheet(wb: Workbook, si: number): Workbook {
  if (wb.sheets.length <= 1) return wb;
  const old = wb.sheets[si].name;
  return { ...wb, sheets: wb.sheets.filter((_, i) => i !== si).map((s) => ({ ...s, cells: remapFormulas(s.cells, (f) => renameSheetRefs(f, old, null)) })), ...(wb.names ? { names: wb.names.map((x) => ({ ...x, ref: renameSheetRefs(x.ref.replace(/^=/, ""), old, null) })) } : {}) };
}
export function duplicateSheet(wb: Workbook, si: number): Workbook {
  if (wb.sheets.length >= LIMITS.sheets) return wb;
  const s = wb.sheets[si];
  const copy: Sheet = JSON.parse(JSON.stringify(s));
  copy.name = cleanSheetName(`${s.name} copy`, wb.sheets.map((x) => x.name));
  delete copy.hidden;
  const sheets = [...wb.sheets]; sheets.splice(si + 1, 0, copy);
  return { ...wb, sheets };
}
function remapFormulas(cells: Record<string, Cell>, fn: (f: string) => string): Record<string, Cell> {
  let changed = false;
  const out: Record<string, Cell> = {};
  for (const [k, c] of Object.entries(cells)) { if (c.f) { const f = fn(c.f); if (f !== c.f) { out[k] = { ...c, f }; changed = true; continue; } } out[k] = c; }
  return changed ? out : cells;
}

// ═════════════════════════════════════════════════════════════════
// เครื่องมือเพิ่มเติม
// ═════════════════════════════════════════════════════════════════
export const setSheetProps = (wb: Workbook, si: number, patch: Partial<Sheet>): Workbook => withSheet(wb, si, (s) => {
  const o: Sheet = { ...s, ...patch };
  for (const k of Object.keys(patch) as (keyof Sheet)[]) if (patch[k] === undefined) delete o[k];
  return o;
});
/** ทุกตำแหน่งในช่วง (ช่วงใหญ่มาก = เฉพาะช่องที่มีข้อมูล) */
export function eachPos(s: Sheet, rects: Rect[], fn: (r: number, c: number) => void) {
  const seen = new Set<string>();
  for (const rg of rects) {
    const area = (rg.r2 - rg.r1 + 1) * (rg.c2 - rg.c1 + 1);
    if (area <= 20_000) { for (let r = rg.r1; r <= rg.r2; r++) for (let c = rg.c1; c <= rg.c2; c++) { const k = addr(r, c); if (!seen.has(k)) { seen.add(k); fn(r, c); } } }
    else for (const k of Object.keys(s.cells)) { const p = parseAddr(k)!; if (p.r >= rg.r1 && p.r <= rg.r2 && p.c >= rg.c1 && p.c <= rg.c2 && !seen.has(k)) { seen.add(k); fn(p.r, p.c); } }
  }
}
function cleanStyle(st: CellStyle): CellStyle | undefined {
  const o: CellStyle = {};
  for (const [k, v] of Object.entries(st)) if (v !== undefined && v !== false && v !== 0 && v !== "") (o as Record<string, unknown>)[k] = v;
  return Object.keys(o).length ? o : undefined;
}
/** แก้รูปแบบช่องทุกช่องในช่วง (fn รับรูปแบบเดิม คืนรูปแบบใหม่) */
export function applyStyle(wb: Workbook, si: number, rects: Rect[], fn: (st: CellStyle, r: number, c: number) => CellStyle): Workbook {
  const s = wb.sheets[si];
  const up: Record<string, Cell | null> = {};
  eachPos(s, rects, (r, c) => {
    const k = addr(r, c), cell = s.cells[k];
    const st = cleanStyle(fn({ ...(cell?.st ?? {}) }, r, c));
    if (!cell && !st) return;
    const o: Cell = { ...(cell ?? { v: null }) };
    if (st) o.st = st; else delete o.st;
    up[k] = o;
  });
  return setCells(wb, si, up);
}
export const patchStyle = (wb: Workbook, si: number, rects: Rect[], patch: Partial<CellStyle>) => applyStyle(wb, si, rects, (st) => ({ ...st, ...patch }));
export type BorderPreset = "all" | "outer" | "inner" | "none" | "top" | "bottom" | "left" | "right" | "thickOuter" | "doubleBottom" | "thickBottom";
export function applyBorders(wb: Workbook, si: number, rects: Rect[], preset: BorderPreset, line: BorderSide = { s: "thin" }): Workbook {
  let out = wb;
  for (const rg of rects) {
    out = applyStyle(out, si, [rg], (st, r, c) => {
      const top = r === rg.r1, bot = r === rg.r2, left = c === rg.c1, right = c === rg.c2;
      const o = { ...st };
      const set = (k: "bt" | "bb" | "bl" | "br", on: boolean, b: BorderSide = line) => { if (on) o[k] = b; };
      switch (preset) {
        case "none": delete o.bt; delete o.bb; delete o.bl; delete o.br; break;
        case "all": set("bt", true); set("bb", true); set("bl", true); set("br", true); break;
        case "outer": set("bt", top); set("bb", bot); set("bl", left); set("br", right); break;
        case "thickOuter": { const t: BorderSide = { s: "medium", c: line.c }; set("bt", top, t); set("bb", bot, t); set("bl", left, t); set("br", right, t); break; }
        case "inner": set("bt", !top); set("bb", !bot); set("bl", !left); set("br", !right); break;
        case "top": set("bt", top); break;
        case "bottom": set("bb", bot); break;
        case "left": set("bl", left); break;
        case "right": set("br", right); break;
        case "doubleBottom": set("bb", bot, { s: "double", c: line.c }); break;
        case "thickBottom": set("bb", bot, { s: "thick", c: line.c }); break;
      }
      return o;
    });
  }
  return out;
}
/** ตั้งรูปแบบตัวเลข (รหัส Excel) — fmt = ชนิดใกล้เคียงแบบเดิมเพื่อให้แก้ค่า/กรองถูก */
export function setNumFormat(wb: Workbook, si: number, rects: Rect[], nf: string | undefined, fmt: NumFmt | undefined): Workbook {
  const s = wb.sheets[si];
  const up: Record<string, Cell | null> = {};
  eachPos(s, rects, (r, c) => {
    const k = addr(r, c), cell = s.cells[k];
    if (!cell && !nf && !fmt) return;
    const o: Cell = { ...(cell ?? { v: null }) };
    if (nf) o.nf = nf; else delete o.nf;
    if (fmt && fmt !== "general") o.fmt = fmt; else delete o.fmt;
    // ตัวเลขที่เคยเป็นข้อความ (เช่น "00123") เมื่อเปลี่ยนเป็นตัวเลข → แปลงเป็นตัวเลข
    if (o.fmt !== "text" && typeof o.v === "string" && !o.f && /^-?\d+(\.\d+)?$/.test(o.v.trim()) && cell?.fmt === "text") o.v = Number(o.v);
    up[k] = o;
  });
  return setCells(wb, si, up);
}
/** ล้าง: contents = ค่า/สูตร · formats = รูปแบบ · all = ทั้งหมด */
export function clearRects(wb: Workbook, si: number, rects: Rect[], what: "contents" | "formats" | "all"): Workbook {
  const s = wb.sheets[si];
  const up: Record<string, Cell | null> = {};
  for (const [k, c] of Object.entries(s.cells)) {
    const p = parseAddr(k)!;
    if (!rects.some((rg) => p.r >= rg.r1 && p.r <= rg.r2 && p.c >= rg.c1 && p.c <= rg.c2)) continue;
    if (what === "all") up[k] = null;
    else if (what === "formats") up[k] = c.v == null && !c.f ? null : { v: c.v, ...(c.f ? { f: c.f } : {}) };
    else up[k] = c.fmt || c.nf || c.st ? { v: null, ...(c.fmt ? { fmt: c.fmt } : {}), ...(c.nf ? { nf: c.nf } : {}), ...(c.st ? { st: c.st } : {}) } : null;
  }
  let out = setCells(wb, si, up);
  if (what === "all") out = unmerge(out, si, rects);
  return out;
}

// ── ผสานเซลล์ ──
const overlap = (a: Rect, b: Rect) => a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2;
export const mergeRects = (s: Sheet): Rect[] => (s.merges ?? []).map((m) => parseRange(m)).filter((x): x is Rect => !!x);
/** ผสาน (across = ผสานแยกทีละแถว) — เก็บค่าช่องซ้ายบน ลบค่าช่องอื่น */
export function merge(wb: Workbook, si: number, rg: Rect, mode: "merge" | "center" | "across" = "merge"): Workbook {
  const parts: Rect[] = mode === "across" ? Array.from({ length: rg.r2 - rg.r1 + 1 }, (_, i) => ({ r1: rg.r1 + i, r2: rg.r1 + i, c1: rg.c1, c2: rg.c2 })) : [rg];
  let out = wb;
  for (const p of parts) {
    if (p.r1 === p.r2 && p.c1 === p.c2) continue;
    const s = out.sheets[si];
    const up: Record<string, Cell | null> = {};
    for (const [k, c] of Object.entries(s.cells)) { const q = parseAddr(k)!; if (q.r >= p.r1 && q.r <= p.r2 && q.c >= p.c1 && q.c <= p.c2 && !(q.r === p.r1 && q.c === p.c1) && (c.v != null || c.f)) up[k] = c.st || c.nf || c.fmt ? { v: null, ...(c.st ? { st: c.st } : {}) } : null; }
    out = setCells(out, si, up);
    const keep = mergeRects(out.sheets[si]).filter((m) => !overlap(m, p));
    out = setSheetProps(out, si, { merges: [...keep.map(rangeText), rangeText(p)] });
  }
  if (mode === "center") out = patchStyle(out, si, [{ r1: rg.r1, c1: rg.c1, r2: rg.r1, c2: rg.c1 }], { ha: "center" });
  return out;
}
export function unmerge(wb: Workbook, si: number, rects: Rect[]): Workbook {
  const s = wb.sheets[si];
  if (!s.merges?.length) return wb;
  const keep = mergeRects(s).filter((m) => !rects.some((r) => overlap(m, r)));
  return setSheetProps(wb, si, { merges: keep.length ? keep.map(rangeText) : undefined });
}
/** ขยายช่วงให้ครอบเซลล์ผสานที่ทับอยู่ */
export function expandToMerges(s: Sheet, rg: Rect): Rect {
  const ms = mergeRects(s); if (!ms.length) return rg;
  const o = { ...rg }; let changed = true;
  while (changed) { changed = false; for (const m of ms) if (overlap(m, o) && (m.r1 < o.r1 || m.r2 > o.r2 || m.c1 < o.c1 || m.c2 > o.c2)) { o.r1 = Math.min(o.r1, m.r1); o.r2 = Math.max(o.r2, m.r2); o.c1 = Math.min(o.c1, m.c1); o.c2 = Math.max(o.c2, m.c2); changed = true; } }
  return o;
}

// ── ซ่อน/แสดง · ขนาด · จัดกลุ่ม ──
export function setHidden(wb: Workbook, si: number, axis: "row" | "col", from: number, to: number, hidden: boolean): Workbook {
  const s = wb.sheets[si];
  const key = axis === "row" ? "hiddenRows" : "hiddenCols";
  const set = new Set(s[key] ?? []);
  for (let i = from; i <= to; i++) { if (hidden) set.add(i); else set.delete(i); }
  // แสดงแถว/คอลัมน์ในกลุ่มที่ยุบไว้ด้วย
  const gk = axis === "row" ? "rowGroups" : "colGroups";
  const groups = !hidden && s[gk] ? s[gk]!.map((g) => (g.collapsed && g.a <= to && g.b >= from ? { a: g.a, b: g.b } : g)) : s[gk];
  return setSheetProps(wb, si, { [key]: set.size ? [...set].sort((a, b) => a - b) : undefined, [gk]: groups } as Partial<Sheet>);
}
export function setSizes(wb: Workbook, si: number, axis: "row" | "col", idx: number[], px: number | null): Workbook {
  const s = wb.sheets[si];
  const key = axis === "row" ? "rowHeights" : "colWidths";
  const m = { ...(s[key] ?? {}) };
  for (const i of idx) { if (px == null) delete m[i]; else m[i] = Math.max(axis === "row" ? 8 : 30, Math.min(axis === "row" ? 400 : 800, Math.round(px))); }
  return setSheetProps(wb, si, { [key]: Object.keys(m).length ? m : undefined } as Partial<Sheet>);
}
export function group(wb: Workbook, si: number, axis: "row" | "col", a: number, b: number): Workbook {
  const s = wb.sheets[si], k = axis === "row" ? "rowGroups" : "colGroups";
  const gs = (s[k] ?? []).filter((g) => !(g.a === a && g.b === b));
  return setSheetProps(wb, si, { [k]: [...gs, { a, b }].sort((x, y) => x.a - y.a) } as Partial<Sheet>);
}
export function ungroup(wb: Workbook, si: number, axis: "row" | "col", a: number, b: number): Workbook {
  const s = wb.sheets[si], k = axis === "row" ? "rowGroups" : "colGroups";
  const gs = (s[k] ?? []).filter((g) => g.b < a || g.a > b);
  return setSheetProps(wb, si, { [k]: gs.length ? gs : undefined } as Partial<Sheet>);
}
export function toggleGroup(wb: Workbook, si: number, axis: "row" | "col", gi: number, collapsed?: boolean): Workbook {
  const s = wb.sheets[si], k = axis === "row" ? "rowGroups" : "colGroups";
  const gs = (s[k] ?? []).map((g, i) => (i === gi ? { ...g, collapsed: collapsed ?? !g.collapsed } : g)).map((g) => (g.collapsed ? g : { a: g.a, b: g.b }));
  return setSheetProps(wb, si, { [k]: gs } as Partial<Sheet>);
}

// ── วางแบบพิเศษ ──
export type PasteMode = "all" | "values" | "formulas" | "formats" | "valuesFormats" | "noBorders";
export type ClipX = Clip & { vals?: Val[][] };
export function pasteSpecial(wb: Workbook, si: number, clip: ClipX, at: { r: number; c: number }, mode: PasteMode, transpose = false, skipBlanks = false): Workbook {
  const s = wb.sheets[si];
  const H = clip.cells.length, W = clip.cells[0]?.length ?? 0;
  const up: Record<string, Cell | null> = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const src = clip.cells[y][x];
    const val = clip.vals?.[y]?.[x];
    const r = at.r + (transpose ? x : y), c = at.c + (transpose ? y : x);
    if (r >= LIMITS.rows || c >= LIMITS.cols) continue;
    if (skipBlanks && (!src || (src.v == null && !src.f))) continue;
    const k = addr(r, c), dst = s.cells[k];
    const keepFmt = (o: Cell, from?: Cell | null) => { if (from?.fmt) o.fmt = from.fmt; else delete o.fmt; if (from?.nf) o.nf = from.nf; else delete o.nf; if (from?.st) o.st = from.st; else delete o.st; return o; };
    const shifted = src?.f ? shiftFormula(src.f, r - (clip.from.r + y), c - (clip.from.c + x)) : undefined;
    switch (mode) {
      case "all": up[k] = src ? (shifted ? { ...src, f: shifted } : { ...src }) : null; break;
      case "noBorders": { const o: Cell | null = src ? (shifted ? { ...src, f: shifted } : { ...src }) : null; if (o?.st) { const st = { ...o.st }; delete st.bt; delete st.bb; delete st.bl; delete st.br; o.st = Object.keys(st).length ? st : undefined; if (!o.st) delete o.st; } up[k] = o; break; }
      case "values": case "valuesFormats": {
        const v0 = val !== undefined ? val : src?.v ?? null;
        const v = v0 instanceof FErr ? v0.code : v0;
        const o: Cell = mode === "values" ? { ...(dst ?? { v: null }), v } : keepFmt({ v }, src);
        delete o.f; delete o.ppl;
        up[k] = o; break;
      }
      case "formulas": { const o: Cell = { ...(dst ?? { v: null }), v: src?.f ? null : src?.v ?? null }; if (shifted) o.f = shifted; else delete o.f; if (src?.ppl) o.ppl = src.ppl; else delete o.ppl; up[k] = o; break; }
      case "formats": { const o: Cell = keepFmt({ ...(dst ?? { v: null }) }, src); up[k] = o; break; }
    }
  }
  return setCells(wb, si, up);
}

// ── ลบข้อมูลซ้ำ ──
export function removeDuplicates(wb: Workbook, si: number, rg: Rect, cols: number[], hasHeader: boolean): { wb: Workbook; removed: number; kept: number } {
  const s = wb.sheets[si];
  const eng = new Engine(wb);
  const from = hasHeader ? rg.r1 + 1 : rg.r1;
  const seen = new Set<string>(); const keep: number[] = [];
  for (let r = from; r <= rg.r2; r++) {
    const key = cols.map((c) => { const v = eng.value(si, r, c); return v instanceof FErr ? v.code : typeof v === "string" ? v.trim().toLowerCase() : String(v ?? ""); }).join("\u0001");
    if (seen.has(key)) continue; seen.add(key); keep.push(r);
  }
  const removed = rg.r2 - from + 1 - keep.length;
  if (!removed) return { wb, removed: 0, kept: keep.length };
  const cells: Record<string, Cell> = {};
  const inRg = (p: { r: number; c: number }) => p.r >= from && p.r <= rg.r2 && p.c >= rg.c1 && p.c <= rg.c2;
  for (const [k, c] of Object.entries(s.cells)) if (!inRg(parseAddr(k)!)) cells[k] = c;
  keep.forEach((oldR, i) => {
    const newR = from + i;
    for (let c = rg.c1; c <= rg.c2; c++) { const cell = s.cells[addr(oldR, c)]; if (cell) cells[addr(newR, c)] = cell.f ? { ...cell, f: shiftFormula(cell.f, newR - oldR, 0) } : cell; }
  });
  return { wb: withSheet(wb, si, (x) => ({ ...x, cells })), removed, kept: keep.length };
}

// ── แยกข้อความเป็นคอลัมน์ ──
export type SplitOpts = { mode: "delim"; delims: string[]; consecutive?: boolean; quote?: boolean } | { mode: "fixed"; breaks: number[] };
export function splitText(t: string, o: SplitOpts): string[] {
  if (o.mode === "fixed") { const bs = [...new Set(o.breaks)].filter((b) => b > 0).sort((a, b) => a - b); const out: string[] = []; let p = 0; for (const b of bs) { out.push(t.slice(p, b)); p = b; } out.push(t.slice(p)); return out.map((x) => x.trim()); }
  const ds = o.delims.filter(Boolean); if (!ds.length) return [t];
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (o.quote !== false && ch === '"') { if (q && t[i + 1] === '"') { cur += '"'; i++; continue; } q = !q; continue; }
    const d = !q && ds.find((x) => t.startsWith(x, i));
    if (d) { out.push(cur); cur = ""; i += d.length - 1; continue; }
    cur += ch;
  }
  out.push(cur);
  return o.consecutive ? out.filter((x, i) => x !== "" || i === 0) : out;
}
export function textToColumns(wb: Workbook, si: number, col: number, r1: number, r2: number, o: SplitOpts): { wb: Workbook; width: number } {
  const s = wb.sheets[si];
  const up: Record<string, Cell | null> = {};
  let width = 1;
  for (let r = r1; r <= r2; r++) {
    const cell = s.cells[addr(r, col)];
    if (!cell || cell.f || cell.v == null) continue;
    const parts = splitText(String(cell.v), o);
    width = Math.max(width, parts.length);
    parts.forEach((p, i) => { if (col + i >= LIMITS.cols) return; const c = cellFromInput(p.trim()); const prev = s.cells[addr(r, col + i)]; up[addr(r, col + i)] = c ? { ...c, ...(prev?.st ? { st: prev.st } : {}) } : prev?.st ? { v: null, st: prev.st } : null; });
  }
  return { wb: setCells(wb, si, up), width };
}

// ── ค้นหา / แทนที่ ──
export type FindOpts = { q: string; matchCase?: boolean; whole?: boolean; lookIn?: "formulas" | "values"; scope?: "sheet" | "workbook"; si: number };
export type Hit = { si: number; r: number; c: number; text: string };
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function findRe(o: FindOpts, global = false): RegExp {
  // รองรับ * ? แบบ Excel (~ = ตัวจริง)
  let src = ""; const q = o.q;
  for (let i = 0; i < q.length; i++) { const ch = q[i]; if (ch === "~" && "*?~".includes(q[i + 1] ?? "")) { src += escRe(q[++i]); continue; } src += ch === "*" ? ".*" : ch === "?" ? "." : escRe(ch); }
  return new RegExp(o.whole ? `^${src}$` : src, (o.matchCase ? "" : "i") + (global ? "g" : "") + "s");
}
export function findAll(wb: Workbook, o: FindOpts, eng?: Engine): Hit[] {
  if (!o.q) return [];
  const re = findRe(o);
  const e = eng ?? new Engine(wb);
  const out: Hit[] = [];
  const list = o.scope === "workbook" ? wb.sheets.map((_, i) => i) : [o.si];
  for (const i of list) {
    const keys = Object.keys(wb.sheets[i].cells).map((k) => ({ k, p: parseAddr(k)! })).sort((a, b) => a.p.r - b.p.r || a.p.c - b.p.c);
    for (const { k, p } of keys) {
      const cell = wb.sheets[i].cells[k];
      const text = o.lookIn === "values" ? (() => { const v = e.value(i, p.r, p.c); return v instanceof FErr ? v.code : v == null ? "" : String(v); })() : editText(cell);
      if (text !== "" && re.test(text)) out.push({ si: i, r: p.r, c: p.c, text });
    }
  }
  return out;
}
/** แทนที่ในช่องเดียว · คืน Cell ใหม่ (หรือ null ถ้าไม่ตรง) */
export function replaceIn(cell: Cell, o: FindOpts, rep: string): Cell | null {
  const re = findRe(o, true);
  const text = editText(cell);
  if (!text) return null;
  re.lastIndex = 0;
  if (!re.test(text)) return null;
  re.lastIndex = 0;
  const next = o.whole ? rep : text.replace(re, () => rep);
  const c = cellFromInput(next, cell.fmt);
  const out: Cell = c ?? { v: null };
  if (cell.st) out.st = cell.st;
  if (cell.nf) out.nf = cell.nf;
  if (!out.fmt && cell.fmt && !c?.fmt) out.fmt = cell.fmt;
  return out;
}
export function replaceAll(wb: Workbook, o: FindOpts, rep: string, canEdit: (si: number, r: number, c: number) => boolean = () => true): { wb: Workbook; count: number } {
  let out = wb, count = 0;
  const list = o.scope === "workbook" ? wb.sheets.map((_, i) => i) : [o.si];
  for (const i of list) {
    const up: Record<string, Cell | null> = {};
    for (const [k, cell] of Object.entries(out.sheets[i].cells)) {
      const p = parseAddr(k)!;
      if (!canEdit(i, p.r, p.c)) continue;
      const n = replaceIn(cell, { ...o, lookIn: "formulas" }, rep);
      if (n) { up[k] = n; count++; }
    }
    if (Object.keys(up).length) out = setCells(out, i, up);
  }
  return { wb: out, count };
}

// ── ไปที่แบบพิเศษ ──
export type SpecialKind = "blanks" | "formulas" | "constants" | "errors" | "numbers" | "text";
/** ช่องที่ตรงเงื่อนไขในช่วง → รวมเป็นแถบต่อเนื่องในแต่ละแถว */
export function goSpecial(wb: Workbook, si: number, rg: Rect, kind: SpecialKind, eng?: Engine): Rect[] {
  const s = wb.sheets[si], e = eng ?? new Engine(wb);
  const out: Rect[] = [];
  const area = (rg.r2 - rg.r1 + 1) * (rg.c2 - rg.c1 + 1);
  if (area > 200_000) return out;
  for (let r = rg.r1; r <= rg.r2; r++) {
    let run: Rect | null = null;
    for (let c = rg.c1; c <= rg.c2; c++) {
      const cell = s.cells[addr(r, c)];
      let ok = false;
      if (kind === "blanks") ok = !cell || (cell.v == null && !cell.f) || cell.v === "";
      else if (kind === "formulas") ok = !!cell?.f;
      else if (kind === "constants") ok = !!cell && !cell.f && cell.v != null && cell.v !== "";
      else if (kind === "errors") ok = !!cell && e.value(si, r, c) instanceof FErr;
      else if (kind === "numbers") ok = !!cell && !cell.f && typeof cell.v === "number";
      else if (kind === "text") ok = !!cell && !cell.f && typeof cell.v === "string" && cell.v !== "";
      if (ok) { if (run && run.c2 === c - 1) run.c2 = c; else { run = { r1: r, r2: r, c1: c, c2: c }; out.push(run); } }
      if (out.length > 5000) return out;
    }
  }
  return out;
}

// ── Flash Fill (เดารูปแบบจาก 1–2 ตัวอย่าง) ──
type Atom = { id: string; get: (src: string[]) => string };
function flashAtoms(ncols: number): Atom[] {
  const atoms: Atom[] = [];
  const cases: [string, (s: string) => string][] = [["", (s) => s], ["U", (s) => s.toUpperCase()], ["L", (s) => s.toLowerCase()], ["P", (s) => s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())]];
  const toks = (s: string) => s.split(/[\s,;\-_/@.|:()]+/).filter(Boolean);
  for (let c = 0; c < ncols; c++) {
    for (const [cn, cf] of cases) {
      atoms.push({ id: `c${c}${cn}`, get: (src) => cf(src[c] ?? "") });
      for (let k = 0; k < 6; k++) {
        atoms.push({ id: `c${c}t${k}${cn}`, get: (src) => cf(toks(src[c] ?? "")[k] ?? "") });
        atoms.push({ id: `c${c}t-${k + 1}${cn}`, get: (src) => { const t = toks(src[c] ?? ""); return cf(t[t.length - 1 - k] ?? ""); } });
      }
    }
    for (let k = 0; k < 4; k++) atoms.push({ id: `c${c}i${k}`, get: (src) => (toks(src[c] ?? "")[k] ?? "").slice(0, 1).toUpperCase() });
    atoms.push({ id: `c${c}dig`, get: (src) => (src[c] ?? "").replace(/\D+/g, "") });
    atoms.push({ id: `c${c}alpha`, get: (src) => (src[c] ?? "").replace(/[\d\s]+/g, " ").trim() });
    for (let n = 1; n <= 6; n++) { atoms.push({ id: `c${c}l${n}`, get: (src) => (src[c] ?? "").slice(0, n) }); atoms.push({ id: `c${c}r${n}`, get: (src) => (src[c] ?? "").slice(-n) }); }
  }
  return atoms;
}
type Prog = ({ lit: string } | { atom: Atom })[];
/** แยกตัวอย่างเป็นลำดับ ชิ้นส่วน (atom) + ข้อความคงที่ — คืนหลายแบบเรียงจากดีสุด */
function synth(example: string, src: string[], atoms: Atom[], limit = 40): Prog[] {
  const vals = atoms.map((a) => ({ a, v: a.get(src) })).filter((x) => x.v !== "");
  const out: Prog[] = [];
  const go = (pos: number, acc: Prog) => {
    if (out.length >= limit) return;
    if (pos === example.length) { out.push(acc); return; }
    const opts = vals.filter((x) => example.startsWith(x.v, pos)).sort((p, q) => q.v.length - p.v.length);
    for (const x of opts.slice(0, 6)) go(pos + x.v.length, [...acc, { atom: x.a }]);
    // ข้อความคงที่ 1 ตัวอักษร (รวมกับก่อนหน้า)
    const last = acc[acc.length - 1];
    const ch = example[pos];
    go(pos + 1, last && "lit" in last ? [...acc.slice(0, -1), { lit: last.lit + ch }] : [...acc, { lit: ch }]);
  };
  go(0, []);
  const score = (p: Prog) => p.reduce((s, x) => s + ("lit" in x ? x.lit.length * 3 : 1), 0);
  return out.sort((a, b) => score(a) - score(b));
}
const runProg = (p: Prog, src: string[]) => p.map((x) => ("lit" in x ? x.lit : x.atom.get(src))).join("");
/** เติมคอลัมน์ col (แถว r1..r2) จากตัวอย่างที่พิมพ์ไว้ · คอลัมน์ต้นทาง = คอลัมน์ข้าง ๆ ที่มีข้อมูล */
export function flashFill(wb: Workbook, si: number, col: number, r1: number, r2: number): { wb: Workbook; filled: number } | null {
  const s = wb.sheets[si], eng = new Engine(wb);
  const ex = extent(s);
  const srcCols: number[] = [];
  for (let c = 0; c < ex.cols; c++) if (c !== col && Array.from({ length: r2 - r1 + 1 }, (_, i) => s.cells[addr(r1 + i, c)]).some((x) => x && x.v != null)) srcCols.push(c);
  if (!srcCols.length) return null;
  const srcOf = (r: number) => srcCols.map((c) => { const v = eng.value(si, r, c); return v == null || v instanceof FErr ? "" : String(v); });
  const examples: { r: number; v: string }[] = [];
  for (let r = r1; r <= r2 && examples.length < 3; r++) { const c = s.cells[addr(r, col)]; if (c && !c.f && c.v != null && c.v !== "") examples.push({ r, v: String(c.v) }); }
  if (!examples.length) return null;
  const atoms = flashAtoms(srcCols.length);
  const cands = synth(examples[0].v, srcOf(examples[0].r), atoms);
  const prog = cands.find((p) => p.some((x) => "atom" in x) && examples.every((e) => runProg(p, srcOf(e.r)) === e.v));
  if (!prog) return null;
  const up: Record<string, Cell | null> = {};
  let filled = 0;
  for (let r = r1; r <= r2; r++) {
    const c = s.cells[addr(r, col)];
    if (c && (c.v != null || c.f)) continue;
    const src = srcOf(r);
    if (src.every((x) => x === "")) continue;
    const v = runProg(prog, src);
    if (v === "") continue;
    up[addr(r, col)] = { ...(c ?? {}), v };
    filled++;
  }
  return { wb: setCells(wb, si, up), filled };
}

// ── ชีต: ย้าย · ซ่อน ──
export function moveSheet(wb: Workbook, from: number, to: number): Workbook {
  if (from === to || from < 0 || to < 0 || from >= wb.sheets.length || to >= wb.sheets.length) return wb;
  const sheets = [...wb.sheets]; const [x] = sheets.splice(from, 1); sheets.splice(to, 0, x);
  return { ...wb, sheets };
}
