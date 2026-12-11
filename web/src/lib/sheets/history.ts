// =====================================================================
// ประวัติชีตงาน — เทียบเวอร์ชัน (ส่วนต่างระดับช่อง) · patch สำหรับสร้างเวอร์ชันย้อนหลัง · ย้อน/กู้คืนแบบสามทาง
//   ใช้ฝั่งเซิร์ฟเวอร์ (/api/admin/sheets) — ตัวแก้ชีตส่งข้อมูลทั้งไฟล์เหมือนเดิม ส่วนต่างคำนวณที่เซิร์ฟเวอร์เท่านั้น
//   ไม่ผูกกับรูปร่างของช่อง/ชีต: ช่อง = อ็อบเจ็กต์ใดก็ได้ (v, f, fmt, รูปแบบ…) · คุณสมบัติชีต = ทุกคีย์ยกเว้น name/cells
// =====================================================================
import { changedKeys } from "./model";

export type AnyCell = Record<string, unknown> & { v?: unknown; f?: unknown };
export type AnySheet = Record<string, unknown> & { name: string; cells: Record<string, AnyCell> };
export type AnyWb = Record<string, unknown> & { sheets: AnySheet[] };

/** patch จากเวอร์ชันก่อน: ลำดับชีตใหม่ + มาจากชีตเดิมชื่ออะไร + คุณสมบัติ (เต็ม เมื่อเปลี่ยน) + ช่องที่เปลี่ยน (null = ลบ) */
export type SheetPatch = { n: string; from: string | null; meta?: Record<string, unknown>; cells?: Record<string, AnyCell | null> };
export type WbPatch = { s: SheetPatch[]; wb?: Record<string, unknown> };

export type ChangeKind = "cell" | "sheet_add" | "sheet_delete" | "sheet_rename" | "sheet_props" | "rows_insert" | "rows_delete" | "cols_insert" | "cols_delete" | "bulk";
export type ChangeRow = {
  kind: ChangeKind; sheet_name: string | null; cell?: string | null;
  old_value?: string | null; old_formula?: string | null; new_value?: string | null; new_formula?: string | null;
  old_cell?: AnyCell | null; new_cell?: AnyCell | null; detail?: Record<string, unknown> | null;
};

/** แก้เกินเท่านี้ในครั้งเดียว → เก็บเป็นสรุป 1 แถว + ภาพเต็ม (ย้อนทั้งครั้ง/กู้คืนได้ แต่ย้อนรายช่องไม่ได้) */
export const MAX_CELL_ROWS = 2000;
/** เก็บภาพเต็มทุก N เวอร์ชัน (สร้างเวอร์ชันย้อนหลังได้เร็ว ไม่ต้องไล่ patch ยาว) */
export const SNAPSHOT_EVERY = 20;
/** ชีตใหญ่กว่านี้ใช้ทางลัด (เทียบเฉพาะช่องที่แก้) — ไม่เกินนี้ทำเหมือนเดิมทุกอย่าง */
export const BIG_SHEET = 50_000;

