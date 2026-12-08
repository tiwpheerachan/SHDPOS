// =====================================================================
// ชีตงาน — นำเข้า/ส่งออกไฟล์ (ทำงานในเบราว์เซอร์ · ใช้ exceljs ที่มีอยู่แล้ว)
//   นำเข้า: .xlsx/.xlsm (หลายชีต · สูตร · รูปแบบตัวเลข · ความกว้างคอลัมน์ · ตรึงแถวบน)
//          .csv/.tsv/.txt (เดาตัวคั่น · UTF-8 / TIS-620)
//          .xls ที่เป็น HTML/XML (ไฟล์ "Excel" ที่ระบบส่วนใหญ่ส่งออก รวมถึงปุ่มดาวน์โหลดในแอปนี้)
//          .xls แบบไบนารีรุ่นเก่า → แจ้งให้บันทึกเป็น .xlsx ก่อน (ยังไม่มีตัวอ่าน)
//   ส่งออก/นำเข้า .xlsx ครบ: ค่า · สูตร · ผลลัพธ์ล่าสุด · รูปแบบตัวเลข (รหัส Excel) · ฟอนต์/สี/พื้น/เส้นขอบ/จัดแนว/ตัดบรรทัด/หมุน/เยื้อง
//          ผสานเซลล์ · ซ่อนแถว/คอลัมน์/ชีต · สีแท็บ · ความกว้าง/สูง · ตรึงแถว+คอลัมน์ · ตัวกรอง · จัดกลุ่ม (outline)
//          ตรวจสอบข้อมูล · จัดรูปแบบตามเงื่อนไข · ชื่อช่วง · ป้องกันชีต (ช่องปลดล็อก) · เส้นตาราง
// =====================================================================
import { Engine, FErr } from "./formula";
import { LIMITS, addr, cleanSheetName, colName, dateFromSerial, parseAddr, parseDateText, parseNumberText, parseRange, rangeText, sanitizeStyle, serialFromDate, type BorderSide, type Cell, type CellStyle, type CfRule, type NumFmt, type Sheet, type Validation, type ValidationOp, type Workbook } from "./model";
import { fmtFromCode } from "./numfmt";

export type Imported = { title: string; wb: Workbook; warnings: string[] };
export class ImportError extends Error {}

const stripExt = (n: string) => n.replace(/\.(xlsx|xlsm|xls|csv|tsv|txt)$/i, "");

function fmtFromNumFmt(nf: string | undefined): NumFmt | undefined {
  if (!nf || nf === "General" || nf === "@") return nf === "@" ? "text" : undefined;
  const f = nf.replace(/"[^"]*"|\[[^\]]*\]/g, (m) => (m.includes("฿") ? "฿" : ""));
  if (/%/.test(f)) return "percent";
  if (/฿/.test(nf)) return "thb";
  if (/[yd]/i.test(f) || /\bm{1,4}\b/i.test(f)) return /h/i.test(f) ? "datetime" : "date";
  if (/0\.0/.test(f)) return "number";
  if (/#,##0|^0$/.test(f)) return "int";
  return undefined;
}
const NUMFMT_OUT: Record<NumFmt, string | undefined> = { general: undefined, number: "#,##0.00", int: "#,##0", percent: "0.00%", thb: '"฿"#,##0.00', date: "yyyy-mm-dd", datetime: "yyyy-mm-dd hh:mm", time: "hh:mm:ss", text: "@" };

// ── รูปแบบช่อง ↔ exceljs ─────────────────────────────────────────
type XColor = { argb?: string; theme?: number };
type XStyle = { font?: { name?: string; size?: number; bold?: boolean; italic?: boolean; underline?: boolean | string; strike?: boolean; color?: XColor }; fill?: { type?: string; pattern?: string; fgColor?: XColor; bgColor?: XColor }; border?: Record<string, { style?: string; color?: XColor } | undefined>; alignment?: { horizontal?: string; vertical?: string; wrapText?: boolean; textRotation?: number | string; indent?: number }; protection?: { locked?: boolean } };
const argb = (hex: string) => "FF" + hex.slice(1).toUpperCase();
const hexOf = (c?: XColor): string | undefined => (c?.argb && /^[0-9A-Fa-f]{8}$/.test(c.argb) ? "#" + c.argb.slice(2).toLowerCase() : undefined);
function styleToExcel(st: CellStyle): XStyle {
  const o: XStyle = {};
  if (st.ff || st.fs || st.b || st.i || st.u || st.s || st.fc) o.font = { ...(st.ff ? { name: st.ff } : {}), ...(st.fs ? { size: st.fs } : {}), ...(st.b ? { bold: true } : {}), ...(st.i ? { italic: true } : {}), ...(st.u ? { underline: true } : {}), ...(st.s ? { strike: true } : {}), ...(st.fc ? { color: { argb: argb(st.fc) } } : {}) };
  if (st.bg) o.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(st.bg) } };
  const b = (x?: BorderSide) => (x ? { style: x.s, ...(x.c ? { color: { argb: argb(x.c) } } : {}) } : undefined);
  if (st.bt || st.bb || st.bl || st.br) o.border = { ...(st.bt ? { top: b(st.bt) } : {}), ...(st.bb ? { bottom: b(st.bb) } : {}), ...(st.bl ? { left: b(st.bl) } : {}), ...(st.br ? { right: b(st.br) } : {}) };
  if (st.ha || st.va || st.wrap || st.rot || st.ind) o.alignment = { ...(st.ha ? { horizontal: st.ha } : {}), ...(st.va ? { vertical: st.va } : {}), ...(st.wrap ? { wrapText: true } : {}), ...(st.rot ? { textRotation: st.rot > 0 ? st.rot : 90 - st.rot } : {}), ...(st.ind ? { indent: st.ind } : {}) };
  if (st.unlocked) o.protection = { locked: false };
  return o;
}
function styleFromExcel(x: XStyle | undefined): CellStyle | undefined {
  if (!x) return undefined;
  const st: Record<string, unknown> = {};
  const f = x.font;
  if (f) {
    if (f.name && !/^(calibri|arial)$/i.test(f.name)) st.ff = f.name;
    if (f.size && f.size !== 11 && f.size !== 10) st.fs = f.size;
    if (f.bold) st.b = true; if (f.italic) st.i = true; if (f.underline && f.underline !== "none") st.u = true; if (f.strike) st.s = true;
    const fc = hexOf(f.color); if (fc && fc !== "#000000") st.fc = fc;
  }
  if (x.fill?.type === "pattern" && x.fill.pattern === "solid") { const bg = hexOf(x.fill.fgColor) ?? hexOf(x.fill.bgColor); if (bg) st.bg = bg; }
  const bd = x.border;
  if (bd) for (const [k, side] of [["top", "bt"], ["bottom", "bb"], ["left", "bl"], ["right", "br"]] as const) { const v = bd[k]; if (v?.style) { const s = ["thin", "medium", "thick", "dashed", "dotted", "double"].includes(v.style) ? v.style : /dash/i.test(v.style) ? "dashed" : /dot/i.test(v.style) ? "dotted" : /thick/i.test(v.style) ? "thick" : /medium/i.test(v.style) ? "medium" : "thin"; st[side] = { s, ...(hexOf(v.color) ? { c: hexOf(v.color) } : {}) }; } }
  const al = x.alignment;
  if (al) {
    if (al.horizontal && ["left", "center", "right", "justify"].includes(al.horizontal)) st.ha = al.horizontal;
    if (al.vertical && ["top", "middle", "bottom"].includes(al.vertical)) st.va = al.vertical;
    if (al.wrapText) st.wrap = true;
    if (typeof al.textRotation === "number" && al.textRotation) st.rot = al.textRotation > 90 ? 90 - al.textRotation : al.textRotation;
    if (al.indent) st.ind = al.indent;
  }
  if (x.protection?.locked === false) st.unlocked = true;
  return sanitizeStyle(st);
}
const VOP_OUT: Record<ValidationOp, string> = { between: "between", notBetween: "notBetween", eq: "equal", neq: "notEqual", gt: "greaterThan", lt: "lessThan", gte: "greaterThanOrEqual", lte: "lessThanOrEqual" };
const VOP_IN: Record<string, ValidationOp> = Object.fromEntries(Object.entries(VOP_OUT).map(([k, v]) => [v, k as ValidationOp]));
const ICON_OUT: Record<string, string> = { arrows3: "3Arrows", traffic3: "3TrafficLights1", symbols3: "3Symbols", flags3: "3Flags" };
const ICON_IN: Record<string, CfRule["icons"]> = { "3Arrows": "arrows3", "3ArrowsGray": "arrows3", "3TrafficLights1": "traffic3", "3TrafficLights2": "traffic3", "3Signs": "traffic3", "3Symbols": "symbols3", "3Symbols2": "symbols3", "3Flags": "flags3" };
/** ค่าในเงื่อนไข → สูตร Excel (ตัวเลข/วันที่ → ตัวเลข · ข้อความ → "..." · "=สูตร" → สูตร) */
function operandOut(x: string | undefined, type?: string): string | number | Date | undefined {
  if (x == null || x === "") return undefined;
  if (x.startsWith("=")) return x.slice(1);
  const n = Number(x.replace(/,/g, "")); if (Number.isFinite(n)) return type === "date" ? dateFromSerial(n) : n;
  const d = parseDateText(x); if (d != null) return type === "date" ? dateFromSerial(d) : d;
  return `"${x.replace(/"/g, '""')}"`;
}

