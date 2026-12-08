// =====================================================================
// ชีตงาน — "AI ช่วยทำ": ตัวคำนวณจริงแบบ pure (AI แค่เลือกงาน/ให้สเปก — ไม่ให้ AI เขียนข้อมูลเอง)
//   อ่านช่วง (ค่าที่คำนวณแล้ว) · ตรวจคอลัมน์ข้อมูลส่วนบุคคล (โทร/อีเมล/ชื่อลูกค้า/ที่อยู่/เลขบัตร) แล้วปิดบัง
//   แปลงคอลัมน์ (ตัดช่องว่าง/ตัวพิมพ์/เบอร์โทร/วันที่/SKU/ตัวเลข/แยก/รวม/จัดกลุ่มตามตาราง) · หาข้อผิดพลาด (ซ้ำ/ผิดชนิด/ค่าผิดปกติ/ว่าง)
//   สรุป/ไพวอต → ชีตใหม่ · กราฟ · สูตรจากคำอธิบายไทย (สำรองเมื่อไม่มีคีย์ AI)
//   ผลลัพธ์ = คำสั่งแก้ (Op เดียวกับการแก้พร้อมกัน) + ตัวอย่าง เดิม → ใหม่ ให้ผู้ใช้กดรับเอง
// =====================================================================
import { Engine, FErr, formatValue, type Val } from "./formula";
import { addr, colName, parseRange, rangeText, type Cell, type Workbook } from "./model";
import { sheetIndex, type Op } from "./collab-ops";

export type Rect = { r1: number; c1: number; r2: number; c2: number };
export type Grid = { sheet: string; rect: Rect; header: boolean; headers: string[]; rows: Val[][]; truncated: boolean };
export type PreviewRow = { sheet: string; cell: string; before: string; after: string };
export type AiResult = { kind: "ops"; ops: Op[]; preview: PreviewRow[]; summary: string; explain?: string; total: number } | { kind: "text"; answer: string; findings?: Finding[] };
export type Finding = { cell: string; level: "error" | "warn" | "info"; msg: string };

export const LIMIT = { rows: 2000, cols: 40, aiRows: 200, aiCells: 6000, aiDistinct: 200 };

/** อ่านช่วงเป็นตาราง (ค่าที่คำนวณแล้ว) · แถวแรกเป็นหัวตารางถ้า header */
export function readGrid(wb: Workbook, sheet: string, ref: string, header = true): Grid | null {
  const si = sheetIndex(wb, sheet); const rg = parseRange(ref);
  if (si < 0 || !rg) return null;
  const rect = { r1: rg.r1, c1: rg.c1, r2: Math.min(rg.r2, rg.r1 + LIMIT.rows), c2: Math.min(rg.c2, rg.c1 + LIMIT.cols - 1) };
  // ไม่ให้เกินขอบข้อมูลจริง (เลือกทั้งคอลัมน์)
  let lastR = rect.r1;
  for (const k of Object.keys(wb.sheets[si].cells)) { const p = /^([A-Z]+)(\d+)$/.exec(k); if (!p) continue; const r = Number(p[2]) - 1; if (r > lastR && r <= rect.r2) lastR = r; }
  rect.r2 = Math.max(rect.r1, lastR);
  const eng = new Engine(wb);
  const rows: Val[][] = [];
  for (let r = rect.r1; r <= rect.r2; r++) { const row: Val[] = []; for (let c = rect.c1; c <= rect.c2; c++) row.push(eng.value(si, r, c)); rows.push(row); }
  const hasHead = header && rows.length > 1;
  const headers = Array.from({ length: rect.c2 - rect.c1 + 1 }, (_, i) => (hasHead ? txt(rows[0][i]) : "") || colName(rect.c1 + i));
  return { sheet: wb.sheets[si].name, rect, header: hasHead, headers, rows: hasHead ? rows.slice(1) : rows, truncated: rg.r2 - rg.r1 > LIMIT.rows || rg.c2 - rg.c1 + 1 > LIMIT.cols };
}
export const txt = (v: Val | undefined): string => (v == null ? "" : v instanceof FErr ? v.code : formatValue(v));
const dataRow0 = (g: Grid) => g.rect.r1 + (g.header ? 1 : 0);