// ── ตัวช่วย ────────────────────────────────────────────────────
export function stable(x: unknown): string {
  if (x === undefined) return "";
  if (x === null || typeof x !== "object") return JSON.stringify(x);
  if (Array.isArray(x)) return `[${x.map(stable).join(",")}]`;
  const o = x as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(",")}}`;
}
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
const clone = <T,>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
export function cellText(c: AnyCell | null | undefined): string | null {
  if (!c || c.v == null) return null;
  return typeof c.v === "string" ? c.v.slice(0, 500) : String(c.v);
}
export const cellFormula = (c: AnyCell | null | undefined): string | null => (c && typeof c.f === "string" && c.f ? `=${c.f}`.slice(0, 1000) : null);
const metaOf = (s: AnySheet): Record<string, unknown> => { const m: Record<string, unknown> = {}; for (const [k, v] of Object.entries(s)) if (k !== "name" && k !== "cells") m[k] = v; return m; };
const wbMetaOf = (w: AnyWb): Record<string, unknown> => { const m: Record<string, unknown> = {}; for (const [k, v] of Object.entries(w)) if (k !== "sheets") m[k] = v; return m; };
const ADDR = /^([A-Z]{1,3})([1-9][0-9]{0,6})$/;
const colIdx = (s: string) => { let n = 0; for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const colNm = (c: number) => { let s = "", n = c + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

/** จับคู่ชีตเดิม ↔ ใหม่: ชื่อตรงกัน → คู่เดียวกัน · ไม่ตรงแต่อยู่ตำแหน่งเดียวกัน → เปลี่ยนชื่อ · ที่เหลือ = เพิ่ม/ลบ */
export function matchSheets(a: AnySheet[], b: AnySheet[]): { pairs: [number, number][]; added: number[]; removed: number[] } {
  const aBy = new Map(a.map((s, i) => [s.name, i]));
  const usedA = new Set<number>(), pairs: [number, number][] = [], unB: number[] = [];
  b.forEach((s, j) => { const i = aBy.get(s.name); if (i != null && !usedA.has(i)) { usedA.add(i); pairs.push([i, j]); } else unB.push(j); });
  const unA = a.map((_, i) => i).filter((i) => !usedA.has(i));
  const added: number[] = [];
  for (const j of unB) {
    const k = unA.indexOf(j) >= 0 ? j : unA.length === 1 && unB.length === 1 ? unA[0] : -1;
    if (k >= 0) { pairs.push([k, j]); unA.splice(unA.indexOf(k), 1); } else added.push(j);
  }
  return { pairs, added, removed: unA };
}

// ── ตรวจการแทรก/ลบแถว-คอลัมน์ (สรุปให้อ่านง่าย — รายการช่องยังเก็บครบ) ──────────────
function shiftSummary(a: AnySheet, b: AnySheet): ChangeRow[] {
  const out: ChangeRow[] = [];
  for (const axis of ["rows", "cols"] as const) {
    const sig = (s: AnySheet) => {
      const m = new Map<number, string[]>();
      for (const [k, c] of Object.entries(s.cells)) {
        const p = ADDR.exec(k); if (!p) continue;
        const r = Number(p[2]) - 1, col = colIdx(p[1]);
        const [key, sub] = axis === "rows" ? [r, col] : [col, r];
        const arr = m.get(key) ?? []; arr.push(`${sub}:${c && typeof c.f === "string" && c.f ? "=" : stable(c?.v)}`); m.set(key, arr);
      }
      const o = new Map<number, string>(); for (const [k, v] of m) o.set(k, v.sort().join("|")); return o;
    };
    const sa = sig(a), sb = sig(b);
    const max = Math.max(0, ...sa.keys(), ...sb.keys()) + 1;
    let r0 = -1; for (let r = 0; r < max; r++) if ((sa.get(r) ?? "") !== (sb.get(r) ?? "")) { r0 = r; break; }
    if (r0 < 0) continue;
    const tryShift = (k: number) => { // k>0 แทรก k ที่ r0 · k<0 ลบ |k| ที่ r0
      let ok = 0, tot = 0;
      for (let r = r0; r < max; r++) { const x = sa.get(r); if (!x) continue; if (k < 0 && r < r0 - k) continue; tot++; if (sb.get(r + k) === x) ok++; }
      return tot >= 2 && ok / tot >= 0.9;
    };
    for (let k = 1; k <= 50; k++) {
      if (tryShift(k)) { out.push({ kind: axis === "rows" ? "rows_insert" : "cols_insert", sheet_name: b.name, detail: { at: axis === "rows" ? r0 + 1 : colNm(r0), count: k } }); break; }
      if (tryShift(-k)) { out.push({ kind: axis === "rows" ? "rows_delete" : "cols_delete", sheet_name: b.name, detail: { at: axis === "rows" ? r0 + 1 : colNm(r0), count: k } }); break; }
    }
  }
  return out;
}

/** เทียบสองเวอร์ชัน → patch (สร้าง b จาก a) + รายการเปลี่ยนแปลงสำหรับแสดง/ค้นหา/ย้อนรายช่อง */
export function diffWorkbooks(a: AnyWb, b: AnyWb): { patch: WbPatch; changes: ChangeRow[]; cellsChanged: number; bulk: boolean; empty: boolean } {
  const { pairs, added, removed } = matchSheets(a.sheets, b.sheets);
  const fromOf = new Map(pairs.map(([i, j]) => [j, i]));
  const cellRows: ChangeRow[] = [], structural: ChangeRow[] = [];
  let cellsChanged = 0, orderChanged = a.sheets.length !== b.sheets.length;
  const s: SheetPatch[] = b.sheets.map((sb, j) => {
    const i = fromOf.get(j);
    if (i == null) {
      cellsChanged += Object.keys(sb.cells).length;
      structural.push({ kind: "sheet_add", sheet_name: sb.name, detail: { cells: Object.keys(sb.cells).length } });
      return { n: sb.name, from: null, meta: clone(metaOf(sb)), cells: clone(sb.cells) };
    }
    if (i !== j) orderChanged = true;
    const sa = a.sheets[i];
    const p: SheetPatch = { n: sb.name, from: sa.name };
    if (sa.name !== sb.name) structural.push({ kind: "sheet_rename", sheet_name: sb.name, detail: { from: sa.name } });
    const ma = metaOf(sa), mb = metaOf(sb);
    if (!same(ma, mb)) {
      p.meta = clone(mb);
      const keys = [...new Set([...Object.keys(ma), ...Object.keys(mb)])].filter((k) => !same(ma[k], mb[k]));
      structural.push({ kind: "sheet_props", sheet_name: sb.name, detail: { keys } });
    }
    const delta: Record<string, AnyCell | null> = {};
    let n = 0;
    // ชีตใหญ่: รู้คีย์ที่แก้จากสายการคัดลอก (lib/sheets/model copyCells) → เทียบเฉพาะคีย์นั้น · ไม่รู้ = เทียบทั้งชีตตามเดิม
    const known = changedKeys(sa.cells, sb.cells);
    for (const k of known ?? new Set([...Object.keys(sa.cells), ...Object.keys(sb.cells)])) {
      const ca = sa.cells[k] ?? null, cb = sb.cells[k] ?? null;
      if (same(ca, cb)) continue;
      delta[k] = cb ? clone(cb) : null; n++;
      cellRows.push({ kind: "cell", sheet_name: sb.name, cell: k, old_value: cellText(ca), old_formula: cellFormula(ca), new_value: cellText(cb), new_formula: cellFormula(cb), old_cell: ca, new_cell: cb });
    }
    // สรุปแทรก/ลบแถว-คอลัมน์ต้องไล่ทั้งชีต — ชีตเกิน 50,000 ช่องที่รู้คีย์ที่แก้ (แก้รายช่อง) ข้ามได้ · รายการช่องยังเก็บครบ
    if (n) { p.cells = delta; cellsChanged += n; if (n >= 10 && !(known && Object.keys(sa.cells).length > BIG_SHEET)) structural.push(...shiftSummary(sa, sb)); }
    return p;
  });
  for (const i of removed) { cellsChanged += Object.keys(a.sheets[i].cells).length; structural.push({ kind: "sheet_delete", sheet_name: a.sheets[i].name, detail: { cells: Object.keys(a.sheets[i].cells).length } }); }
  const patch: WbPatch = { s };
  const wa = wbMetaOf(a), wbm = wbMetaOf(b);
  if (!same(wa, wbm)) patch.wb = clone(wbm);
  const bulk = cellRows.length > MAX_CELL_ROWS;
  const changes = bulk ? [...structural, { kind: "bulk" as const, sheet_name: null, detail: { cells: cellRows.length } }] : [...structural, ...cellRows];
  const empty = !changes.length && !orderChanged && !patch.wb && !added.length;
  return { patch, changes, cellsChanged, bulk, empty };
}

/** สร้างเวอร์ชันถัดไปจากเวอร์ชันก่อน + patch */
export function applyPatch(a: AnyWb, p: WbPatch): AnyWb {
  const by = new Map(a.sheets.map((s) => [s.name, s]));
  const sheets = p.s.map((sp) => {
    const base = sp.from != null ? by.get(sp.from) : null;
    if (sp.from != null && !base) throw Error(`patch_missing_sheet:${sp.from}`);
    const meta = sp.meta ? clone(sp.meta) : base ? clone(metaOf(base)) : {};
    const cells: Record<string, AnyCell> = base ? clone(base.cells) : {};
    for (const [k, c] of Object.entries(sp.cells ?? {})) { if (c == null) delete cells[k]; else cells[k] = clone(c); }
    return { ...meta, name: sp.n, cells } as AnySheet;
  });
  const out: AnyWb = { ...(p.wb ? clone(p.wb) : clone(wbMetaOf(a))), sheets };
  return out;
}

// ── ย้อนแบบสามทาง (ปัจจุบัน · ค่าที่เวอร์ชันนั้นตั้ง · ค่าก่อนหน้า) ───────────────────
export type Conflict = { kind: "cell" | "sheet" | "props"; sheet: string; cell?: string; expected: string | null; current: string | null; to: string | null; reason?: string };
export type RevertMode = "check" | "skip" | "force";
const show = (c: AnyCell | null | undefined) => cellFormula(c) ?? cellText(c);

/** ย้อนช่องเดียว: ตั้งช่องเป็น old ถ้าปัจจุบันยังเป็น expect (หรือบังคับ) */
export function revertCells(cur: AnyWb, items: { sheet: string; cell: string; expect: AnyCell | null; to: AnyCell | null }[], mode: RevertMode): { wb: AnyWb; applied: number; conflicts: Conflict[] } {
  const wb = clone(cur);
  const conflicts: Conflict[] = []; let applied = 0;
  for (const it of items) {
    const sh = wb.sheets.find((s) => s.name === it.sheet);
    if (!sh) { conflicts.push({ kind: "sheet", sheet: it.sheet, cell: it.cell, expected: show(it.expect), current: null, to: show(it.to), reason: "sheet_missing" }); continue; }
    const now = sh.cells[it.cell] ?? null;
    if (same(now, it.to)) continue; // เป็นค่าเดิมอยู่แล้ว
    if (!same(now, it.expect)) { conflicts.push({ kind: "cell", sheet: it.sheet, cell: it.cell, expected: show(it.expect), current: show(now), to: show(it.to) }); if (mode !== "force") continue; }
    if (it.to == null) delete sh.cells[it.cell]; else sh.cells[it.cell] = clone(it.to);
    applied++;
  }
  return { wb, applied, conflicts };
}

/** ย้อนการบันทึกทั้งครั้ง: prev = เวอร์ชัน n-1 · ver = เวอร์ชัน n · cur = ล่าสุด */
export function revertVersion(cur: AnyWb, prev: AnyWb, ver: AnyWb, mode: RevertMode): { wb: AnyWb; applied: number; conflicts: Conflict[] } {
  let wb = clone(cur);
  const conflicts: Conflict[] = []; let applied = 0;
  const { pairs, added, removed } = matchSheets(prev.sheets, ver.sheets);
  // ชีตของเวอร์ชันนั้น → ชีตปัจจุบัน (ตามชื่อ หรือถูกเปลี่ยนชื่อภายหลังที่ตำแหน่งเดิม)
  const now = matchSheets(ver.sheets, wb.sheets), curOf = new Map(now.pairs.map(([i, j]) => [i, wb.sheets[j]]));
  const cellItems: { sheet: string; cell: string; expect: AnyCell | null; to: AnyCell | null }[] = [];
  for (const [i, j] of pairs) {
    const sp = prev.sheets[i], sv = ver.sheets[j];
    const cs = curOf.get(j);
    let target = cs?.name ?? sv.name;
    if (sp.name !== sv.name) {
      const taken = wb.sheets.some((s) => s.name === sp.name);
      if (cs && cs.name === sv.name && !taken) { cs.name = sp.name; target = sp.name; applied++; }
      else conflicts.push({ kind: "sheet", sheet: sv.name, expected: sv.name, current: cs ? cs.name : null, to: sp.name, reason: !cs ? "sheet_missing" : taken ? "name_taken" : "sheet_changed_since" });
    }
    const csh = wb.sheets.find((s) => s.name === target);
    const mp = metaOf(sp), mv = metaOf(sv);
    if (csh && !same(mp, mv)) {
      const mc = metaOf(csh);
      // คุณสมบัติชีต: ย้อนเฉพาะคีย์ที่ครั้งนั้นเปลี่ยน
      for (const k of new Set([...Object.keys(mp), ...Object.keys(mv)])) {
        if (same(mp[k], mv[k])) continue;
        if (!same(mc[k], mv[k]) && !same(mc[k], mp[k])) { conflicts.push({ kind: "props", sheet: target, cell: k, expected: stable(mv[k]).slice(0, 120), current: stable(mc[k]).slice(0, 120), to: stable(mp[k]).slice(0, 120) }); if (mode !== "force") continue; }
        if (mp[k] === undefined) delete csh[k]; else csh[k] = clone(mp[k]);
        applied++;
      }
    }
    for (const k of new Set([...Object.keys(sp.cells), ...Object.keys(sv.cells)])) {
      const a = sp.cells[k] ?? null, b = sv.cells[k] ?? null;
      if (!same(a, b)) cellItems.push({ sheet: target, cell: k, expect: b, to: a });
    }
  }
  const r = revertCells(wb, cellItems, mode);
  wb = r.wb; applied += r.applied; conflicts.push(...r.conflicts);
  // ชีตที่ครั้งนั้นเพิ่ม → เอาออก (ถ้ายังไม่ถูกแก้ต่อ)
  for (const j of added) {
    const sv = ver.sheets[j];
    const idx = wb.sheets.findIndex((s) => s.name === sv.name);
    if (idx < 0) continue;
    if (!same(wb.sheets[idx], sv)) { conflicts.push({ kind: "sheet", sheet: sv.name, expected: null, current: sv.name, to: null, reason: "sheet_changed_since" }); if (mode !== "force") continue; }
    if (wb.sheets.length > 1) { wb.sheets.splice(idx, 1); applied++; }
  }
  // ชีตที่ครั้งนั้นลบ → ใส่กลับ (ถ้าชื่อซ้ำ ตั้งชื่อใหม่เมื่อบังคับ)
  for (const i of removed) {
    const sp = clone(prev.sheets[i]);
    if (wb.sheets.some((s) => s.name === sp.name)) {
      conflicts.push({ kind: "sheet", sheet: sp.name, expected: null, current: sp.name, to: sp.name, reason: "name_taken" });
      if (mode !== "force") continue;
      let n = 2; while (wb.sheets.some((s) => s.name === `${sp.name.slice(0, 26)} (${n})`)) n++;
      sp.name = `${sp.name.slice(0, 26)} (${n})`;
    }
    wb.sheets.splice(Math.min(i, wb.sheets.length), 0, sp); applied++;
  }
  return { wb, applied, conflicts };
}

/** ข้อความสรุปเหตุผลของเวอร์ชัน (ใช้ทั้งหน้าเว็บและ audit) */
export const REASONS = ["baseline", "create", "import", "duplicate", "save", "revert_cell", "revert_save", "restore"] as const;
export type VersionReason = (typeof REASONS)[number];