// ── CSV ───────────────────────────────────────────────────────
export function parseDelimited(text: string, delim?: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const first = t.slice(0, 2000).split(/\r?\n/)[0] ?? "";
  const d = delim ?? (["\t", ",", ";", "|"].map((c) => [c, first.split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0]);
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
      continue;
    }
    if (ch === '"' && cur === "") { q = true; continue; }
    if (ch === d) { row.push(cur); cur = ""; continue; }
    if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; continue; }
    cur += ch;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  while (rows.length && rows[rows.length - 1].every((x) => x === "")) rows.pop();
  return rows;
}
/** ตาราง string → ชีต (แปลงตัวเลข/วันที่อัตโนมัติ · สูตรที่ขึ้นต้น = เก็บเป็นสูตร) */
export function sheetFromGrid(name: string, grid: string[][], warnings: string[]): Sheet {
  const cells: Record<string, Cell> = {};
  let n = 0, maxC = 0;
  outer: for (let r = 0; r < grid.length && r < LIMITS.rows; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length && c < LIMITS.cols; c++) {
      const s = row[c];
      if (s == null || s === "") continue;
      if (++n > LIMITS.cells) { warnings.push(`ชีต "${name}" ตัดเหลือ ${LIMITS.cells.toLocaleString()} ช่องแรก`); break outer; }
      const raw = s.trim();
      let cell: Cell;
      if (raw.startsWith("=") && raw.length > 1) cell = { v: null, f: raw.slice(1) };
      else { const num = parseNumberText(raw); const d = num ? null : parseDateText(raw); cell = num ? { v: num.n, ...(num.fmt ? { fmt: num.fmt } : {}) } : d != null ? { v: d, fmt: "date" } : { v: s.slice(0, LIMITS.text) }; }
      cells[addr(r, c)] = cell;
      if (c + 1 > maxC) maxC = c + 1;
    }
  }
  return { name, cells, frozen: 1, rows: Math.max(100, grid.length + 20), cols: Math.max(26, maxC + 2) };
}

async function decodeText(buf: ArrayBuffer): Promise<string> {
  const u8 = new Uint8Array(buf);
  const utf8 = new TextDecoder("utf-8").decode(u8);
  if (!utf8.includes("�")) return utf8;
  try { return new TextDecoder("windows-874").decode(u8); } catch { return utf8; }
}