// ── ข้อมูลส่วนบุคคล ───────────────────────────────────────────
const PII_HEAD = /(โทร|เบอร์|phone|mobile|tel\b|อีเมล|e-?mail|ชื่อลูกค้า|ลูกค้า|customer|ผู้ซื้อ|buyer|ที่อยู่|address|บัตรประชาชน|เลขบัตร|id ?card|national ?id|line ?id|ไลน์|facebook|ชื่อ-?นามสกุล|นามสกุล|full ?name|contact)/i;
const PHONE = /^(\+?66|0)\s?[689]\d([\s-]?\d){7}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IDCARD = /^\d{1}-?\d{4}-?\d{5}-?\d{2}-?\d{1}$/;
/** คอลัมน์ที่เป็นข้อมูลส่วนบุคคล (จากหัวตาราง หรือค่าเกินครึ่งเป็นเบอร์/อีเมล/เลขบัตร) */
export function piiColumns(g: Grid): number[] {
  const out: number[] = [];
  g.headers.forEach((h, i) => {
    if (g.header && PII_HEAD.test(h)) { out.push(i); return; }
    const vals = g.rows.map((r) => txt(r[i]).trim()).filter(Boolean).slice(0, 200);
    if (vals.length && vals.filter((v) => PHONE.test(v.replace(/[()]/g, "")) || EMAIL.test(v) || IDCARD.test(v)).length / vals.length > 0.5) out.push(i);
  });
  return out;
}
const maskOne = (s: string) => (EMAIL.test(s) ? `***@${s.split("@")[1]}` : s.length <= 2 ? "**" : `${s[0]}***${s.slice(-1)}`);
/** สำเนาตารางที่ปิดบังคอลัมน์ส่วนบุคคล — ส่งให้ AI */
export function maskedForAi(g: Grid, pii: number[]): { headers: string[]; rows: string[][]; masked: string[] } {
  const take = g.rows.slice(0, LIMIT.aiRows);
  const maxCols = Math.max(1, Math.floor(LIMIT.aiCells / Math.max(1, take.length)));
  const cols = g.headers.slice(0, maxCols);
  return { headers: cols, rows: take.map((r) => cols.map((_, i) => { const s = txt(r[i]).slice(0, 80); return pii.includes(i) && s ? maskOne(s) : s; })), masked: pii.map((i) => g.headers[i]) };
}

