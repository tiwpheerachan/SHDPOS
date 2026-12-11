// =====================================================================
// ชีตใหญ่แบบก้อนแถว (0167) — ฟังก์ชันล้วน (ทดสอบในหน่วยความจำได้ · ไม่แตะฐานข้อมูล)
//   meta  = สมุดงานที่ไม่มีช่อง: { ...คุณสมบัติสมุดงาน, _blk:{rows}, sheets:[{ ...คุณสมบัติชีต, name, _k, cells:{} }] }
//   ก้อน  = { k: กุญแจชีต, b: เลขก้อน (= floor(แถว / rows)), cells: ช่องของแถวในก้อน }
//   ประกอบกลับ = meta + ก้อนล่าสุดของทุก (k, b) → สมุดงานเดิมทุกไบต์ (ไม่มี _k / _blk)
//   บันทึก = จับคู่ชีตใหม่ ↔ กุญแจเดิมตาม patch (diffWorkbooks: from = ชื่อเดิม) → เขียนเฉพาะก้อนที่มีช่องเปลี่ยน + ชีตใหม่ทั้งชีต
// =====================================================================
import type { WbPatch } from "./history";

/** ไฟล์ใหญ่กว่านี้เก็บเป็นก้อน (สร้างใหม่ / บันทึกครั้งถัดไปของไฟล์เดิม) — ไม่เกินนี้เก็บแบบเดิม */
export const BLOCK_MIN_CELLS = 50_000;
/** ช่องโดยประมาณต่อก้อน (แถวต่อก้อน = ช่องนี้ ÷ จำนวนคอลัมน์ · 50–500 แถว) */
export const BLOCK_CELLS = 5_000;
export const BLOCK_ROWS_MIN = 50, BLOCK_ROWS_MAX = 500;

type AnyCell = Record<string, unknown>;
export type BlkSheet = Record<string, unknown> & { name: string; cells: Record<string, AnyCell> };
export type BlkWb = Record<string, unknown> & { sheets: BlkSheet[] };
export type MetaSheet = Record<string, unknown> & { name: string; _k: string; cells: Record<string, never> };
export type MetaWb = Record<string, unknown> & { _blk: { rows: number }; sheets: MetaSheet[] };
export type Block = { k: string; b: number; cells: Record<string, AnyCell> };

const ADDR = /^[A-Z]{1,3}([1-9][0-9]{0,6})$/;
/** แถว (0-based) ของที่อยู่ช่อง · ผิดรูป = -1 */
export const rowOf = (a: string) => { const m = ADDR.exec(a); return m ? Number(m[1]) - 1 : -1; };
const colsOf = (s: BlkSheet) => { let c = 0; for (const k in s.cells) { const m = /^([A-Z]{1,3})/.exec(k); if (!m) continue; let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; if (n > c) c = n; } return c; };

/** แถวต่อก้อนของสมุดงาน (ตามชีตที่กว้างที่สุด) — คงที่ตลอดอายุไฟล์ */
export function blockRowsFor(wb: BlkWb): number {
  const cols = Math.max(1, ...wb.sheets.map(colsOf));
  return Math.max(BLOCK_ROWS_MIN, Math.min(BLOCK_ROWS_MAX, Math.floor(BLOCK_CELLS / cols)));
}
export const isMeta = (x: unknown): x is MetaWb => !!x && typeof x === "object" && !!(x as MetaWb)._blk && Array.isArray((x as MetaWb).sheets);

/** กุญแจชีตใหม่ (สั้น · ไม่ซ้ำกับที่มี) */
export function newKey(taken: Set<string>): string {
  for (;;) {
    const k = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    if (!taken.has(k)) { taken.add(k); return k; }
  }
}

/** สมุดงาน → meta (ไม่มีช่อง) ด้วยกุญแจชีตตามลำดับ */
export function metaOf(wb: BlkWb, keys: string[], rows: number): MetaWb {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(wb)) if (k !== "sheets" && k !== "_blk") out[k] = v;
  const sheets = wb.sheets.map((s, i) => {
    const m: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(s)) if (k !== "cells" && k !== "_k") m[k] = v;
    return { ...m, name: s.name, _k: keys[i], cells: {} } as MetaSheet;
  });
  return { ...out, _blk: { rows }, sheets } as MetaWb;
}

/** ช่องของชีต → ก้อน (เฉพาะเลขก้อนใน only · ไม่ส่ง = ทุกก้อนที่มีช่อง) · ก้อนใน only ที่ไม่มีช่องแล้ว = ก้อนว่าง {} (ลบของเดิม) */
export function blocksOfSheet(k: string, cells: Record<string, AnyCell>, rows: number, only?: Set<number>): Block[] {
  const by = new Map<number, Record<string, AnyCell>>();
  if (only) for (const b of only) by.set(b, {});
  for (const a in cells) {
    const r = rowOf(a); if (r < 0) continue;
    const b = Math.floor(r / rows);
    if (only && !only.has(b)) continue;
    let o = by.get(b); if (!o) { o = {}; by.set(b, o); }
    o[a] = cells[a];
  }
  return [...by].sort((x, y) => x[0] - y[0]).map(([b, c]) => ({ k, b, cells: c }));
}