// ── .xls แบบ HTML / SpreadsheetML ───────────────────────────────
function sheetsFromHtml(html: string, base: string, warnings: string[]): Sheet[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const tables = [...doc.querySelectorAll("table")];
  if (!tables.length) throw new ImportError("ไม่พบตารางในไฟล์");
  const taken: string[] = [];
  return tables.slice(0, LIMITS.sheets).map((tb, i) => {
    const grid: string[][] = [];
    const spans: Record<string, true> = {};
    [...tb.querySelectorAll("tr")].forEach((tr, r) => {
      const row: string[] = grid[r] ?? (grid[r] = []);
      let c = 0;
      for (const td of [...tr.querySelectorAll("th,td")]) {
        while (spans[`${r}:${c}`]) c++;
        row[c] = (td.textContent ?? "").replace(/ /g, " ").trim();
        const rs = Number(td.getAttribute("rowspan") ?? 1), cs = Number(td.getAttribute("colspan") ?? 1);
        for (let y = 0; y < rs; y++) for (let x = 0; x < cs; x++) if (y || x) spans[`${r + y}:${c + x}`] = true;
        c += cs;
      }
    });
    for (let r = 0; r < grid.length; r++) grid[r] = Array.from(grid[r] ?? [], (x) => x ?? "");
    const cap = tb.querySelector("caption")?.textContent?.trim();
    const name = cleanSheetName(cap || (tables.length > 1 ? `${base} ${i + 1}` : base), taken); taken.push(name);
    return sheetFromGrid(name, grid, warnings);
  });
}
function sheetsFromSpreadsheetML(xml: string, warnings: string[]): Sheet[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const wsList = [...doc.getElementsByTagNameNS("*", "Worksheet")];
  if (!wsList.length) throw new ImportError("ไม่พบชีตในไฟล์ XML");
  const taken: string[] = [];
  return wsList.slice(0, LIMITS.sheets).map((ws, i) => {
    const grid: string[][] = [];
    let r = 0;
    for (const row of [...ws.getElementsByTagNameNS("*", "Row")]) {
      const ri = row.getAttribute("ss:Index") ?? row.getAttributeNS("urn:schemas-microsoft-com:office:spreadsheet", "Index");
      if (ri) r = Number(ri) - 1;
      const out: string[] = [];
      let c = 0;
      for (const cell of [...row.getElementsByTagNameNS("*", "Cell")]) {
        const ci = cell.getAttribute("ss:Index") ?? cell.getAttributeNS("urn:schemas-microsoft-com:office:spreadsheet", "Index");
        if (ci) c = Number(ci) - 1;
        out[c] = cell.getElementsByTagNameNS("*", "Data")[0]?.textContent ?? "";
        c++;
      }
      grid[r] = Array.from(out, (x) => x ?? "");
      r++;
    }
    for (let k = 0; k < grid.length; k++) grid[k] = grid[k] ?? [];
    const name = cleanSheetName(ws.getAttribute("ss:Name") ?? `Sheet${i + 1}`, taken); taken.push(name);
    return sheetFromGrid(name, grid, warnings);
  });
}