// ── แปลงคอลัมน์ ───────────────────────────────────────────────
export type TransformFn = "trim" | "upper" | "lower" | "title" | "phone_th" | "date_iso" | "sku" | "number" | "split" | "merge" | "map" | "remove_spaces";
export type TransformSpec = { fn: TransformFn; /** ทำต่อเนื่อง เช่น ["trim","upper"] */ then?: TransformFn[]; col: number; into?: "same" | "new"; sep?: string; part?: number; cols?: number[]; joiner?: string; map?: Record<string, string>; header?: string };
const TH_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const thDigits = (s: string) => s.replace(/[๐-๙]/g, (d) => String(TH_DIGITS.indexOf(d)));
export function phoneTh(s: string): string | null {
  const d = thDigits(s).replace(/[^\d+]/g, "").replace(/^\+?66/, "0");
  if (/^0[689]\d{8}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (/^0[2-7]\d{7}$/.test(d)) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`;
  return null;
}
const TH_MON: Record<string, number> = { "ม.ค.": 1, "ก.พ.": 2, "มี.ค.": 3, "เม.ย.": 4, "พ.ค.": 5, "มิ.ย.": 6, "ก.ค.": 7, "ส.ค.": 8, "ก.ย.": 9, "ต.ค.": 10, "พ.ย.": 11, "ธ.ค.": 12 };
export function dateIso(v: Val): string | null {
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000); return d.toISOString().slice(0, 10); }
  const s = thDigits(String(v ?? "")).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  let y: number, mo: number, d: number;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else if ((m = /^(\d{1,2})\s*([ก-๙.]+)\s*(\d{2,4})$/.exec(s)) && TH_MON[m[2].replace(/\s/g, "")]) { d = +m[1]; mo = TH_MON[m[2].replace(/\s/g, "")]; y = +m[3]; }
  else return null;
  if (y < 100) y += y >= 50 ? 1957 : 2000; // 2 หลัก: 67 → 2567 พ.ศ. → 2024
  if (y > 2400) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : null;
}
const numOf = (s: string) => { const n = Number(thDigits(s).replace(/[,\s฿]|บาท|thb/gi, "")); return Number.isFinite(n) && s.trim() !== "" ? n : null; };

function applyFn(spec: TransformSpec, row: Val[]): CellValueOut {
  const v = row[spec.col], s = txt(v);
  switch (spec.fn) {
    case "trim": return s.replace(/\s+/g, " ").trim();
    case "remove_spaces": return s.replace(/\s+/g, "");
    case "upper": return s.toUpperCase();
    case "lower": return s.toLowerCase();
    case "title": return s.toLowerCase().replace(/\b\p{L}/gu, (x) => x.toUpperCase());
    case "phone_th": return s ? phoneTh(s) ?? s : s;
    case "date_iso": return s ? dateIso(v) ?? s : s;
    case "sku": return s.replace(/\s+/g, "").toUpperCase();
    case "number": { const n = numOf(s); return n ?? s; }
    case "split": { const parts = s.split(spec.sep ?? " "); return (parts[spec.part ?? 0] ?? "").trim(); }
    case "merge": return (spec.cols ?? [spec.col]).map((i) => txt(row[i]).trim()).filter(Boolean).join(spec.joiner ?? " ");
    case "map": { const k = s.trim(); return spec.map?.[k] ?? spec.map?.[k.toLowerCase()] ?? ""; }
  }
  return s;
}
type CellValueOut = string | number;
const toCell = (x: CellValueOut, old?: Cell | null): Cell | null => (x === "" ? (old?.st ? { v: null, st: old.st } : null) : { ...(old?.st ? { st: old.st } : {}), ...(old?.fmt && typeof x === "number" ? { fmt: old.fmt } : {}), v: x });

/** คอลัมน์ว่างแรกทางขวาของช่วง (สำหรับ "ใส่คอลัมน์ใหม่") */
function freeCol(wb: Workbook, si: number, g: Grid): number {
  const used = new Set<number>(); for (const k of Object.keys(wb.sheets[si].cells)) { const m = /^([A-Z]+)\d+$/.exec(k); if (m) { let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; used.add(n - 1); } }
  let c = g.rect.c2 + 1; while (used.has(c)) c++; return c;
}
export function transformOps(wb: Workbook, g: Grid, spec: TransformSpec): AiResult {
  const si = sheetIndex(wb, g.sheet); const sh = wb.sheets[si];
  const into = spec.into ?? (spec.fn === "map" || spec.fn === "split" || spec.fn === "merge" ? "new" : "same");
  const outC = into === "same" ? g.rect.c1 + spec.col : freeCol(wb, si, g);
  const ops: Op[] = [], preview: PreviewRow[] = [];
  const r0 = dataRow0(g);
  if (into === "new" && g.header) { const a = addr(g.rect.r1, outC); const h = spec.header || `${g.headers[spec.col]} (${spec.fn})`; ops.push({ t: "cell", s: sh.name, a, v: { v: h, st: { b: true } }, b: sh.cells[a] ?? null }); preview.push({ sheet: sh.name, cell: a, before: txt(sh.cells[a]?.v ?? null), after: h }); }
  g.rows.forEach((row, i) => {
    const a = addr(r0 + i, outC), old = sh.cells[a] ?? null;
    if (into === "same" && old?.f) return; // ไม่ทับสูตร
    let nv = applyFn(spec, row);
    for (const fn of spec.then ?? []) { const r2 = [...row]; r2[spec.col] = nv; nv = applyFn({ ...spec, fn }, r2); }
    const before = into === "same" ? txt(row[spec.col]) : txt(old?.v ?? null);
    if (String(nv) === before && (typeof nv !== "number" || typeof old?.v === "number")) return;
    ops.push({ t: "cell", s: sh.name, a, v: toCell(nv, old), b: old });
    preview.push({ sheet: sh.name, cell: a, before, after: String(nv) });
  });
  return { kind: "ops", ops, preview: preview.slice(0, 500), total: preview.length, summary: `${spec.fn} → ${colName(outC)} · ${preview.length}` };
}

// ── หาข้อผิดพลาด / ค่าผิดปกติ / ซ้ำ ─────────────────────────────
export function findIssues(g: Grid): Finding[] {
  const out: Finding[] = []; const r0 = dataRow0(g);
  g.headers.forEach((h, ci) => {
    const col = g.rows.map((r) => r[ci]);
    const nums = col.filter((v): v is number => typeof v === "number");
    const texts = col.filter((v) => typeof v === "string" && v.trim() !== "") as string[];
    col.forEach((v, i) => { if (v instanceof FErr) out.push({ cell: addr(r0 + i, g.rect.c1 + ci), level: "error", msg: `${h}: ${v.code}` }); });
    // ตัวเลขปนข้อความ (คอลัมน์ตัวเลขเป็นส่วนใหญ่)
    if (nums.length >= 5 && texts.length && texts.length / (nums.length + texts.length) < 0.2) col.forEach((v, i) => { if (typeof v === "string" && v.trim()) out.push({ cell: addr(r0 + i, g.rect.c1 + ci), level: "warn", msg: `${h}: "${v.slice(0, 30)}" ไม่ใช่ตัวเลข (คอลัมน์นี้เป็นตัวเลข)` }); });
    // ค่าผิดปกติ (IQR × 3)
    if (nums.length >= 8) {
      const s = [...nums].sort((a, b) => a - b); const q = (p: number) => s[Math.floor((s.length - 1) * p)];
      const iqr = q(0.75) - q(0.25), lo = q(0.25) - 3 * iqr, hi = q(0.75) + 3 * iqr;
      if (iqr > 0) col.forEach((v, i) => { if (typeof v === "number" && (v < lo || v > hi)) out.push({ cell: addr(r0 + i, g.rect.c1 + ci), level: "warn", msg: `${h}: ${v} สูง/ต่ำผิดปกติ (ช่วงปกติ ≈ ${Math.round(q(0.25))}–${Math.round(q(0.75))})` }); });
    }
    // ซ้ำ (คอลัมน์รหัส/SKU/เลขที่)
    if (/(sku|รหัส|code|เลขที่|no\.?$|id$|serial|sn)/i.test(h) || (texts.length > 5 && new Set(texts).size / texts.length > 0.9)) {
      const seen = new Map<string, number>();
      col.forEach((v, i) => { const k = txt(v).trim().toUpperCase(); if (!k) return; const p = seen.get(k); if (p != null) out.push({ cell: addr(r0 + i, g.rect.c1 + ci), level: "warn", msg: `${h}: "${k}" ซ้ำกับแถว ${r0 + p + 1}` }); else seen.set(k, i); });
    }
    // ช่องว่างแทรกในคอลัมน์ที่เกือบเต็ม
    const blanks = col.map((v, i) => (v == null || v === "" ? i : -1)).filter((i) => i >= 0);
    if (col.length >= 5 && blanks.length && blanks.length / col.length <= 0.1) blanks.forEach((i) => out.push({ cell: addr(r0 + i, g.rect.c1 + ci), level: "info", msg: `${h}: ว่าง` }));
    // ช่องว่างหน้า/หลังข้อความ
    col.forEach((v, i) => { if (typeof v === "string" && v !== v.trim() && v.trim()) out.push({ cell: addr(r0 + i, g.rect.c1 + ci), level: "info", msg: `${h}: มีช่องว่างหน้า/หลัง` }); });
  });
  return out.slice(0, 500);
}

// ── สรุป/ไพวอต → ชีตใหม่ ─────────────────────────────────────────
export type PivotSpec = { group: number; value?: number; agg: "sum" | "count" | "avg" | "min" | "max"; title?: string };
export function pivotOps(wb: Workbook, g: Grid, p: PivotSpec): AiResult {
  const m = new Map<string, number[]>();
  for (const r of g.rows) { const k = txt(r[p.group]).trim() || "(ว่าง)"; const v = p.value != null ? r[p.value] : 1; const arr = m.get(k) ?? []; if (typeof v === "number") arr.push(v); else if (p.agg === "count") arr.push(1); m.set(k, arr); }
  const agg = (xs: number[]) => p.agg === "count" ? xs.length : !xs.length ? 0 : p.agg === "sum" ? xs.reduce((a, b) => a + b, 0) : p.agg === "avg" ? xs.reduce((a, b) => a + b, 0) / xs.length : p.agg === "min" ? Math.min(...xs) : Math.max(...xs);
  const rows = [...m].map(([k, xs]) => [k, Math.round(agg(xs) * 100) / 100] as const).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 5000);
  const vh = p.value != null ? `${p.agg.toUpperCase()} ${g.headers[p.value]}` : "COUNT";
  const cells: Record<string, Cell> = { A1: { v: g.headers[p.group], st: { b: true } }, B1: { v: vh, st: { b: true } } };
  rows.forEach(([k, v], i) => { cells[addr(i + 1, 0)] = { v: k }; cells[addr(i + 1, 1)] = { v, fmt: "number" }; });
  const name = (p.title || `สรุป ${g.headers[p.group]}`).slice(0, 31);
  const chart = { id: `ai${Date.now().toString(36)}`, ref: `A1:B${Math.min(rows.length, 30) + 1}`, type: rows.length <= 8 ? "pie" as const : "bar" as const, title: name, r: 1, c: 3, w: 480, h: 280 };
  return {
    kind: "ops", ops: [{ t: "sheet_add", name, sheet: { name, cells, frozen: 1, rows: Math.max(50, rows.length + 5), cols: 10, charts: [chart] } }],
    preview: rows.slice(0, 20).map(([k, v], i) => ({ sheet: name, cell: `A${i + 2}:B${i + 2}`, before: "", after: `${k} → ${v}` })), total: rows.length,
    summary: `${name}: ${rows.length}`,
  };
}
export function chartOps(wb: Workbook, g: Grid, type: "bar" | "line" | "pie", title?: string): AiResult {
  const sh = wb.sheets[sheetIndex(wb, g.sheet)];
  const ref = rangeText({ r1: g.rect.r1, c1: g.rect.c1, r2: g.rect.r1 + (g.header ? 1 : 0) + g.rows.length - 1, c2: g.rect.c2 });
  const chart = { id: `ai${Date.now().toString(36)}`, ref, type, ...(title ? { title: title.slice(0, 120) } : {}), r: g.rect.r1, c: g.rect.c2 + 2, w: 480, h: 280 };
  return { kind: "ops", ops: [{ t: "props", s: sh.name, k: "charts", v: [...(sh.charts ?? []), chart] }], preview: [{ sheet: sh.name, cell: ref, before: "", after: `${type} · ${title ?? ref}` }], total: 1, summary: `chart ${type} ${ref}` };
}

// ── สูตรจากคำอธิบาย (สำรอง ไม่มี AI) ──────────────────────────────
export function ruleFormula(prompt: string, g: Grid): { formula: string; explain: string } | null {
  const p = prompt.toLowerCase();
  const ci = Math.max(0, g.headers.findIndex((h) => h && p.includes(h.toLowerCase())));
  const c = g.rect.c1 + ci, r1 = dataRow0(g) + 1, r2 = g.rect.r1 + (g.header ? 1 : 0) + g.rows.length;
  const rg = `${colName(c)}${r1}:${colName(c)}${r2}`;
  const fn = /เฉลี่ย|average|avg/.test(p) ? "AVERAGE" : /นับ|count|จำนวน/.test(p) ? "COUNTA" : /สูงสุด|มากสุด|max/.test(p) ? "MAX" : /ต่ำสุด|น้อยสุด|min/.test(p) ? "MIN" : /รวม|ผลรวม|sum|total/.test(p) ? "SUM" : null;
  if (!fn) return null;
  return { formula: `${fn}(${rg})`, explain: `${fn} ของ ${g.headers[ci]} (${rg})` };
}
/** เดางานจากคำพูด (ใช้เมื่อไม่มีคีย์ AI หรือ AI ตอบไม่ได้) */
export function guessTask(prompt: string): "formula" | "clean" | "categorize" | "detect" | "pivot" | "chart" | "ask" | "explain" | "template" {
  const p = prompt.toLowerCase();
  if (/อธิบาย|explain/.test(p)) return "explain";
  if (/แม่แบบ|template/.test(p)) return "template";
  if (/กราฟ|chart|แผนภูมิ/.test(p)) return "chart";
  if (/สรุป|ไพวอต|pivot|แยกตาม|group/.test(p)) return "pivot";
  if (/ผิด|ซ้ำ|ผิดปกติ|error|duplicate|outlier|ตรวจ/.test(p)) return "detect";
  if (/จัดกลุ่ม|หมวด|categor|ประเภท/.test(p)) return "categorize";
  if (/สูตร|formula|=|รวม|เฉลี่ย|นับ/.test(p)) return "formula";
  if (/ตัดช่องว่าง|trim|เบอร์|วันที่|ตัวพิมพ์|แยก|รวมคอลัมน์|ทำความสะอาด|clean|sku|ตัวเลข/.test(p)) return "clean";
  return "ask";
}
export function guessClean(prompt: string): TransformFn {
  const p = prompt.toLowerCase();
  if (/เบอร์|โทร|phone/.test(p)) return "phone_th";
  if (/วันที่|date/.test(p)) return "date_iso";
  if (/sku|รหัส/.test(p)) return "sku";
  if (/ตัวใหญ่|upper/.test(p)) return "upper";
  if (/ตัวเล็ก|lower/.test(p)) return "lower";
  if (/ตัวเลข|number/.test(p)) return "number";
  if (/แยก|split/.test(p)) return "split";
  if (/รวม|merge|ต่อ/.test(p)) return "merge";
  return "trim";
}