/** meta + ก้อน → สมุดงาน (ไม่มี _k / _blk) · ก้อนของกุญแจที่ไม่อยู่ใน meta (ชีตที่ลบแล้ว) ถูกข้าม */
export function assemble(meta: MetaWb, blocks: Iterable<{ sheet_key?: string; k?: string; cells: Record<string, AnyCell> | null }>): BlkWb {
  const cellsBy = new Map<string, Record<string, AnyCell>>();
  for (const s of meta.sheets) cellsBy.set(s._k, {});
  for (const bl of blocks) {
    const tgt = cellsBy.get(String(bl.sheet_key ?? bl.k ?? ""));
    if (!tgt || !bl.cells) continue;
    for (const a in bl.cells) tgt[a] = bl.cells[a];
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) if (k !== "sheets" && k !== "_blk") out[k] = v;
  const sheets = meta.sheets.map((s) => {
    const m: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(s)) if (k !== "_k" && k !== "cells") m[k] = v;
    return { ...m, name: s.name, cells: cellsBy.get(s._k)! } as BlkSheet;
  });
  return { ...out, sheets } as BlkWb;
}

/** สมุดงานใหม่ทั้งไฟล์ → meta + ก้อนทั้งหมด (สร้างไฟล์ / เปลี่ยน inline เป็น blocks) */
export function splitWorkbook(wb: BlkWb, rows = blockRowsFor(wb)): { meta: MetaWb; blocks: Block[]; rows: number } {
  const taken = new Set<string>();
  const keys = wb.sheets.map(() => newKey(taken));
  return { meta: metaOf(wb, keys, rows), blocks: wb.sheets.flatMap((s, i) => blocksOfSheet(keys[i], s.cells, rows)), rows };
}

/** บันทึก: meta เดิม (กุญแจ) + สมุดงานใหม่ + patch (diffWorkbooks เดิม → ใหม่) → meta ใหม่ + ก้อนที่ต้องเขียน
 *  ชีตเดิม (patch.from) ใช้กุญแจเดิม + เขียนเฉพาะก้อนที่มีช่องเปลี่ยน · ชีตใหม่ = กุญแจใหม่ + ทุกก้อน · ชีตที่ลบ = ไม่อยู่ใน meta ใหม่ (ก้อนเก่าถูกข้ามตอนประกอบ) */
export function planCommit(oldMeta: MetaWb, wb: BlkWb, patch: WbPatch): { meta: MetaWb; blocks: Block[] } {
  const rows = oldMeta._blk.rows;
  const keyByName = new Map(oldMeta.sheets.map((s) => [s.name, s._k]));
  const taken = new Set(oldMeta.sheets.map((s) => s._k));
  const used = new Set<string>();
  const keys: string[] = [], blocks: Block[] = [];
  wb.sheets.forEach((s, j) => {
    const p = patch.s[j];
    if (!p || p.n !== s.name) throw Error(`block_plan_mismatch:${j}`);
    const old = p.from != null ? keyByName.get(p.from) : undefined;
    if (p.from != null && !old) throw Error(`block_plan_missing_sheet:${p.from}`);
    if (old && !used.has(old)) {
      used.add(old); keys.push(old);
      const touched = new Set<number>();
      for (const a of Object.keys(p.cells ?? {})) { const r = rowOf(a); if (r >= 0) touched.add(Math.floor(r / rows)); }
      if (touched.size) blocks.push(...blocksOfSheet(old, s.cells, rows, touched));
    } else {
      const k = newKey(taken); keys.push(k);
      blocks.push(...blocksOfSheet(k, s.cells, rows));
    }
  });
  return { meta: metaOf(wb, keys, rows), blocks };
}

/** แบ่งก้อนเป็นชุดละไม่เกิน ~maxBytes (JSON) สำหรับส่งหลายคำขอ */
export function batchBlocks(blocks: Block[], maxBytes = 3 * 1024 * 1024): Block[][] {
  const out: Block[][] = []; let cur: Block[] = [], size = 0;
  for (const b of blocks) {
    const n = JSON.stringify(b.cells).length + 64;
    if (cur.length && size + n > maxBytes) { out.push(cur); cur = []; size = 0; }
    cur.push(b); size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}
export const blocksBytes = (blocks: Block[]) => blocks.reduce((n, b) => n + JSON.stringify(b.cells).length + 64, 0);