// ── .xlsx ─────────────────────────────────────────────────────
type XCell = { type: number; value: unknown; formula?: string; result?: unknown; numFmt?: string; text?: string; isMerged?: boolean; master?: { address: string }; address: string; style?: XStyle; note?: unknown };
type XWs = {
  name: string; state?: string; views?: { state?: string; xSplit?: number; ySplit?: number; showGridLines?: boolean }[];
  properties?: { tabColor?: XColor }; autoFilter?: string | { from: string | { row: number; column: number }; to: string | { row: number; column: number } };
  getColumn: (i: number) => { width?: number; hidden?: boolean; outlineLevel?: number };
  getRow: (i: number) => { height?: number; hidden?: boolean; outlineLevel?: number };
  rowCount: number; _rows?: unknown[]; model: { merges?: string[] };
  dataValidations?: { model?: Record<string, { type: string; formulae?: unknown[]; allowBlank?: boolean; operator?: string; showErrorMessage?: boolean; errorStyle?: string; errorTitle?: string; error?: string; showInputMessage?: boolean; promptTitle?: string; prompt?: string } | undefined> };
  conditionalFormattings?: { ref: string; rules: Record<string, unknown>[] }[];
  sheetProtection?: Record<string, unknown> | null;
  pageSetup?: { orientation?: string; fitToPage?: boolean; fitToWidth?: number; printArea?: string; printTitlesRow?: string };
};
/** แถว/คอลัมน์ที่ต่อกันและมี outline → กลุ่ม */
function runs(levels: Map<number, number>): { a: number; b: number }[] {
  const idx = [...levels.keys()].sort((x, y) => x - y); const out: { a: number; b: number }[] = [];
  for (const i of idx) { const last = out[out.length - 1]; if (last && last.b === i - 1) last.b = i; else out.push({ a: i, b: i }); }
  return out;
}
function readSheetExtras(ws: XWs, cells: Record<string, Cell>, maxR: number, maxC: number, taken: string[], warnings: string[]): Sheet {
  const sheet: Sheet = { name: cleanSheetName(ws.name, taken), cells };
  const colWidths: Record<string, number> = {}; const hiddenCols: number[] = []; const colLv = new Map<number, number>();
  for (let i = 1; i <= Math.min(Math.max(maxC, 1) + 5, LIMITS.cols); i++) { const col = ws.getColumn(i); if (col.width) colWidths[i - 1] = Math.max(40, Math.min(600, Math.round(col.width * 7.5 + 8))); if (col.hidden) hiddenCols.push(i - 1); if (col.outlineLevel) colLv.set(i - 1, col.outlineLevel); }
  sheet.colWidths = colWidths;
  const rowHeights: Record<string, number> = {}; const hiddenRows: number[] = []; const rowLv = new Map<number, number>();
  for (let i = 1; i <= Math.min(Math.max(ws.rowCount, ws._rows?.length ?? 0, maxR), LIMITS.rows); i++) { const row = ws.getRow(i); if (row.height && Math.abs(row.height - 15) > 0.5) rowHeights[i - 1] = Math.max(8, Math.min(400, Math.round(row.height / 0.75))); if (row.hidden) hiddenRows.push(i - 1); if (row.outlineLevel) rowLv.set(i - 1, row.outlineLevel); }
  if (Object.keys(rowHeights).length) sheet.rowHeights = rowHeights;
  const view = (ws.views ?? [])[0];
  if (view?.state === "frozen") { if ((view.ySplit ?? 0) >= 1) sheet.frozen = Math.min(50, view.ySplit!); if ((view.xSplit ?? 0) >= 1) sheet.frozenCols = Math.min(20, view.xSplit!); }
  if (view?.showGridLines === false) sheet.noGrid = true;
  if (ws.state === "hidden") sheet.hidden = true;
  const vz = (view as { zoomScale?: number } | undefined)?.zoomScale; if (vz && vz !== 100 && vz >= 50 && vz <= 200) sheet.zoom = vz;
  const ps = ws.pageSetup;
  if (ps) { const pr: NonNullable<Sheet["print"]> = {}; if (ps.orientation === "landscape") pr.landscape = true; if (ps.fitToPage && ps.fitToWidth === 1) pr.fitWidth = true; if (typeof ps.printArea === "string") { const g = parseRange(ps.printArea.split(/[,!]/).pop() ?? ""); if (g) pr.area = rangeText(g); } const t = /^\$?1:\$?(\d+)$/.exec(String(ps.printTitlesRow ?? "")); if (t) pr.titles = Math.min(20, Number(t[1])); if (Object.keys(pr).length) sheet.print = pr; }
  const tc = hexOf(ws.properties?.tabColor); if (tc) sheet.tabColor = tc;
  try { const m = ws.model.merges ?? []; if (m.length) sheet.merges = m.slice(0, 5000).map((x) => x.replace(/\$/g, "").toUpperCase()); } catch { /* ไม่มีผสาน */ }
  // แถว/คอลัมน์ที่ซ่อน: แยกเป็น "ยุบกลุ่ม" ถ้าอยู่ในกลุ่ม
  const rGroups = runs(rowLv), cGroups = runs(colLv);
  const collapsedR = new Set<number>(), collapsedC = new Set<number>();
  if (rGroups.length) sheet.rowGroups = rGroups.map((g) => { const all = Array.from({ length: g.b - g.a + 1 }, (_, k) => g.a + k).every((r) => hiddenRows.includes(r)); if (all) for (let r = g.a; r <= g.b; r++) collapsedR.add(r); return all ? { ...g, collapsed: true } : g; });
  if (cGroups.length) sheet.colGroups = cGroups.map((g) => { const all = Array.from({ length: g.b - g.a + 1 }, (_, k) => g.a + k).every((c) => hiddenCols.includes(c)); if (all) for (let c = g.a; c <= g.b; c++) collapsedC.add(c); return all ? { ...g, collapsed: true } : g; });
  const hr = hiddenRows.filter((r) => !collapsedR.has(r)), hc = hiddenCols.filter((c) => !collapsedC.has(c));
  if (hr.length) sheet.hiddenRows = hr; if (hc.length) sheet.hiddenCols = hc;
  // ตัวกรอง
  if (ws.autoFilter) {
    const af = typeof ws.autoFilter === "string" ? ws.autoFilter : `${typeof ws.autoFilter.from === "string" ? ws.autoFilter.from : addr(ws.autoFilter.from.row - 1, ws.autoFilter.from.column - 1)}:${typeof ws.autoFilter.to === "string" ? ws.autoFilter.to : addr(ws.autoFilter.to.row - 1, ws.autoFilter.to.column - 1)}`;
    const g = parseRange(af); if (g) sheet.autoFilter = { r: g.r1, c1: g.c1, c2: g.c2 };
  }
  // ตรวจสอบข้อมูล (exceljs เก็บรายช่อง → รวมกลับเป็นช่วง)
  const dvm = ws.dataValidations?.model;
  if (dvm) {
    const groups = new Map<object, string[]>();
    for (const [a, v] of Object.entries(dvm)) if (v && v.type !== "any") { const arr = groups.get(v) ?? []; arr.push(a); groups.set(v, arr); }
    const vals: Validation[] = [];
    for (const [v0, addrs] of groups) {
      const v = v0 as NonNullable<typeof dvm[string]>;
      const ps = addrs.map((a) => parseAddr(a.replace(/\$/g, ""))).filter((p): p is { r: number; c: number } => !!p);
      if (!ps.length) continue;
      const ref = rangeText({ r1: Math.min(...ps.map((p) => p.r)), c1: Math.min(...ps.map((p) => p.c)), r2: Math.max(...ps.map((p) => p.r)), c2: Math.max(...ps.map((p) => p.c)) });
      const fx = (x: unknown): string | undefined => { if (x == null) return undefined; if (x instanceof Date) return String(Math.floor(serialFromDate(x))); const s = String(x); if (/^".*"$/.test(s)) return s.slice(1, -1).replace(/""/g, '"'); if (/^-?[\d.]+$/.test(s)) return s; return "=" + s; };
      const type = (["list", "whole", "decimal", "date", "time", "textLength", "custom"].includes(v.type) ? v.type : null) as Validation["type"] | null;
      if (!type) continue;
      const out: Validation = { ref, type };
      if (v.operator && VOP_IN[v.operator]) out.op = VOP_IN[v.operator];
      const f1 = v.formulae?.[0], f2 = v.formulae?.[1];
      if (type === "list") out.list = typeof f1 === "string" && /^".*"$/.test(f1) ? f1.slice(1, -1) : "=" + String(f1 ?? "");
      else { const a = fx(f1), b = fx(f2); if (a) out.a = a; if (b) out.b = b; }
      if (v.allowBlank === false) out.blank = false;
      if (v.showInputMessage && (v.prompt || v.promptTitle)) out.prompt = { ...(v.promptTitle ? { t: v.promptTitle } : {}), ...(v.prompt ? { m: v.prompt } : {}) };
      if (v.showErrorMessage !== false) out.err = { style: (v.errorStyle === "warning" || v.errorStyle === "information" ? v.errorStyle : "stop"), ...(v.errorTitle ? { t: v.errorTitle } : {}), ...(v.error ? { m: v.error } : {}) };
      vals.push(out);
      if (vals.length >= 500) break;
    }
    if (vals.length) sheet.validations = vals;
  }
  // จัดรูปแบบตามเงื่อนไข
  const cfs = ws.conditionalFormattings ?? [];
  if (cfs.length) {
    const out: CfRule[] = [];
    for (const cf of cfs) {
      const g = parseRange(String(cf.ref).split(/\s+/)[0]); if (!g) continue;
      const ref = rangeText(g);
      for (const r0 of cf.rules ?? []) {
        const r = r0 as Record<string, unknown> & { style?: XStyle; formulae?: unknown[] };
        const st = r.style ? styleFromExcel(r.style) : undefined;
        const style = st ? { ...(st.fc ? { fc: st.fc } : {}), ...(st.bg || hexOf(r.style?.fill?.bgColor) ? { bg: st.bg ?? hexOf(r.style?.fill?.bgColor) } : {}), ...(st.b ? { b: true } : {}), ...(st.i ? { i: true } : {}), ...(st.u ? { u: true } : {}), ...(st.s ? { s: true } : {}) } : hexOf(r.style?.fill?.bgColor) ? { bg: hexOf(r.style?.fill?.bgColor) } : undefined;
        const id = `cf${out.length + 1}`;
        const f = (x: unknown) => (x == null ? undefined : /^".*"$/.test(String(x)) ? String(x).slice(1, -1) : /^-?[\d.]+$/.test(String(x)) ? String(x) : "=" + String(x));
        switch (r.type) {
          case "cellIs": { const op = VOP_IN[String(r.operator)] ?? "eq"; out.push({ id, ref, type: "cell", op, a: f(r.formulae?.[0]), b: f(r.formulae?.[1]), style }); break; }
          case "expression": if (r.formulae?.[0]) out.push({ id, ref, type: "formula", f: String(r.formulae[0]), style }); break;
          case "containsText": out.push({ id, ref, type: r.operator === "containsBlanks" ? "blank" : r.operator === "notContainsBlanks" ? "noblank" : "text", textOp: r.operator === "notContains" ? "notContains" : r.operator === "beginsWith" ? "begins" : r.operator === "endsWith" ? "ends" : "contains", text: typeof r.text === "string" ? r.text : undefined, style }); break;
          case "top10": out.push({ id, ref, type: r.bottom ? "bottom" : "top", n: Number(r.rank) || 10, pct: !!r.percent, style }); break;
          case "aboveAverage": out.push({ id, ref, type: r.aboveAverage === false ? "belowAvg" : "aboveAvg", style }); break;
          case "duplicateValues": out.push({ id, ref, type: "dup", style }); break;
          case "uniqueValues": out.push({ id, ref, type: "unique", style }); break;
          case "dataBar": out.push({ id, ref, type: "bar", color: hexOf(r.color as XColor) ?? "#638ec6" }); break;
          case "colorScale": { const cs = ((r.color as XColor[]) ?? []).map(hexOf).filter(Boolean) as string[]; out.push({ id, ref, type: "scale", ...(cs.length >= 2 ? { colors: cs } : {}) }); break; }
          case "iconSet": out.push({ id, ref, type: "icons", icons: ICON_IN[String(r.iconSet)] ?? "arrows3" }); break;
        }
        if (out.length >= 200) break;
      }
    }
    if (out.length) sheet.cf = out.map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as CfRule);
  }
  if (ws.sheetProtection && ws.sheetProtection.sheet) {
    const p = ws.sheetProtection as Record<string, unknown>;
    sheet.protect = { allow: Object.fromEntries((["formatCells", "formatColumns", "formatRows", "insertRows", "insertColumns", "deleteRows", "deleteColumns", "sort", "autoFilter"] as const).filter((k) => p[k] === true || p[k] === 1 || p[k] === "1").map((k) => [k, true])) };
    if (p.hashValue || p.password) warnings.push(`ชีต "${ws.name}" ถูกป้องกันด้วยรหัสผ่านใน Excel — นำเข้าเป็นป้องกันแบบไม่มีรหัส (ตั้งรหัสใหม่ได้)`);
  }
  sheet.rows = Math.max(100, maxR + 20); sheet.cols = Math.max(26, Math.min(LIMITS.cols, maxC + 2));
  return sheet;
}
function readNames(wb: { definedNames?: { model?: { name: string; ranges: string[] }[] } }) {
  const out: { name: string; ref: string }[] = [];
  try {
    for (const n of wb.definedNames?.model ?? []) {
      if (!n?.name || n.name.startsWith("_xlnm") || !n.ranges?.length || out.length >= 500) continue;
      out.push({ name: n.name, ref: n.ranges[0] });
    }
  } catch { /* ไม่มีชื่อช่วง */ }
  return out;
}
function cellFromExcel(c: XCell): Cell | null {
  const base = cellFromExcelV(c);
  const st = styleFromExcel(c.style);
  const nf = c.numFmt && c.numFmt !== "General" && !/^(yyyy-mm-dd|yyyy-mm-dd hh:mm|mm-dd-yy|#,##0|#,##0\.00|0|0\.00%|0%|@)$/.test(c.numFmt) ? c.numFmt : undefined;
  if (!base && !st && !c.note) return null;
  const out: Cell = base ?? { v: null };
  if (st) out.st = st;
  if (nf) { out.nf = nf.slice(0, 200); const f2 = fmtFromCode(nf); if (f2) out.fmt = out.fmt === "date" && f2 === "datetime" ? "datetime" : f2; }
  const hv = c.value as { hyperlink?: string; text?: unknown } | null;
  if (hv && typeof hv === "object" && typeof hv.hyperlink === "string" && /^(https?:|mailto:|tel:)/i.test(hv.hyperlink)) out.link = hv.hyperlink.slice(0, 2000);
  const note = typeof c.note === "string" ? c.note : c.note && typeof c.note === "object" ? ((c.note as { texts?: { text: string }[] }).texts ?? []).map((t) => t.text).join("") : "";
  if (note) out.note = note.slice(0, 2000);
  if (out.v == null && !out.f && !out.st && !out.nf && !out.note) return null;
  return out;
}
function cellFromExcelV(c: XCell): Cell | null {
  const fmt = fmtFromNumFmt(c.numFmt);
  const fromVal = (v: unknown): Cell["v"] => {
    if (v == null) return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "boolean") return v;
    if (typeof v === "string") return v.slice(0, LIMITS.text);
    if (v instanceof Date) return serialFromDate(v);
    if (typeof v === "object") {
      const o = v as { richText?: { text: string }[]; text?: unknown; error?: string; result?: unknown };
      if (o.richText) return o.richText.map((x) => x.text).join("").slice(0, LIMITS.text);
      if (o.error) return o.error;
      if (o.text != null) return fromVal(o.text);
    }
    return String(v).slice(0, LIMITS.text);
  };
  if (c.isMerged && c.master && c.master.address !== c.address) return null;
  // 6 = Formula
  if (c.type === 6 && c.formula) {
    const res = c.result as unknown;
    const v = res && typeof res === "object" && "error" in (res as object) ? null : fromVal(res);
    return { v, f: c.formula.replace(/^=/, "").slice(0, LIMITS.formula), ...(fmt ? { fmt } : c.result instanceof Date ? { fmt: "date" as NumFmt } : {}) };
  }
  const v = fromVal(c.value);
  if (v === null || v === "") return null;
  const isDate = c.value instanceof Date;
  return { v, ...(fmt ? { fmt: isDate && fmt !== "datetime" ? "date" : fmt } : isDate ? { fmt: "date" as NumFmt } : {}) };
}

export async function importFile(file: File): Promise<Imported> {
  if (file.size > 25 * 1024 * 1024) throw new ImportError("ไฟล์ใหญ่เกิน 25 MB");
  const name = file.name, base = cleanSheetName(stripExt(name)) || "Sheet1";
  const warnings: string[] = [];
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 8));
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  const isOle = head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
  if (isOle) throw new ImportError("ไฟล์ .xls รุ่นเก่า (แบบไบนารี) ยังเปิดตรง ๆ ไม่ได้ — เปิดใน Excel แล้ว “บันทึกเป็น .xlsx” ก่อน แล้วนำเข้าใหม่");
  if (isZip) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.load(buf); } catch { throw new ImportError("อ่านไฟล์ .xlsx ไม่ได้ — ไฟล์อาจเสียหรือมีรหัสผ่าน"); }
    const sheets: Sheet[] = [];
    let total = 0;
    for (const ws of wb.worksheets.slice(0, LIMITS.sheets)) {
      if ((ws as unknown as { state?: string }).state === "veryHidden") continue;
      const cells: Record<string, Cell> = {};
      let maxR = 0, maxC = 0, cut = false;
      ws.eachRow({ includeEmpty: false }, (row, rn) => {
        if (cut || rn > LIMITS.rows) return;
        row.eachCell({ includeEmpty: false }, (cell, cn) => {
          if (cut || cn > LIMITS.cols) return;
          const c = cellFromExcel(cell as unknown as XCell);
          if (!c) return;
          if (++total > LIMITS.cells) { cut = true; return; }
          cells[addr(rn - 1, cn - 1)] = c;
          if (rn > maxR) maxR = rn; if (cn > maxC) maxC = cn;
        });
      });
      if (cut) warnings.push(`ข้อมูลเกิน ${LIMITS.cells.toLocaleString()} ช่อง — ตัดส่วนเกินในชีต "${ws.name}"`);
      const sheet = readSheetExtras(ws as unknown as XWs, cells, maxR, maxC, sheets.map((x) => x.name), warnings);
      sheets.push(sheet);
      if (cut) break;
    }
    if (wb.worksheets.length > LIMITS.sheets) warnings.push(`นำเข้าได้ ${LIMITS.sheets} ชีตแรก`);
    if (!sheets.length) throw new ImportError("ไม่พบชีตในไฟล์");
    if (sheets.every((x) => x.hidden)) delete sheets[0].hidden;
    const names = readNames(wb as unknown as { definedNames?: { model?: { name: string; ranges: string[] }[] } });
    const formulas = sheets.reduce((n, s) => n + Object.values(s.cells).filter((c) => c.f).length, 0);
    if (formulas) warnings.push(`มีสูตร ${formulas.toLocaleString()} ช่อง — คำนวณใหม่ในแอป (ฟังก์ชันที่ไม่รองรับจะขึ้น #NAME?)`);
    return { title: stripExt(name), wb: { sheets, ...(names.length ? { names } : {}) }, warnings };
  }
  const text = await decodeText(buf);
  const sniff = text.slice(0, 4000).toLowerCase();
  if (/<table[\s>]/.test(sniff) || (/<html/.test(sniff) && /<table/i.test(text))) return { title: stripExt(name), wb: { sheets: sheetsFromHtml(text, base, warnings) }, warnings };
  if (/<\?xml/.test(sniff) && /urn:schemas-microsoft-com:office:spreadsheet/.test(sniff)) return { title: stripExt(name), wb: { sheets: sheetsFromSpreadsheetML(text, warnings) }, warnings };
  if (/\.xls$/i.test(name)) throw new ImportError("อ่านไฟล์ .xls นี้ไม่ได้ — เปิดใน Excel แล้วบันทึกเป็น .xlsx หรือ .csv");
  const grid = parseDelimited(text, /\.tsv$/i.test(name) ? "\t" : undefined);
  if (!grid.length) throw new ImportError("ไฟล์ว่าง");
  return { title: stripExt(name), wb: { sheets: [sheetFromGrid(base, grid, warnings)] }, warnings };
}

// ── ส่งออก .xlsx ────────────────────────────────────────────────
export async function exportXlsx(title: string, wb: Workbook): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const out = new ExcelJS.Workbook();
  out.creator = "SHD POS";
  out.created = new Date();
  out.title = title;
  const eng = new Engine(wb);
  for (let si = 0; si < wb.sheets.length; si++) {
    const sh = wb.sheets[si];
    const fr = sh.frozen ?? 0, fc = sh.frozenCols ?? 0;
    const ws = out.addWorksheet(sh.name.slice(0, 31) || `Sheet${si + 1}`, {
      views: [{ ...(fr || fc ? { state: "frozen" as const, ySplit: fr, xSplit: fc } : { state: "normal" as const }), ...(sh.noGrid ? { showGridLines: false } : {}) }],
      ...(sh.tabColor ? { properties: { tabColor: { argb: argb(sh.tabColor) } } } : {}),
      ...(sh.hidden ? { state: "hidden" as const } : {}),
    });
    const tableFill = tableStyler(sh);
    for (const [k, c] of Object.entries(sh.cells)) {
      const cell = ws.getCell(k);
      const isDate = (c.fmt === "date" || c.fmt === "datetime") && typeof c.v === "number";
      if (c.f) {
        const m = /^([A-Z]+)(\d+)$/.exec(k)!;
        const res = eng.value(si, Number(m[2]) - 1, colIdx(m[1]));
        const result = res instanceof FErr ? { error: res.code } : (c.fmt === "date" || c.fmt === "datetime") && typeof res === "number" ? dateFromSerial(res) : res ?? undefined;
        cell.value = { formula: c.f, result } as never;
      } else if (isDate) cell.value = dateFromSerial(c.v as number);
      else if (c.link && c.v != null) cell.value = { text: String(c.v), hyperlink: c.link } as never;
      else if (c.v != null) cell.value = c.v as never;
      if (c.note) cell.note = c.note;
      const nf = c.nf ?? (c.fmt ? NUMFMT_OUT[c.fmt] : undefined);
      if (nf) cell.numFmt = nf;
      if (c.st) Object.assign(cell, styleToExcel(c.st));
    }
    // แบบตาราง: ใส่สีหัว/แถวสลับลงไฟล์ (เก็บรูปแบบเดิมที่ผู้ใช้ตั้งไว้)
    if (tableFill) for (const t of sh.tables ?? []) { const g = parseRange(t.ref); if (!g) continue; for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const st = tableFill(r, c); if (!st) continue; const cell = ws.getCell(addr(r, c)); const own = sh.cells[addr(r, c)]?.st; const x = styleToExcel({ ...st, ...(own ?? {}) }); Object.assign(cell, x); } }
    const ext = Math.max(0, ...Object.keys(sh.cells).map((k) => colIdx(/^[A-Z]+/.exec(k)![0]) + 1), ...Object.keys(sh.colWidths ?? {}).map((k) => Number(k) + 1), ...(sh.hiddenCols ?? []).map((c) => c + 1), ...(sh.colGroups ?? []).map((g) => g.b + 1));
    for (let i = 0; i < ext; i++) {
      const col = ws.getColumn(i + 1);
      const w = sh.colWidths?.[i]; if (w) col.width = Math.max(1, Math.round(((w - 8) / 7.5) * 10) / 10);
      if (sh.hiddenCols?.includes(i)) col.hidden = true;
      const lv = (sh.colGroups ?? []).filter((g) => i >= g.a && i <= g.b);
      if (lv.length) { col.outlineLevel = Math.min(7, lv.length); if (lv.some((g) => g.collapsed)) col.hidden = true; }
    }
    // แถวว่างที่มีคุณสมบัติ (สูง/ซ่อน/กลุ่ม) — exceljs ไม่เขียนแถวที่ไม่มีช่อง จึงใส่ช่องว่างที่มีรูปแบบไว้ 1 ช่อง
    const touch = (r: number) => { const row = ws.getRow(r + 1); if (!row.hasValues && !row.getCell(1).style?.numFmt) row.getCell(1).numFmt = "General"; return row; };
    for (const k of Object.keys(sh.rowHeights ?? {})) touch(Number(k));
    for (const r of sh.hiddenRows ?? []) touch(r);
    for (const g of sh.rowGroups ?? []) for (let r = g.a; r <= g.b; r++) touch(r);
    for (const [k, h] of Object.entries(sh.rowHeights ?? {})) ws.getRow(Number(k) + 1).height = Math.round(h * 0.75 * 10) / 10;
    for (const r of sh.hiddenRows ?? []) ws.getRow(r + 1).hidden = true;
    for (const g of sh.rowGroups ?? []) for (let r = g.a; r <= g.b; r++) { const row = ws.getRow(r + 1); row.outlineLevel = Math.min(7, (row.outlineLevel ?? 0) + 1); if (g.collapsed) row.hidden = true; }
    for (const m of sh.merges ?? []) { try { ws.mergeCells(m); } catch { /* ทับกัน — ข้าม */ } }
    // ตัวกรอง
    if (sh.autoFilter) ws.autoFilter = `${addr(sh.autoFilter.r, sh.autoFilter.c1)}:${addr(sh.autoFilter.r, sh.autoFilter.c2)}`;
    else if (sh.tables?.length) { const g = parseRange(sh.tables[0].ref); if (g && sh.tables[0].header !== false) ws.autoFilter = `${addr(g.r1, g.c1)}:${addr(g.r1, g.c2)}`; }
    else if (sh.filters && Object.keys(sh.filters).length && fr) { const cs = Object.keys(sh.filters).map(Number); ws.autoFilter = `${addr(fr - 1, 0)}:${addr(fr - 1, Math.max(...cs, 0))}`; }
    // ตรวจสอบข้อมูล
    const dv = (ws as unknown as { dataValidations: { add: (a: string, v: unknown) => void } }).dataValidations;
    for (const v of sh.validations ?? []) {
      const formulae: unknown[] = [];
      if (v.type === "list") { const l = (v.list ?? "").trim(); formulae.push(l.startsWith("=") ? l.slice(1) : `"${l.replace(/"/g, "")}"`); }
      else if (v.type === "custom") { if (v.a) formulae.push(v.a.replace(/^=/, "")); }
      else { const a = operandOut(v.a, v.type), b = operandOut(v.b, v.type); if (a != null) formulae.push(a); if (b != null && (v.op === "between" || v.op === "notBetween" || !v.op)) formulae.push(b); }
      dv.add(v.ref, {
        type: v.type, allowBlank: v.blank !== false, formulae, ...(v.type !== "list" && v.type !== "custom" ? { operator: VOP_OUT[v.op ?? "between"] } : {}),
        showInputMessage: !!v.prompt, ...(v.prompt?.t ? { promptTitle: v.prompt.t } : {}), ...(v.prompt?.m ? { prompt: v.prompt.m } : {}),
        showErrorMessage: true, errorStyle: v.err?.style ?? "stop", ...(v.err?.t ? { errorTitle: v.err.t } : {}), ...(v.err?.m ? { error: v.err.m } : {}),
      });
    }
    // ชนิดคอลัมน์/ช่วงที่เป็นรายการ → ตรวจสอบข้อมูลแบบรายการใน Excel (ช่องติ๊ก = TRUE,FALSE)
    {
      const lastRow = Math.max(0, ...Object.keys(sh.cells).map((k) => Number(/\d+$/.exec(k)![0]))) || 1;
      const typed: { ref: string; t: string; opts?: { v: string }[] }[] = [];
      const hr = sh.autoFilter ? sh.autoFilter.r : Math.max(0, (sh.frozen ?? 1) - 1);
      for (const [k, d] of Object.entries(sh.colTypes ?? {})) { if (d === "person") continue; typed.push({ ref: `${colName(Number(k))}${hr + 2}:${colName(Number(k))}${Math.max(hr + 2, lastRow + 50)}`, t: d.t, opts: d.opts }); }
      for (const d of sh.rangeTypes ?? []) typed.push({ ref: d.ref, t: d.t, opts: d.opts });
      const hasVal = new Set((sh.validations ?? []).map((v) => v.ref));
      for (const d of typed) {
        if (hasVal.has(d.ref)) continue;
        if (d.t === "check") dv.add(d.ref, { type: "list", allowBlank: true, formulae: ['"TRUE,FALSE"'], showErrorMessage: true, errorStyle: "stop" });
        else if ((d.t === "select") && d.opts?.length) { const l = d.opts.map((o) => o.v.replace(/[",]/g, " ")).join(","); if (l.length < 250) dv.add(d.ref, { type: "list", allowBlank: true, formulae: [`"${l}"`], showErrorMessage: true, errorStyle: "stop" }); }
      }
    }
    // ตั้งค่าหน้ากระดาษ / ซูม
    if (sh.print || sh.zoom) {
      const ps = (ws as unknown as { pageSetup: Record<string, unknown> }).pageSetup;
      if (sh.print?.landscape) ps.orientation = "landscape";
      if (sh.print?.fitWidth) { ps.fitToPage = true; ps.fitToWidth = 1; ps.fitToHeight = 0; }
      if (sh.print?.area) ps.printArea = sh.print.area;
      if (sh.print?.titles) ps.printTitlesRow = `1:${sh.print.titles}`;
      if (sh.zoom) (ws.views[0] as { zoomScale?: number }).zoomScale = sh.zoom;
    }
    // จัดรูปแบบตามเงื่อนไข
    (sh.cf ?? []).forEach((r, i) => {
      const g = parseRange(r.ref); if (!g) return;
      const tl = addr(g.r1, g.c1), abs = `$${colName(g.c1)}$${g.r1 + 1}:$${colName(g.c2)}$${g.r2 + 1}`;
      const style = r.style ? { ...(r.style.fc || r.style.b || r.style.i || r.style.u || r.style.s ? { font: { ...(r.style.fc ? { color: { argb: argb(r.style.fc) } } : {}), ...(r.style.b ? { bold: true } : {}), ...(r.style.i ? { italic: true } : {}), ...(r.style.u ? { underline: true } : {}), ...(r.style.s ? { strike: true } : {}) } } : {}), ...(r.style.bg ? { fill: { type: "pattern", pattern: "solid", bgColor: { argb: argb(r.style.bg) } } } : {}) } : undefined;
      const q = (t?: string) => `"${(t ?? "").replace(/"/g, '""')}"`;
      const base = { priority: i + 1, ...(style ? { style } : {}) };
      let rule: Record<string, unknown> | null = null;
      switch (r.type) {
        case "cell": { const a = operandOut(r.a), b = operandOut(r.b); rule = { ...base, type: "cellIs", operator: VOP_OUT[r.op ?? "gt"], formulae: [a, ...(r.op === "between" || r.op === "notBetween" ? [b] : [])].filter((x) => x != null).map((x) => (x instanceof Date ? serialFromDate(x) : x)) }; break; }
        case "text": { const t = q(r.text); const f = r.textOp === "notContains" ? `ISERROR(SEARCH(${t},${tl}))` : r.textOp === "begins" ? `LEFT(${tl},LEN(${t}))=${t}` : r.textOp === "ends" ? `RIGHT(${tl},LEN(${t}))=${t}` : `NOT(ISERROR(SEARCH(${t},${tl})))`; rule = { ...base, type: "expression", formulae: [f] }; break; }
        case "blank": rule = { ...base, type: "expression", formulae: [`LEN(TRIM(${tl}))=0`] }; break;
        case "noblank": rule = { ...base, type: "expression", formulae: [`LEN(TRIM(${tl}))>0`] }; break;
        case "dup": rule = { ...base, type: "expression", formulae: [`AND(${tl}<>"",COUNTIF(${abs},${tl})>1)`] }; break;
        case "unique": rule = { ...base, type: "expression", formulae: [`AND(${tl}<>"",COUNTIF(${abs},${tl})=1)`] }; break;
        case "top": case "bottom": rule = { ...base, type: "top10", rank: r.n ?? 10, percent: !!r.pct, bottom: r.type === "bottom" }; break;
        case "aboveAvg": case "belowAvg": rule = { ...base, type: "aboveAverage", aboveAverage: r.type === "aboveAvg" }; break;
        case "formula": if (r.f) rule = { ...base, type: "expression", formulae: [r.f.replace(/^=/, "")] }; break;
        case "bar": rule = { priority: i + 1, type: "dataBar", cfvo: [{ type: "min" }, { type: "max" }], color: { argb: argb(r.color ?? "#638ec6") }, gradient: false }; break;
        case "scale": { const cs = r.colors ?? ["#f8696b", "#ffeb84", "#63be7b"]; rule = { priority: i + 1, type: "colorScale", cfvo: cs.length === 3 ? [{ type: "min" }, { type: "percentile", value: 50 }, { type: "max" }] : [{ type: "min" }, { type: "max" }], color: cs.map((c) => ({ argb: argb(c) })) }; break; }
        case "icons": rule = { priority: i + 1, type: "iconSet", iconSet: ICON_OUT[r.icons ?? "arrows3"], cfvo: [{ type: "percent", value: 0 }, { type: "percent", value: 33 }, { type: "percent", value: 67 }] }; break;
      }
      if (rule) ws.addConditionalFormatting({ ref: r.ref, rules: [rule as never] });
    });
    // ป้องกันชีต (ไม่มีรหัสผ่านในไฟล์ — รหัสในแอปเก็บเป็นค่าแฮชเท่านั้น)
    if (sh.protect) {
      const al = sh.protect.allow ?? {};
      await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true, formatCells: !!al.formatCells, formatColumns: !!al.formatColumns, formatRows: !!al.formatRows, insertRows: !!al.insertRows, insertColumns: !!al.insertColumns, deleteRows: !!al.deleteRows, deleteColumns: !!al.deleteColumns, sort: !!al.sort, autoFilter: !!al.autoFilter });
    }
  }
  // ชื่อช่วง
  for (const n of wb.names ?? []) {
    const ref = n.ref.replace(/^=/, "");
    const m = /^(?:'((?:[^']|'')+)'|([^!]+))!(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)$/i.exec(ref);
    if (!m) continue;
    const sheet = (m[1] ?? m[2]).replace(/''/g, "'");
    const cells = m[3].toUpperCase().split(":").map((p) => { const x = /^\$?([A-Z]+)\$?(\d+)$/.exec(p)!; return `$${x[1]}$${x[2]}`; }).join(":");
    try { out.definedNames.add(`'${sheet.replace(/'/g, "''")}'!${cells}`, n.name); } catch { /* ข้ามชื่อที่ใช้ไม่ได้ */ }
  }
  if (wb.protect?.structure) (out as unknown as { model: unknown }).model; // exceljs ไม่รองรับ workbookProtection — ป้องกันโครงสร้างใช้ในแอปเท่านั้น
  const buf = await out.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
/** สีของแบบตาราง (หัว + แถวสลับ) */
export const TABLE_STYLES: Record<string, { head: string; band: string; line: string }> = {
  blue: { head: "#4472c4", band: "#d9e1f2", line: "#8ea9db" },
  green: { head: "#70ad47", band: "#e2efda", line: "#a9d08e" },
  orange: { head: "#ed7d31", band: "#fce4d6", line: "#f4b084" },
  purple: { head: "#7950d8", band: "#ece5fb", line: "#b9a3ee" },
  gray: { head: "#595959", band: "#ededed", line: "#bfbfbf" },
  teal: { head: "#0f766e", band: "#d5f0ec", line: "#7cc8bd" },
};
export function tableStyler(sh: Sheet): ((r: number, c: number) => CellStyle | null) | null {
  const ts = (sh.tables ?? []).map((t) => ({ t, g: parseRange(t.ref) })).filter((x) => x.g);
  if (!ts.length) return null;
  return (r, c) => {
    for (const { t, g } of ts) {
      if (!g || r < g.r1 || r > g.r2 || c < g.c1 || c > g.c2) continue;
      const pal = TABLE_STYLES[t.style] ?? TABLE_STYLES.blue;
      const head = t.header !== false && r === g.r1;
      if (head) return { bg: pal.head, fc: "#ffffff", b: true, bb: { s: "thin", c: pal.line } };
      const i = r - g.r1 - (t.header !== false ? 1 : 0);
      return { ...(t.banded !== false && i % 2 === 0 ? { bg: pal.band } : {}), bb: { s: "thin", c: pal.line } };
    }
    return null;
  };
}
const colIdx = (s: string) => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export const safeFileName = (t: string) => (t.replace(/[\\/:*?"<>|]+/g, " ").trim() || "sheet").slice(0, 120);
export { colName };
