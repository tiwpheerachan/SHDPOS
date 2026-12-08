// =====================================================================
// ตัวคิดสูตรของชีตงาน — เขียนเอง ปลอดภัย (ไม่มี eval / new Function)
//   lexer → parser (Pratt) → ตัวประเมินค่าแบบขี้เกียจ (คำนวณเมื่อถูกขอ + แคช + ตรวจวนซ้ำ)
//   รองรับ: ตัวเลข/ข้อความ/TRUE/FALSE · + - * / ^ & = <> < > <= >= · % · อ้างช่อง A1 $A$1 · ช่วง A1:B9, A:B
//           อ้างข้ามชีต Sheet2!A1, 'ชื่อ มีวรรค'!A1:B9 · ฟังก์ชันพื้นฐาน (ดู FUNCS)
//   transformRefs: เลื่อนอ้างอิงเมื่อคัดลอก/เติม/แทรก/ลบแถว-คอลัมน์/เปลี่ยนชื่อชีต
// =====================================================================
import { colIndex, colName, dateFromSerial, extent, parseAddr, parseDateText, parseTimeText, serialFromDate, type CellValue, type NumFmt, type Workbook } from "./model";
import { formatCode, nfKind, FMT_CODE } from "./numfmt";
import { filteredOutRows, manualHiddenRows } from "./filter";

export class FErr { constructor(public code: "#REF!" | "#DIV/0!" | "#VALUE!" | "#NAME?" | "#N/A" | "#NUM!" | "#CIRC!" | "#ERROR!") {} toString() { return this.code; } }
export type Val = number | string | boolean | null | FErr;

// ── lexer ─────────────────────────────────────────────────────
type Tok =
  | { t: "num"; v: number; s: number; e: number }
  | { t: "str"; v: string; s: number; e: number }
  | { t: "ref"; sheet: string | null; a: string; b: string | null; col: boolean; s: number; e: number }
  | { t: "id"; v: string; s: number; e: number }
  | { t: "op"; v: string; s: number; e: number }
  | { t: "err"; v: string; s: number; e: number };

const SHEETP = String.raw`(?:'((?:[^']|'')+)'|([A-Za-z_฀-๿][A-Za-z0-9_.฀-๿]*))!`;
const CELL = String.raw`\$?[A-Za-z]{1,3}\$?[0-9]{1,7}`;
const COL = String.raw`\$?[A-Za-z]{1,3}`;
const RE_CELLRANGE = new RegExp(`(?:${SHEETP})?(${CELL})(?::(${CELL}))?`, "y");
const RE_COLRANGE = new RegExp(`(?:${SHEETP})?(${COL}):(${COL})`, "y");
const RE_NUM = /(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
const RE_ID = /[A-Za-z_\u0E00-\u0E7F][A-Za-z0-9_.\u0E00-\u0E7F]*/y;
const RE_ERR = /#(?:REF!|DIV\/0!|VALUE!|NAME\?|N\/A|NUM!|CIRC!)/y;
const boundaryOk = (src: string, i: number) => !/[A-Za-z0-9_(.!]/.test(src[i] ?? "");

export function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const tryRe = (re: RegExp) => { re.lastIndex = i; const m = re.exec(src); return m && m.index === i ? m : null; };
  while (i < src.length) {
    const ch = src[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") { i++; continue; }
    if (ch === '"') {
      let j = i + 1, v = "";
      for (;;) {
        if (j >= src.length) throw new FErr("#ERROR!");
        if (src[j] === '"') { if (src[j + 1] === '"') { v += '"'; j += 2; continue; } j++; break; }
        v += src[j++];
      }
      out.push({ t: "str", v, s: i, e: j }); i = j; continue;
    }
    let m = tryRe(RE_ERR);
    if (m) { out.push({ t: "err", v: m[0], s: i, e: i + m[0].length }); i += m[0].length; continue; }
    m = tryRe(RE_CELLRANGE);
    if (m && boundaryOk(src, i + m[0].length)) {
      const sheet = m[1] != null ? m[1].replace(/''/g, "'") : m[2] ?? null;
      out.push({ t: "ref", sheet, a: m[3].toUpperCase(), b: m[4] ? m[4].toUpperCase() : null, col: false, s: i, e: i + m[0].length });
      i += m[0].length; continue;
    }
    m = tryRe(RE_COLRANGE);
    if (m && boundaryOk(src, i + m[0].length)) {
      const sheet = m[1] != null ? m[1].replace(/''/g, "'") : m[2] ?? null;
      out.push({ t: "ref", sheet, a: m[3].toUpperCase(), b: m[4].toUpperCase(), col: true, s: i, e: i + m[0].length });
      i += m[0].length; continue;
    }
    m = tryRe(RE_NUM);
    if (m) { out.push({ t: "num", v: Number(m[0]), s: i, e: i + m[0].length }); i += m[0].length; continue; }
    m = tryRe(RE_ID);
    if (m) { out.push({ t: "id", v: m[0].toUpperCase(), s: i, e: i + m[0].length }); i += m[0].length; continue; }
    const two = src.slice(i, i + 2);
    if (two === "<=" || two === ">=" || two === "<>") { out.push({ t: "op", v: two, s: i, e: i + 2 }); i += 2; continue; }
    if ("+-*/^&=<>%(),;:".includes(ch)) { out.push({ t: "op", v: ch === ";" ? "," : ch, s: i, e: i + 1 }); i++; continue; }
    throw new FErr("#ERROR!");
  }
  return out;
}

// ── parser ────────────────────────────────────────────────────
type RefPart = { r: number; c: number; absR: boolean; absC: boolean };
export type Node =
  | { k: "num"; v: number } | { k: "str"; v: string } | { k: "bool"; v: boolean } | { k: "err"; v: FErr }
  | { k: "ref"; sheet: string | null; a: RefPart; b: RefPart | null; col: boolean }
  | { k: "un"; op: string; x: Node } | { k: "pct"; x: Node }
  | { k: "bin"; op: string; l: Node; r: Node }
  | { k: "call"; name: string; args: Node[] }
  | { k: "name"; v: string };

function refPart(s: string, col: boolean): RefPart {
  if (col) { const absC = s.startsWith("$"); return { r: 0, c: colIndex(s.replace(/\$/g, "")), absR: false, absC }; }
  const m = /^(\$?)([A-Z]{1,3})(\$?)(\d+)$/.exec(s)!;
  return { r: Number(m[4]) - 1, c: colIndex(m[2]), absC: !!m[1], absR: !!m[3] };
}
const BIN: Record<string, number> = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };

export function parse(src: string): Node {
  const toks = lex(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => { const t = toks[p]; return !!t && t.t === "op" && t.v === v; };
  const expect = (v: string) => { if (!isOp(v)) throw new FErr("#ERROR!"); p++; };
  function primary(): Node {
    const t = peek();
    if (!t) throw new FErr("#ERROR!");
    p++;
    switch (t.t) {
      case "num": return { k: "num", v: t.v };
      case "str": return { k: "str", v: t.v };
      case "err": return { k: "err", v: new FErr(t.v as FErr["code"]) };
      case "ref": return { k: "ref", sheet: t.sheet, a: refPart(t.a, t.col), b: t.b ? refPart(t.b, t.col) : null, col: t.col };
      case "id": {
        if (isOp("(")) {
          p++;
          const args: Node[] = [];
          if (!isOp(")")) {
            for (;;) {
              // อาร์กิวเมนต์ว่าง เช่น IF(A1,,1)
              if (isOp(",") || isOp(")")) args.push({ k: "str", v: "" }); else args.push(expr(0));
              if (isOp(",")) { p++; continue; }
              break;
            }
          }
          expect(")");
          return { k: "call", name: t.v, args };
        }
        if (t.v === "TRUE" || t.v === "FALSE") return { k: "bool", v: t.v === "TRUE" };
        return { k: "name", v: t.v };
      }
      case "op":
        if (t.v === "(") { const x = expr(0); expect(")"); return x; }
        if (t.v === "-" || t.v === "+") { const x = expr(6); return t.v === "-" ? { k: "un", op: "-", x } : x; }
        throw new FErr("#ERROR!");
    }
  }
  function expr(minP: number): Node {
    let l = primary();
    for (;;) {
      const t = peek();
      if (!t || t.t !== "op") break;
      if (t.v === "%") { p++; l = { k: "pct", x: l }; continue; }
      const prec = BIN[t.v];
      if (prec == null || prec < minP) break;
      p++;
      // ทุกตัวดำเนินการเป็นแบบซ้ายไปขวา (Excel: 2^3^2 = 64)
      const r = expr(prec + 1);
      l = { k: "bin", op: t.v, l, r };
    }
    return l;
  }
  const n = expr(0);
  if (p !== toks.length) throw new FErr("#ERROR!");
  return n;
}

// ── ตัวประเมินค่า ─────────────────────────────────────────────
class RangeV {
  constructor(public eng: Engine, public si: number, public r1: number, public c1: number, public r2: number, public c2: number) {}
  get h() { return this.r2 - this.r1 + 1; }
  get w() { return this.c2 - this.c1 + 1; }
  at(dr: number, dc: number): Val { return this.eng.value(this.si, this.r1 + dr, this.c1 + dc); }
  *each(): Generator<Val> { for (let r = this.r1; r <= this.r2; r++) for (let c = this.c1; c <= this.c2; c++) yield this.eng.value(this.si, r, c); }
}
type Arg = Val | RangeV;

const fmtGeneral = (n: number) => {
  if (Number.isInteger(n)) return String(n);
  const s = String(Number(n.toPrecision(15)));
  return s;
};
export function toStr(v: Val): string {
  if (v instanceof FErr) throw v;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return fmtGeneral(v);
  return v;
}
export function toNum(v: Val): number {
  if (v instanceof FErr) throw v;
  if (v == null) return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return v;
  const t = v.trim().replace(/,/g, "");
  if (t === "") return 0;
  const pct = t.endsWith("%");
  const n = Number(pct ? t.slice(0, -1) : t);
  if (!Number.isFinite(n)) throw new FErr("#VALUE!");
  return pct ? n / 100 : n;
}
function toBool(v: Val): boolean {
  if (v instanceof FErr) throw v;
  if (v == null) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  const u = v.trim().toUpperCase();
  if (u === "TRUE") return true;
  if (u === "FALSE" || u === "") return false;
  throw new FErr("#VALUE!");
}
const scalar = (a: Arg): Val => (a instanceof RangeV ? (a.h === 1 && a.w === 1 ? a.at(0, 0) : (() => { throw new FErr("#VALUE!"); })()) : a);
/** ค่าตัวเลขสำหรับฟังก์ชันรวม: ช่วง = เฉพาะตัวเลข (ข้ามข้อความ/ว่าง) · ค่าตรง = แปลงเป็นตัวเลข */
function* nums(args: Arg[]): Generator<number> {
  for (const a of args) {
    if (a instanceof RangeV) { for (const v of a.each()) { if (v instanceof FErr) throw v; if (typeof v === "number") yield v; } }
    else if (a !== null && !(typeof a === "string" && a === "")) yield toNum(a);
  }
}
function cmp(a: Val, b: Val): number {
  // Excel: ตัวเลข < ข้อความ < TRUE/FALSE · ข้อความไม่สนตัวพิมพ์
  const rank = (x: Val) => (x == null ? 0 : typeof x === "number" ? 1 : typeof x === "string" ? 2 : 3);
  const A = a == null ? (typeof b === "string" ? "" : typeof b === "boolean" ? false : 0) : a;
  const B = b == null ? (typeof a === "string" ? "" : typeof a === "boolean" ? false : 0) : b;
  if (A instanceof FErr) throw A; if (B instanceof FErr) throw B;
  const ra = rank(A), rb = rank(B);
  if (ra !== rb) return ra - rb;
  if (typeof A === "number" && typeof B === "number") return A === B ? 0 : A < B ? -1 : 1;
  if (typeof A === "string" && typeof B === "string") { const x = A.toLowerCase(), y = B.toLowerCase(); return x === y ? 0 : x < y ? -1 : 1; }
  return Number(A) - Number(B);
}
/** เทียบเพื่อค้นหา (VLOOKUP/MATCH/COUNTIF): ข้อความที่เป็นตัวเลขเท่ากับตัวเลขได้ (ผ่อนปรน: รหัส SKU ที่นำเข้ามาเป็นตัวเลข/ข้อความปนกัน) */
function looseEq(a: Val, b: Val): boolean {
  if (a instanceof FErr || b instanceof FErr) return false;
  if (a == null || b == null) return (a ?? "") === (b ?? "");
  if (typeof a === "number" || typeof b === "number") {
    const x = typeof a === "number" ? a : Number(String(a).trim()), y = typeof b === "number" ? b : Number(String(b).trim());
    if (Number.isFinite(x) && Number.isFinite(y) && String(a).trim() !== "" && String(b).trim() !== "") return x === y;
  }
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}
function criteria(c: Val): (v: Val) => boolean {
  if (c instanceof FErr) throw c;
  if (typeof c === "number" || typeof c === "boolean") return (v) => looseEq(v, c);
  const s = String(c ?? "");
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(s)!;
  const op = m[1] ?? "=", rest = m[2];
  const n = rest.trim() !== "" && Number.isFinite(Number(rest)) ? Number(rest) : null;
  if (n != null && op !== "=" && op !== "<>") return (v) => typeof v === "number" && (op === "<" ? v < n : op === ">" ? v > n : op === "<=" ? v <= n : v >= n);
  if (op === "<" || op === ">" || op === "<=" || op === ">=") return (v) => typeof v === "string" && (() => { const k = cmp(v, rest); return op === "<" ? k < 0 : op === ">" ? k > 0 : op === "<=" ? k <= 0 : k >= 0; })();
  const wild = /(^|[^~])[*?]/.test(rest);
  const re = wild ? wildRe(rest, true) : null;
  if (!wild && /~[*?~]/.test(rest)) { const lit = rest.replace(/~([*?~])/g, "$1"); const eq2 = (v: Val) => looseEq(v, lit); return op === "<>" ? (v) => !eq2(v) : eq2; }
  const eq = (v: Val) => (re ? v != null && !(v instanceof FErr) && re.test(String(v)) : n != null ? looseEq(v, n) : rest === "" ? v == null || v === "" : looseEq(v, rest));
  return op === "<>" ? (v) => !eq(v) : eq;
}
/** ข้อความที่มี * ? (~ = ตัวอักษรจริง) → RegExp */
export function wildRe(pat: string, whole: boolean): RegExp {
  let out = "";
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (ch === "~" && i + 1 < pat.length && "*?~".includes(pat[i + 1])) { out += "\\" + pat[++i]; continue; }
    if (ch === "*") out += ".*"; else if (ch === "?") out += "."; else out += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(whole ? `^${out}$` : out, "is");
}
const roundTo = (x: number, d: number, mode: "round" | "up" | "down") => {
  const f = Math.pow(10, d), y = Math.abs(x) * f;
  const r = mode === "round" ? Math.round(Number(y.toPrecision(15))) : mode === "up" ? Math.ceil(Number(y.toPrecision(15))) : Math.floor(Number(y.toPrecision(15)));
  return (Math.sign(x) * r) / f;
};
function textFmt(v: Val, pat: string): string {
  if (v instanceof FErr) throw v;
  if (typeof v === "string") { const n = Number(v.replace(/,/g, "")); if (v.trim() !== "" && Number.isFinite(n)) v = n; else return formatCode(v, pat).text; }
  return formatCode(v == null ? 0 : typeof v === "boolean" ? (v ? 1 : 0) : v, pat).text;
}

type Fn = (a: Arg[], e: Engine) => Arg;
const need = (a: Arg[], min: number, max = min) => { if (a.length < min || a.length > max) throw new FErr("#VALUE!"); };
// ── ฟังก์ชันเพิ่มเติม (สถิติ/เงื่อนไขหลายข้อ/ค้นหา/ข้อความ/วันที่) ──────────────────
const dateArg = (x: Arg): number => {
  const v = scalar(x);
  if (typeof v === "string") { const d = parseDateText(v); if (d != null) return d; const t = parseTimeText(v); if (t != null) return t; }
  return toNum(v);
};
const intArg = (x: Arg) => Math.trunc(toNum(scalar(x)));
const ymd = (n: number) => { const d = dateFromSerial(Math.floor(n)); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() }; };
const serialYmd = (y: number, m: number, d: number) => serialFromDate(new Date(Date.UTC(y, m, d)));
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
function addMonths(n: number, k: number): number { const { y, m, d } = ymd(n); const t = m + k, Y = y + Math.floor(t / 12), M = ((t % 12) + 12) % 12; return serialYmd(Y, M, Math.min(d, daysInMonth(Y, M))); }
/** ค่าทั้งหมดของอาร์กิวเมนต์ (ช่วง = ทุกช่อง) */
function* flat(args: Arg[]): Generator<Val> { for (const a of args) { if (a instanceof RangeV) yield* a.each(); else yield a; } }
function numList(args: Arg[]): number[] { return [...nums(args)]; }
function variance(xs: number[], sample: boolean): number { const n = xs.length; if (n < (sample ? 2 : 1)) throw new FErr("#DIV/0!"); const m = xs.reduce((s, x) => s + x, 0) / n; return xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - (sample ? 1 : 0)); }
function aggregate(fn: number, vals: Val[]): number {
  const ns: number[] = []; let nonEmpty = 0;
  for (const v of vals) { if (v instanceof FErr) throw v; if (v != null && v !== "") nonEmpty++; if (typeof v === "number") ns.push(v); }
  switch (fn) {
    case 1: if (!ns.length) throw new FErr("#DIV/0!"); return ns.reduce((s, x) => s + x, 0) / ns.length;
    case 2: return ns.length;
    case 3: return nonEmpty;
    case 4: return ns.length ? Math.max(...ns) : 0;
    case 5: return ns.length ? Math.min(...ns) : 0;
    case 6: return ns.length ? ns.reduce((s, x) => s * x, 1) : 0;
    case 7: return Math.sqrt(variance(ns, true));
    case 8: return Math.sqrt(variance(ns, false));
    case 9: return ns.reduce((s, x) => s + x, 0);
    case 10: return variance(ns, true);
    case 11: return variance(ns, false);
  }
  throw new FErr("#VALUE!");
}
/** คู่ (ช่วงเงื่อนไข, เงื่อนไข) → ฟังก์ชันตรวจตำแหน่ง (ทุกช่วงต้องขนาดเท่ากัน) */
function multiCriteria(pairs: Arg[], h: number, w: number): (dr: number, dc: number) => boolean {
  if (pairs.length % 2) throw new FErr("#VALUE!");
  const tests: { rg: RangeV; ok: (v: Val) => boolean }[] = [];
  for (let i = 0; i < pairs.length; i += 2) {
    const rg = pairs[i]; if (!(rg instanceof RangeV) || rg.h !== h || rg.w !== w) throw new FErr("#VALUE!");
    tests.push({ rg, ok: criteria(scalar(pairs[i + 1])) });
  }
  return (dr, dc) => tests.every((t) => t.ok(t.rg.at(dr, dc)));
}
const vec = (rg: RangeV) => { const n = Math.max(rg.h, rg.w), vert = rg.h >= rg.w; return { n, at: (i: number) => (vert ? rg.at(i, 0) : rg.at(0, i)) }; };
/** ค้นหาแบบ XLOOKUP/XMATCH → ตำแหน่ง (0-based) หรือ -1 */
function xfind(x: Val, rg: RangeV, mode: number, search: number): number {
  const { n, at } = vec(rg);
  const order = search < 0 ? Array.from({ length: n }, (_, i) => n - 1 - i) : Array.from({ length: n }, (_, i) => i);
  if (mode === 2) { const re = typeof x === "string" ? wildRe(x, true) : null; for (const i of order) { const v = at(i); if (re ? v != null && !(v instanceof FErr) && re.test(String(v)) : looseEq(v, x)) return i; } return -1; }
  for (const i of order) if (looseEq(at(i), x)) return i;
  if (mode === 0) return -1;
  let best = -1, bestV: Val = null;
  for (const i of order) {
    const v = at(i); if (v == null || v instanceof FErr || typeof v !== typeof x) continue;
    const k = cmp(v, x);
    if (mode === -1 && k < 0 && (best < 0 || cmp(v, bestV) > 0)) { best = i; bestV = v; }
    if (mode === 1 && k > 0 && (best < 0 || cmp(v, bestV) < 0)) { best = i; bestV = v; }
  }
  return best;
}
function holidaySet(a: Arg | undefined): Set<number> {
  const s = new Set<number>(); if (a == null) return s;
  for (const v of flat([a])) if (typeof v === "number") s.add(Math.floor(v)); else if (typeof v === "string" && v) { const d = parseDateText(v); if (d != null) s.add(Math.floor(d)); }
  return s;
}
const isWeekend = (n: number) => { const w = ymd(n).w; return w === 0 || w === 6; };
const TH_DIG = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const TH_POS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
function thaiWords(n: number, higher = false): string {
  if (n >= 1_000_000) { const hi = Math.floor(n / 1_000_000), lo = n % 1_000_000; return thaiWords(hi) + "ล้าน" + (lo ? thaiWords(lo, true) : ""); }
  const ds = String(n).split("").map(Number); let out = "";
  ds.forEach((d, i) => {
    const pos = ds.length - 1 - i; if (!d) return;
    if (pos === 0 && d === 1 && (ds.length > 1 || higher)) out += "เอ็ด";
    else if (pos === 1 && d === 1) out += "สิบ";
    else if (pos === 1 && d === 2) out += "ยี่สิบ";
    else out += TH_DIG[d] + TH_POS[pos];
  });
  return out;
}
export function bahtText(x: number): string {
  const neg = x < 0; x = Math.round(Math.abs(x) * 100);
  const baht = Math.floor(x / 100), st = x % 100;
  let s = (baht ? thaiWords(baht) + "บาท" : st ? "" : "ศูนย์บาท") + (st ? thaiWords(st) + "สตางค์" : "ถ้วน");
  if (neg) s = "ลบ" + s;
  return s;
}
const SPECIAL = () => null;
function EXTRA_FUNCS(): Record<string, Fn> {
  return {
    IFNA: SPECIAL, IFS: SPECIAL, SWITCH: SPECIAL, ROW: SPECIAL, COLUMN: SPECIAL, ROWS: SPECIAL, COLUMNS: SPECIAL, ISNA: SPECIAL, ISERR: SPECIAL, ISREF: SPECIAL, ISFORMULA: SPECIAL,
    SUBTOTAL: (a, e) => {
      if (a.length < 2) throw new FErr("#VALUE!");
      const code = intArg(a[0]), fn = code > 100 ? code - 100 : code;
      if (fn < 1 || fn > 11) throw new FErr("#VALUE!");
      const vals: Val[] = [];
      for (const x of a.slice(1)) {
        if (!(x instanceof RangeV)) { vals.push(x); continue; }
        const h = e.hiddenOf(x.si), sh = e.wb.sheets[x.si];
        for (let r = x.r1; r <= x.r2; r++) {
          if (h.filtered.has(r) || (code > 100 && h.manual.has(r))) continue;
          for (let c = x.c1; c <= x.c2; c++) { const cell = sh?.cells[`${colName(c)}${r + 1}`]; if (cell?.f && /SUBTOTAL\s*\(/i.test(cell.f)) continue; vals.push(x.eng.value(x.si, r, c)); }
        }
      }
      return aggregate(fn, vals);
    },
    SUMIFS: (a) => { if (a.length < 3) throw new FErr("#VALUE!"); const sm = a[0]; if (!(sm instanceof RangeV)) throw new FErr("#VALUE!"); const ok = multiCriteria(a.slice(1), sm.h, sm.w); let s = 0; for (let r = 0; r < sm.h; r++) for (let c = 0; c < sm.w; c++) if (ok(r, c)) { const v = sm.at(r, c); if (typeof v === "number") s += v; } return s; },
    COUNTIFS: (a) => { if (a.length < 2) throw new FErr("#VALUE!"); const f = a[0]; if (!(f instanceof RangeV)) throw new FErr("#VALUE!"); const ok = multiCriteria(a, f.h, f.w); let k = 0; for (let r = 0; r < f.h; r++) for (let c = 0; c < f.w; c++) if (ok(r, c)) k++; return k; },
    AVERAGEIFS: (a) => { if (a.length < 3) throw new FErr("#VALUE!"); const sm = a[0]; if (!(sm instanceof RangeV)) throw new FErr("#VALUE!"); const ok = multiCriteria(a.slice(1), sm.h, sm.w); let s = 0, k = 0; for (let r = 0; r < sm.h; r++) for (let c = 0; c < sm.w; c++) if (ok(r, c)) { const v = sm.at(r, c); if (typeof v === "number") { s += v; k++; } } if (!k) throw new FErr("#DIV/0!"); return s / k; },
    MAXIFS: (a) => { if (a.length < 3) throw new FErr("#VALUE!"); const sm = a[0]; if (!(sm instanceof RangeV)) throw new FErr("#VALUE!"); const ok = multiCriteria(a.slice(1), sm.h, sm.w); let m = -Infinity; for (let r = 0; r < sm.h; r++) for (let c = 0; c < sm.w; c++) if (ok(r, c)) { const v = sm.at(r, c); if (typeof v === "number") m = Math.max(m, v); } return m === -Infinity ? 0 : m; },
    MINIFS: (a) => { if (a.length < 3) throw new FErr("#VALUE!"); const sm = a[0]; if (!(sm instanceof RangeV)) throw new FErr("#VALUE!"); const ok = multiCriteria(a.slice(1), sm.h, sm.w); let m = Infinity; for (let r = 0; r < sm.h; r++) for (let c = 0; c < sm.w; c++) if (ok(r, c)) { const v = sm.at(r, c); if (typeof v === "number") m = Math.min(m, v); } return m === Infinity ? 0 : m; },
    SUMPRODUCT: (a) => { if (!a.length) throw new FErr("#VALUE!"); const rs = a.map((x) => (x instanceof RangeV ? x : null)); const f = rs[0]; if (!f || rs.some((r) => !r || r.h !== f.h || r.w !== f.w)) throw new FErr("#VALUE!"); let s = 0; for (let r = 0; r < f.h; r++) for (let c = 0; c < f.w; c++) { let p = 1; for (const g of rs) { const v = g!.at(r, c); if (v instanceof FErr) throw v; p *= typeof v === "number" ? v : 0; } s += p; } return s; },
    MEDIAN: (a) => { const xs = numList(a).sort((x, y) => x - y); if (!xs.length) throw new FErr("#NUM!"); const m = xs.length >> 1; return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2; },
    LARGE: (a) => { need(a, 2); const xs = numList([a[0]]).sort((x, y) => y - x), k = intArg(a[1]); if (k < 1 || k > xs.length) throw new FErr("#NUM!"); return xs[k - 1]; },
    SMALL: (a) => { need(a, 2); const xs = numList([a[0]]).sort((x, y) => x - y), k = intArg(a[1]); if (k < 1 || k > xs.length) throw new FErr("#NUM!"); return xs[k - 1]; },
    RANK: (a) => { need(a, 2, 3); const x = toNum(scalar(a[0])), xs = numList([a[1]]), asc = a[2] != null && toNum(scalar(a[2])) !== 0; if (!xs.includes(x)) throw new FErr("#N/A"); return 1 + xs.filter((y) => (asc ? y < x : y > x)).length; },
    "RANK.EQ": (a, e) => FUNCS.RANK(a, e),
    STDEV: (a) => Math.sqrt(variance(numList(a), true)), "STDEV.S": (a) => Math.sqrt(variance(numList(a), true)),
    STDEVP: (a) => Math.sqrt(variance(numList(a), false)), "STDEV.P": (a) => Math.sqrt(variance(numList(a), false)),
    VAR: (a) => variance(numList(a), true), "VAR.S": (a) => variance(numList(a), true), VARP: (a) => variance(numList(a), false), "VAR.P": (a) => variance(numList(a), false),
    TRUNC: (a) => { need(a, 1, 2); return roundTo(toNum(scalar(a[0])), a[1] != null ? intArg(a[1]) : 0, "down"); },
    CEILING: (a) => { need(a, 1, 2); const x = toNum(scalar(a[0])), s = a[1] != null ? toNum(scalar(a[1])) : 1; if (s === 0) return 0; return Number((Math.ceil(Number((x / s).toPrecision(15))) * s).toPrecision(15)); },
    FLOOR: (a) => { need(a, 1, 2); const x = toNum(scalar(a[0])), s = a[1] != null ? toNum(scalar(a[1])) : 1; if (s === 0) throw new FErr("#DIV/0!"); return Number((Math.floor(Number((x / s).toPrecision(15))) * s).toPrecision(15)); },
    "CEILING.MATH": (a, e) => FUNCS.CEILING(a, e), "FLOOR.MATH": (a, e) => FUNCS.FLOOR(a, e),
    MROUND: (a) => { need(a, 2); const x = toNum(scalar(a[0])), s = toNum(scalar(a[1])); if (s === 0) return 0; if (Math.sign(x) * Math.sign(s) < 0) throw new FErr("#NUM!"); return Number((Math.round(Number((x / s).toPrecision(15))) * s).toPrecision(15)); },
    QUOTIENT: (a) => { need(a, 2); const d = toNum(scalar(a[1])); if (d === 0) throw new FErr("#DIV/0!"); return Math.trunc(toNum(scalar(a[0])) / d); },
    SIGN: (a) => { need(a, 1); return Math.sign(toNum(scalar(a[0]))); },
    EVEN: (a) => { need(a, 1); const x = toNum(scalar(a[0])), s = Math.sign(x) || 1, y = Math.ceil(Math.abs(x)); return s * (y % 2 ? y + 1 : y); },
    ODD: (a) => { need(a, 1); const x = toNum(scalar(a[0])), s = Math.sign(x) || 1, y = Math.ceil(Math.abs(x)); return s * (y % 2 ? y : y + 1); },
    PI: () => Math.PI, EXP: (a) => { need(a, 1); return Math.exp(toNum(scalar(a[0]))); },
    LN: (a) => { need(a, 1); const x = toNum(scalar(a[0])); if (x <= 0) throw new FErr("#NUM!"); return Math.log(x); },
    LOG: (a) => { need(a, 1, 2); const x = toNum(scalar(a[0])), b = a[1] != null ? toNum(scalar(a[1])) : 10; if (x <= 0 || b <= 0 || b === 1) throw new FErr("#NUM!"); return Math.log(x) / Math.log(b); },
    LOG10: (a) => { need(a, 1); const x = toNum(scalar(a[0])); if (x <= 0) throw new FErr("#NUM!"); return Math.log10(x); },
    RAND: () => Math.random(), RANDBETWEEN: (a) => { need(a, 2); const lo = Math.ceil(toNum(scalar(a[0]))), hi = Math.floor(toNum(scalar(a[1]))); if (hi < lo) throw new FErr("#NUM!"); return lo + Math.floor(Math.random() * (hi - lo + 1)); },
    XOR: (a) => { let k = 0; for (const v of flat(a)) if (typeof v === "boolean" || typeof v === "number") k += toBool(v) ? 1 : 0; return k % 2 === 1; },
    NA: () => { throw new FErr("#N/A"); },
    CHOOSE: (a) => { if (a.length < 2) throw new FErr("#VALUE!"); const i = intArg(a[0]); if (i < 1 || i >= a.length) throw new FErr("#VALUE!"); return a[i]; },
    ISLOGICAL: (a) => { need(a, 1); return typeof scalar(a[0]) === "boolean"; },
    ISNONTEXT: (a) => { need(a, 1); return typeof scalar(a[0]) !== "string"; },
    ISEVEN: (a) => { need(a, 1); return Math.trunc(toNum(scalar(a[0]))) % 2 === 0; },
    ISODD: (a) => { need(a, 1); return Math.abs(Math.trunc(toNum(scalar(a[0])))) % 2 === 1; },
    N: (a) => { need(a, 1); const v = scalar(a[0]); return typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0) : 0; },
    T: (a) => { need(a, 1); const v = scalar(a[0]); return typeof v === "string" ? v : ""; },
    // ── ค้นหา ──
    XLOOKUP: (a) => {
      need(a, 3, 6); const x = scalar(a[0]), la = a[1], ra = a[2];
      if (!(la instanceof RangeV) || !(ra instanceof RangeV)) throw new FErr("#VALUE!");
      const mode = a[4] != null && a[4] !== "" ? intArg(a[4]) : 0, sm = a[5] != null && a[5] !== "" ? intArg(a[5]) : 1;
      const i = xfind(x, la, mode, sm);
      if (i < 0) { if (a.length > 3 && a[3] !== "") return scalar(a[3]); throw new FErr("#N/A"); }
      const vert = la.h >= la.w;
      if (vert) { if (ra.h !== la.h) throw new FErr("#VALUE!"); return ra.w === 1 ? ra.at(i, 0) : new RangeV(ra.eng, ra.si, ra.r1 + i, ra.c1, ra.r1 + i, ra.c2); }
      if (ra.w !== la.w) throw new FErr("#VALUE!");
      return ra.h === 1 ? ra.at(0, i) : new RangeV(ra.eng, ra.si, ra.r1, ra.c1 + i, ra.r2, ra.c1 + i);
    },
    XMATCH: (a) => { need(a, 2, 4); const rg = a[1]; if (!(rg instanceof RangeV)) throw new FErr("#VALUE!"); const i = xfind(scalar(a[0]), rg, a[2] != null && a[2] !== "" ? intArg(a[2]) : 0, a[3] != null && a[3] !== "" ? intArg(a[3]) : 1); if (i < 0) throw new FErr("#N/A"); return i + 1; },
    LOOKUP: (a) => {
      need(a, 2, 3); const x = scalar(a[0]), lv = a[1]; if (!(lv instanceof RangeV)) throw new FErr("#N/A");
      let keys: RangeV = lv, res: RangeV = (a[2] as RangeV) ?? lv;
      if (a[2] == null && lv.h > 1 && lv.w > 1) { if (lv.w > lv.h) { keys = new RangeV(lv.eng, lv.si, lv.r1, lv.c1, lv.r1, lv.c2); res = new RangeV(lv.eng, lv.si, lv.r2, lv.c1, lv.r2, lv.c2); } else { keys = new RangeV(lv.eng, lv.si, lv.r1, lv.c1, lv.r2, lv.c1); res = new RangeV(lv.eng, lv.si, lv.r1, lv.c2, lv.r2, lv.c2); } }
      if (!(res instanceof RangeV)) throw new FErr("#N/A");
      const k = vec(keys), rv = vec(res);
      let best = -1; for (let i = 0; i < k.n; i++) { const v = k.at(i); if (v == null || v instanceof FErr) continue; if (cmp(v, x) <= 0) best = i; else break; }
      if (best < 0) throw new FErr("#N/A"); return rv.at(best);
    },
    // ── ข้อความ ──
    FIND: (a) => { need(a, 2, 3); const f = toStr(scalar(a[0])), s = toStr(scalar(a[1])), st = a[2] != null ? intArg(a[2]) : 1; if (st < 1 || st > s.length + 1) throw new FErr("#VALUE!"); const i = s.indexOf(f, st - 1); if (i < 0) throw new FErr("#VALUE!"); return i + 1; },
    SEARCH: (a) => { need(a, 2, 3); const f = toStr(scalar(a[0])), s = toStr(scalar(a[1])), st = a[2] != null ? intArg(a[2]) : 1; if (st < 1 || st > s.length + 1) throw new FErr("#VALUE!"); const re = wildRe(f, false); const m = re.exec(s.slice(st - 1)); if (!m) throw new FErr("#VALUE!"); return m.index + st; },
    REPLACE: (a) => { need(a, 4); const s = toStr(scalar(a[0])), st = intArg(a[1]), n = intArg(a[2]); if (st < 1 || n < 0) throw new FErr("#VALUE!"); return s.slice(0, st - 1) + toStr(scalar(a[3])) + s.slice(st - 1 + n); },
    PROPER: (a) => { need(a, 1); return toStr(scalar(a[0])).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase()); },
    CLEAN: (a) => { need(a, 1); return toStr(scalar(a[0])).replace(/[\u0000-\u001f]/g, ""); },
    EXACT: (a) => { need(a, 2); return toStr(scalar(a[0])) === toStr(scalar(a[1])); },
    REPT: (a) => { need(a, 2); const n = intArg(a[1]); if (n < 0 || n > 32767) throw new FErr("#VALUE!"); return toStr(scalar(a[0])).repeat(n).slice(0, 32767); },
    CHAR: (a) => { need(a, 1); return String.fromCharCode(intArg(a[0])); }, UNICHAR: (a) => { need(a, 1); return String.fromCodePoint(intArg(a[0])); },
    CODE: (a) => { need(a, 1); const s = toStr(scalar(a[0])); if (!s) throw new FErr("#VALUE!"); return s.charCodeAt(0); }, UNICODE: (a) => { need(a, 1); const s = toStr(scalar(a[0])); if (!s) throw new FErr("#VALUE!"); return s.codePointAt(0)!; },
    BAHTTEXT: (a) => { need(a, 1); return bahtText(toNum(scalar(a[0]))); },
    VALUE: (a) => {
      need(a, 1); const v = scalar(a[0]);
      if (typeof v === "string") { const t = v.trim().replace(/^฿|บาท$/g, "").trim(); try { return toNum(t); } catch { const d = parseDateText(t); if (d != null) return d; const tm = parseTimeText(t); if (tm != null) return tm; throw new FErr("#VALUE!"); } }
      return toNum(v);
    },
    DATEVALUE: (a) => { need(a, 1); const v = scalar(a[0]); const d = typeof v === "string" ? parseDateText(v) : null; if (d == null) throw new FErr("#VALUE!"); return Math.floor(d); },
    TIMEVALUE: (a) => { need(a, 1); const v = scalar(a[0]); const d = typeof v === "string" ? parseTimeText(v) : null; if (d == null) throw new FErr("#VALUE!"); return d; },
    // ── วันที่ / เวลา ──
    TIME: (a) => { need(a, 3); const s = intArg(a[0]) * 3600 + intArg(a[1]) * 60 + intArg(a[2]); if (s < 0) throw new FErr("#NUM!"); return (s % 86400) / 86400; },
    HOUR: (a) => { need(a, 1); const x = dateArg(a[0]); return Math.floor(Math.round((x - Math.floor(x)) * 86400) / 3600) % 24; },
    MINUTE: (a) => { need(a, 1); const x = dateArg(a[0]); return Math.floor(Math.round((x - Math.floor(x)) * 86400) / 60) % 60; },
    SECOND: (a) => { need(a, 1); const x = dateArg(a[0]); return Math.round((x - Math.floor(x)) * 86400) % 60; },
    DAYS: (a) => { need(a, 2); return Math.floor(dateArg(a[0])) - Math.floor(dateArg(a[1])); },
    EDATE: (a) => { need(a, 2); return addMonths(dateArg(a[0]), intArg(a[1])); },
    EOMONTH: (a) => { need(a, 2); const { y, m } = ymd(dateArg(a[0])); const t = m + intArg(a[1]), Y = y + Math.floor(t / 12), M = ((t % 12) + 12) % 12; return serialYmd(Y, M, daysInMonth(Y, M)); },
    DATEDIF: (a) => {
      need(a, 3); const s = Math.floor(dateArg(a[0])), e = Math.floor(dateArg(a[1])), u = toStr(scalar(a[2])).toUpperCase();
      if (s > e) throw new FErr("#NUM!");
      const A = ymd(s), B = ymd(e);
      const months = (B.y - A.y) * 12 + (B.m - A.m) - (B.d < A.d ? 1 : 0);
      switch (u) {
        case "Y": return Math.floor(months / 12);
        case "M": return months;
        case "D": return e - s;
        case "YM": return months % 12;
        case "MD": { if (B.d >= A.d) return B.d - A.d; const pm = B.m === 0 ? 11 : B.m - 1, py = B.m === 0 ? B.y - 1 : B.y; return daysInMonth(py, pm) - A.d + B.d; }
        case "YD": { let s2 = serialYmd(B.y, A.m, Math.min(A.d, daysInMonth(B.y, A.m))); if (s2 > e) s2 = serialYmd(B.y - 1, A.m, Math.min(A.d, daysInMonth(B.y - 1, A.m))); return e - s2; }
      }
      throw new FErr("#NUM!");
    },
    WEEKDAY: (a) => {
      need(a, 1, 2); const w = ymd(dateArg(a[0])).w, t = a[1] != null ? intArg(a[1]) : 1;
      if (t === 1 || t === 17) return w + 1;
      if (t === 2 || t === 11) return ((w + 6) % 7) + 1;
      if (t === 3) return (w + 6) % 7;
      if (t >= 12 && t <= 16) { const start = t - 10; return ((w - start + 7) % 7) + 1; }
      throw new FErr("#NUM!");
    },
    WEEKNUM: (a) => {
      need(a, 1, 2); const n = Math.floor(dateArg(a[0])), t = a[1] != null ? intArg(a[1]) : 1;
      if (t === 21) return FUNCS.ISOWEEKNUM([n], null as unknown as Engine);
      const start = t === 1 || t === 17 ? 0 : t === 2 || t === 11 ? 1 : t >= 12 && t <= 16 ? t - 10 : -1;
      if (start < 0) throw new FErr("#NUM!");
      const { y } = ymd(n), jan1 = serialYmd(y, 0, 1), off = (ymd(jan1).w - start + 7) % 7;
      return Math.floor((n - jan1 + off) / 7) + 1;
    },
    ISOWEEKNUM: (a) => { need(a, 1); const n = Math.floor(dateArg(a[0])); const w = (ymd(n).w + 6) % 7; const th = n - w + 3; const y = ymd(th).y; return Math.floor((th - serialYmd(y, 0, 1)) / 7) + 1; },
    NETWORKDAYS: (a) => {
      need(a, 2, 3); let s = Math.floor(dateArg(a[0])), e = Math.floor(dateArg(a[1])); const hol = holidaySet(a[2]);
      const sign = s > e ? -1 : 1; if (s > e) [s, e] = [e, s];
      if (e - s > 400_000) throw new FErr("#NUM!");
      let k = 0; for (let d = s; d <= e; d++) if (!isWeekend(d) && !hol.has(d)) k++;
      return k * sign;
    },
    WORKDAY: (a) => {
      need(a, 2, 3); let d = Math.floor(dateArg(a[0])); let n = intArg(a[1]); const hol = holidaySet(a[2]);
      const step = n < 0 ? -1 : 1; n = Math.abs(n); if (n > 100_000) throw new FErr("#NUM!");
      while (n > 0) { d += step; if (!isWeekend(d) && !hol.has(d)) n--; }
      return d;
    },
  };
}
export const FUNCS: Record<string, Fn> = {
  SUM: (a) => { let s = 0; for (const n of nums(a)) s += n; return s; },
  PRODUCT: (a) => { let s = 1, any = false; for (const n of nums(a)) { s *= n; any = true; } return any ? s : 0; },
  AVERAGE: (a) => { let s = 0, k = 0; for (const n of nums(a)) { s += n; k++; } if (!k) throw new FErr("#DIV/0!"); return s / k; },
  MIN: (a) => { let m = Infinity; for (const n of nums(a)) m = Math.min(m, n); return m === Infinity ? 0 : m; },
  MAX: (a) => { let m = -Infinity; for (const n of nums(a)) m = Math.max(m, n); return m === -Infinity ? 0 : m; },
  COUNT: (a) => { let k = 0; for (const x of a) { if (x instanceof RangeV) { for (const v of x.each()) if (typeof v === "number") k++; } else if (typeof x === "number" || (typeof x === "string" && x.trim() !== "" && Number.isFinite(Number(x)))) k++; } return k; },
  COUNTA: (a) => { let k = 0; for (const x of a) { if (x instanceof RangeV) { for (const v of x.each()) if (v != null && v !== "") k++; } else if (x != null) k++; } return k; },
  COUNTBLANK: (a) => { let k = 0; for (const x of a) if (x instanceof RangeV) for (const v of x.each()) if (v == null || v === "") k++; return k; },
  IF: (a) => { need(a, 1, 3); return toBool(scalar(a[0])) ? (a.length > 1 ? scalar(a[1]) : true) : a.length > 2 ? scalar(a[2]) : false; },
  AND: (a) => { let r = true; for (const x of a) { if (x instanceof RangeV) { for (const v of x.each()) if (typeof v === "boolean" || typeof v === "number") r = r && toBool(v); } else r = r && toBool(x); } return r; },
  OR: (a) => { let r = false; for (const x of a) { if (x instanceof RangeV) { for (const v of x.each()) if (typeof v === "boolean" || typeof v === "number") r = r || toBool(v); } else r = r || toBool(x); } return r; },
  NOT: (a) => { need(a, 1); return !toBool(scalar(a[0])); },
  ROUND: (a) => { need(a, 1, 2); return roundTo(toNum(scalar(a[0])), a[1] != null ? Math.trunc(toNum(scalar(a[1]))) : 0, "round"); },
  ROUNDUP: (a) => { need(a, 1, 2); return roundTo(toNum(scalar(a[0])), a[1] != null ? Math.trunc(toNum(scalar(a[1]))) : 0, "up"); },
  ROUNDDOWN: (a) => { need(a, 1, 2); return roundTo(toNum(scalar(a[0])), a[1] != null ? Math.trunc(toNum(scalar(a[1]))) : 0, "down"); },
  INT: (a) => { need(a, 1); return Math.floor(toNum(scalar(a[0]))); },
  ABS: (a) => { need(a, 1); return Math.abs(toNum(scalar(a[0]))); },
  SQRT: (a) => { need(a, 1); const x = toNum(scalar(a[0])); if (x < 0) throw new FErr("#NUM!"); return Math.sqrt(x); },
  POWER: (a) => { need(a, 2); return Math.pow(toNum(scalar(a[0])), toNum(scalar(a[1]))); },
  MOD: (a) => { need(a, 2); const d = toNum(scalar(a[1])); if (d === 0) throw new FErr("#DIV/0!"); const n = toNum(scalar(a[0])); return n - d * Math.floor(n / d); },
  IFERROR: () => null, // จัดการพิเศษใน evalNode (ต้องจับ error ของอาร์กิวเมนต์แรก)
  ISERROR: () => null,
  ISBLANK: (a) => { need(a, 1); const v = scalar(a[0]); return v == null; },
  ISNUMBER: (a) => { need(a, 1); return typeof scalar(a[0]) === "number"; },
  ISTEXT: (a) => { need(a, 1); return typeof scalar(a[0]) === "string"; },
  CONCAT: (a) => { let s = ""; for (const x of a) { if (x instanceof RangeV) { for (const v of x.each()) s += toStr(v); } else s += toStr(x); } return s; },
  CONCATENATE: (a) => FUNCS.CONCAT(a, null as unknown as Engine),
  TEXTJOIN: (a) => { if (a.length < 3) throw new FErr("#VALUE!"); const d = toStr(scalar(a[0])), skip = toBool(scalar(a[1])); const out: string[] = []; for (const x of a.slice(2)) { const vs = x instanceof RangeV ? [...x.each()] : [x]; for (const v of vs) { const s = toStr(v); if (!(skip && s === "")) out.push(s); } } return out.join(d); },
  LEN: (a) => { need(a, 1); return toStr(scalar(a[0])).length; },
  LEFT: (a) => { need(a, 1, 2); return toStr(scalar(a[0])).slice(0, a[1] != null ? Math.max(0, toNum(scalar(a[1]))) : 1); },
  RIGHT: (a) => { need(a, 1, 2); const s = toStr(scalar(a[0])), n = a[1] != null ? Math.max(0, toNum(scalar(a[1]))) : 1; return n ? s.slice(-n) : ""; },
  MID: (a) => { need(a, 3); const st = toNum(scalar(a[1])); if (st < 1) throw new FErr("#VALUE!"); return toStr(scalar(a[0])).substr(st - 1, Math.max(0, toNum(scalar(a[2])))); },
  UPPER: (a) => { need(a, 1); return toStr(scalar(a[0])).toUpperCase(); },
  LOWER: (a) => { need(a, 1); return toStr(scalar(a[0])).toLowerCase(); },
  TRIM: (a) => { need(a, 1); return toStr(scalar(a[0])).trim().replace(/ {2,}/g, " "); },
  SUBSTITUTE: (a) => { need(a, 3); const s = toStr(scalar(a[0])), f = toStr(scalar(a[1])), r = toStr(scalar(a[2])); return f ? s.split(f).join(r) : s; },
  VALUE: (a) => { need(a, 1); return toNum(scalar(a[0])); },
  TEXT: (a) => { need(a, 2); return textFmt(scalar(a[0]), toStr(scalar(a[1]))); },
  SUMIF: (a) => { need(a, 2, 3); const rg = a[0], sm = a[2] ?? a[0]; if (!(rg instanceof RangeV) || !(sm instanceof RangeV)) throw new FErr("#VALUE!"); const ok = criteria(scalar(a[1])); let s = 0; for (let r = 0; r < rg.h; r++) for (let c = 0; c < rg.w; c++) if (ok(rg.at(r, c))) { const v = sm.at(r, c); if (typeof v === "number") s += v; } return s; },
  COUNTIF: (a) => { need(a, 2); const rg = a[0]; if (!(rg instanceof RangeV)) throw new FErr("#VALUE!"); const ok = criteria(scalar(a[1])); let k = 0; for (const v of rg.each()) if (ok(v)) k++; return k; },
  AVERAGEIF: (a) => { need(a, 2, 3); const rg = a[0], sm = a[2] ?? a[0]; if (!(rg instanceof RangeV) || !(sm instanceof RangeV)) throw new FErr("#VALUE!"); const ok = criteria(scalar(a[1])); let s = 0, k = 0; for (let r = 0; r < rg.h; r++) for (let c = 0; c < rg.w; c++) if (ok(rg.at(r, c))) { const v = sm.at(r, c); if (typeof v === "number") { s += v; k++; } } if (!k) throw new FErr("#DIV/0!"); return s / k; },
  VLOOKUP: (a) => lookup(a, "v"),
  HLOOKUP: (a) => lookup(a, "h"),
  MATCH: (a) => {
    need(a, 2, 3); const x = scalar(a[0]), rg = a[1]; if (!(rg instanceof RangeV)) throw new FErr("#N/A");
    const type = a[2] != null ? toNum(scalar(a[2])) : 1, n = Math.max(rg.h, rg.w), at = (i: number) => (rg.h >= rg.w ? rg.at(i, 0) : rg.at(0, i));
    if (type === 0) { for (let i = 0; i < n; i++) if (looseEq(at(i), x)) return i + 1; throw new FErr("#N/A"); }
    let best = -1; for (let i = 0; i < n; i++) { const v = at(i); if (v == null) continue; const k = cmp(v, x); if (type > 0 ? k <= 0 : k >= 0) best = i; else break; }
    if (best < 0) throw new FErr("#N/A"); return best + 1;
  },
  INDEX: (a) => {
    need(a, 2, 3); const rg = a[0]; if (!(rg instanceof RangeV)) throw new FErr("#VALUE!");
    let r = Math.trunc(toNum(scalar(a[1]))), c = a[2] != null ? Math.trunc(toNum(scalar(a[2]))) : rg.w === 1 ? 1 : 0;
    if (rg.h === 1 && a[2] == null) { c = r; r = 1; }
    if (r < 0 || c < 0 || r > rg.h || c > rg.w) throw new FErr("#REF!");
    if (r === 0 && c === 0) return rg;
    if (r === 0) return new RangeV(rg.eng, rg.si, rg.r1, rg.c1 + c - 1, rg.r2, rg.c1 + c - 1);
    if (c === 0) return new RangeV(rg.eng, rg.si, rg.r1 + r - 1, rg.c1, rg.r1 + r - 1, rg.c2);
    return rg.at(r - 1, c - 1);
  },
  TODAY: () => Math.floor(serialFromDate(new Date(Date.now() + 7 * 3600_000))),
  NOW: () => serialFromDate(new Date(Date.now() + 7 * 3600_000)),
  DATE: (a) => { need(a, 3); let y = Math.trunc(toNum(scalar(a[0]))); if (y < 1900) y += 1900; return serialFromDate(new Date(Date.UTC(y, Math.trunc(toNum(scalar(a[1]))) - 1, Math.trunc(toNum(scalar(a[2])))))); },
  YEAR: (a) => { need(a, 1); return dateFromSerial(dateArg(a[0])).getUTCFullYear(); },
  MONTH: (a) => { need(a, 1); return dateFromSerial(dateArg(a[0])).getUTCMonth() + 1; },
  DAY: (a) => { need(a, 1); return dateFromSerial(dateArg(a[0])).getUTCDate(); },
};
Object.assign(FUNCS, EXTRA_FUNCS());
function lookup(a: Arg[], dir: "v" | "h"): Val {
  need(a, 3, 4);
  const x = scalar(a[0]), rg = a[1];
  if (x instanceof FErr) throw x;
  if (!(rg instanceof RangeV)) throw new FErr("#N/A");
  const idx = Math.trunc(toNum(scalar(a[2])));
  const exact = a[3] != null && !toBool(scalar(a[3]));
  const len = dir === "v" ? rg.h : rg.w, width = dir === "v" ? rg.w : rg.h;
  if (idx < 1) throw new FErr("#VALUE!");
  if (idx > width) throw new FErr("#REF!");
  const key = (i: number) => (dir === "v" ? rg.at(i, 0) : rg.at(0, i));
  const pick = (i: number) => (dir === "v" ? rg.at(i, idx - 1) : rg.at(idx - 1, i));
  if (exact) { for (let i = 0; i < len; i++) if (looseEq(key(i), x)) return pick(i); throw new FErr("#N/A"); }
  let best = -1;
  for (let i = 0; i < len; i++) { const k = key(i); if (k == null || k instanceof FErr) continue; if (cmp(k, x) <= 0) best = i; else break; }
  if (best < 0) throw new FErr("#N/A");
  return pick(best);
}
export const FUNC_NAMES = Object.keys(FUNCS).filter((n) => !n.startsWith("_")).sort();

export type EngineOpts = { /** แถวที่ถูกกรอง/ซ่อน (ไม่ส่ง = คำนวณเองจากข้อมูลชีต) */ hidden?: (si: number) => { filtered: Set<number>; manual: Set<number> } };
export class Engine {
  private cache = new Map<string, Val>();
  private busy = new Set<string>();
  private ast = new Map<string, Node | FErr>();
  private sheetIdx: Map<string, number>;
  private ext: { rows: number; cols: number }[];
  private names: Map<string, string>;
  private nameBusy = new Set<string>();
  private hid = new Map<number, { filtered: Set<number>; manual: Set<number> }>();
  private hidBusy = new Set<number>();
  /** ช่องที่กำลังคำนวณ (ใช้กับ ROW() / COLUMN() ไม่มีอาร์กิวเมนต์) */
  cur: { si: number; r: number; c: number }[] = [];
  constructor(public wb: Workbook, private opts: EngineOpts = {}) {
    this.sheetIdx = new Map(wb.sheets.map((s, i) => [s.name.toLowerCase(), i]));
    this.ext = wb.sheets.map((s) => extent(s));
    this.names = new Map((wb.names ?? []).map((n) => [n.name.toLowerCase(), n.ref.replace(/^=/, "")]));
  }
  /** แถวที่ถูกกรองออก / ซ่อนเอง ของชีต si (SUBTOTAL) */
  hiddenOf(si: number): { filtered: Set<number>; manual: Set<number> } {
    if (this.opts.hidden) return this.opts.hidden(si);
    const h = this.hid.get(si); if (h) return h;
    const sh = this.wb.sheets[si];
    if (!sh || this.hidBusy.has(si)) return { filtered: new Set(), manual: new Set() };
    this.hidBusy.add(si);
    try { const v = { filtered: filteredOutRows(this, si), manual: manualHiddenRows(sh) }; this.hid.set(si, v); return v; }
    finally { this.hidBusy.delete(si); }
  }
  /** ค่าของช่อง (คำนวณสูตรถ้ามี) */
  value(si: number, r: number, c: number): Val {
    const sh = this.wb.sheets[si];
    if (!sh) return new FErr("#REF!");
    const a = `${colName(c)}${r + 1}`;
    const cell = sh.cells[a];
    if (!cell) return null;
    if (!cell.f) return cell.v;
    const key = `${si}!${a}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    if (this.busy.has(key)) return new FErr("#CIRC!");
    this.busy.add(key);
    this.cur.push({ si, r, c });
    let out: Val;
    try {
      const n = this.parsed(cell.f);
      if (n instanceof FErr) out = n;
      else { const v = this.evalNode(n, si); out = v instanceof RangeV ? scalarOrErr(v) : v; }
    } catch (e) { out = e instanceof FErr ? e : new FErr("#ERROR!"); }
    this.cur.pop();
    this.busy.delete(key);
    if (typeof out === "number" && !Number.isFinite(out)) out = new FErr("#NUM!");
    this.cache.set(key, out);
    return out;
  }
  private parsed(f: string): Node | FErr {
    let n = this.ast.get(f);
    if (!n) { try { n = parse(f); } catch (e) { n = e instanceof FErr ? e : new FErr("#ERROR!"); } if (this.ast.size > 20000) this.ast.clear(); this.ast.set(f, n); }
    return n;
  }
  /** ประเมินสูตรลอย ๆ ในบริบทชีต si (ใช้แสดงผลลัพธ์ระหว่างพิมพ์ · กฎจัดรูปแบบตามเงื่อนไข · ตรวจข้อมูล) */
  evalFormula(f: string, si: number, at?: { r: number; c: number }): Val {
    if (at) this.cur.push({ si, r: at.r, c: at.c });
    try { const n = this.parsed(f); if (n instanceof FErr) return n; const v = this.evalNode(n, si); return v instanceof RangeV ? scalarOrErr(v) : v; }
    catch (e) { return e instanceof FErr ? e : new FErr("#ERROR!"); }
    finally { if (at) this.cur.pop(); }
  }
  /** ช่วงจากสูตร (เช่น "Sheet1!A1:A9" หรือชื่อช่วง) — ใช้กับรายการดรอปดาวน์ */
  rangeOf(f: string, si: number): RangeV | null {
    try { const n = this.parsed(f.replace(/^=/, "")); if (n instanceof FErr) return null; const v = this.evalNode(n, si); return v instanceof RangeV ? v : null; } catch { return null; }
  }
  hasName(n: string) { return this.names.has(n.toLowerCase()); }
  private sheetOf(name: string | null, si: number): number {
    if (name == null) return si;
    const i = this.sheetIdx.get(name.toLowerCase());
    if (i == null) throw new FErr("#REF!");
    return i;
  }
  private refRange(n: Node, si: number): RangeV | null {
    if (n.k === "ref") {
      const s = this.sheetOf(n.sheet, si);
      if (!n.b) return new RangeV(this, s, n.a.r, n.a.c, n.a.r, n.a.c);
      const r1 = n.col ? 0 : Math.min(n.a.r, n.b.r), r2 = n.col ? Math.max(0, this.ext[s].rows - 1) : Math.max(n.a.r, n.b.r);
      return new RangeV(this, s, r1, Math.min(n.a.c, n.b.c), r2, Math.max(n.a.c, n.b.c));
    }
    if (n.k === "name") {
      const f = this.names.get(n.v.toLowerCase());
      if (f == null) throw new FErr("#NAME?");
      const inner = this.parsed(f);
      if (inner instanceof FErr) throw inner;
      return this.refRange(inner, si);
    }
    if (n.k === "call" && (n.name === "INDEX" || n.name === "OFFSET")) { const v = this.evalNode(n, si); return v instanceof RangeV ? v : null; }
    return null;
  }
  private evalNode(n: Node, si: number): Arg {
    switch (n.k) {
      case "num": return n.v;
      case "str": return n.v;
      case "bool": return n.v;
      case "err": throw n.v;
      case "name": {
        const key = n.v.toLowerCase();
        const f = this.names.get(key);
        if (f == null) throw new FErr("#NAME?");
        if (this.nameBusy.has(key)) throw new FErr("#CIRC!");
        this.nameBusy.add(key);
        try { const inner = this.parsed(f); if (inner instanceof FErr) throw inner; return this.evalNode(inner, si); }
        finally { this.nameBusy.delete(key); }
      }
      case "ref": {
        const s = this.sheetOf(n.sheet, si);
        if (!n.b) { const v = this.value(s, n.a.r, n.a.c); return v; }
        const r1 = n.col ? 0 : Math.min(n.a.r, n.b.r), r2 = n.col ? Math.max(0, this.ext[s].rows - 1) : Math.max(n.a.r, n.b.r);
        return new RangeV(this, s, r1, Math.min(n.a.c, n.b.c), r2, Math.max(n.a.c, n.b.c));
      }
      case "un": return -toNum(scalar(this.evalNode(n.x, si)));
      case "pct": return toNum(scalar(this.evalNode(n.x, si))) / 100;
      case "bin": {
        const l = scalar(this.evalNode(n.l, si)), r = scalar(this.evalNode(n.r, si));
        switch (n.op) {
          case "+": return toNum(l) + toNum(r);
          case "-": return toNum(l) - toNum(r);
          case "*": return toNum(l) * toNum(r);
          case "/": { const d = toNum(r); if (d === 0) throw new FErr("#DIV/0!"); return toNum(l) / d; }
          case "^": { const x = Math.pow(toNum(l), toNum(r)); if (!Number.isFinite(x)) throw new FErr("#NUM!"); return x; }
          case "&": return toStr(l) + toStr(r);
          case "=": return cmp(l, r) === 0;
          case "<>": return cmp(l, r) !== 0;
          case "<": return cmp(l, r) < 0;
          case ">": return cmp(l, r) > 0;
          case "<=": return cmp(l, r) <= 0;
          case ">=": return cmp(l, r) >= 0;
        }
        throw new FErr("#ERROR!");
      }
      case "call": {
        const name = n.name.replace(/^_XLFN\./, "").replace(/^_XLWS\./, "");
        const A = n.args;
        switch (name) {
          case "IFERROR": case "IFNA": {
            if (A.length !== 2) throw new FErr("#VALUE!");
            const onlyNa = name === "IFNA";
            try { const v = scalar(this.evalNode(A[0], si)); if (v instanceof FErr) throw v; return v; }
            catch (e) { if (e instanceof FErr && (!onlyNa || e.code === "#N/A")) return scalar(this.evalNode(A[1], si)); throw e; }
          }
          case "ISERROR": case "ISERR": case "ISNA": {
            if (A.length !== 1) throw new FErr("#VALUE!");
            const test = (e: FErr) => (name === "ISNA" ? e.code === "#N/A" : name === "ISERR" ? e.code !== "#N/A" : true);
            try { const v = scalar(this.evalNode(A[0], si)); return v instanceof FErr ? test(v) : false; } catch (e) { if (e instanceof FErr) return test(e); throw e; }
          }
          case "IF": {
            // ประเมินเฉพาะกิ่งที่เลือก (กัน error จากกิ่งที่ไม่ได้ใช้)
            if (A.length < 1 || A.length > 3) throw new FErr("#VALUE!");
            const c = toBool(scalar(this.evalNode(A[0], si)));
            if (c) return A.length > 1 ? scalar(this.evalNode(A[1], si)) : true;
            return A.length > 2 ? scalar(this.evalNode(A[2], si)) : false;
          }
          case "IFS": {
            if (A.length < 2 || A.length % 2) throw new FErr("#VALUE!");
            for (let i = 0; i < A.length; i += 2) if (toBool(scalar(this.evalNode(A[i], si)))) return scalar(this.evalNode(A[i + 1], si));
            throw new FErr("#N/A");
          }
          case "SWITCH": {
            if (A.length < 3) throw new FErr("#VALUE!");
            const x = scalar(this.evalNode(A[0], si));
            for (let i = 1; i + 1 < A.length; i += 2) if (looseEq(x, scalar(this.evalNode(A[i], si)))) return scalar(this.evalNode(A[i + 1], si));
            if (A.length % 2 === 0) return scalar(this.evalNode(A[A.length - 1], si));
            throw new FErr("#N/A");
          }
          case "ROW": case "COLUMN": {
            if (!A.length) { const c = this.cur[this.cur.length - 1]; if (!c) throw new FErr("#VALUE!"); return name === "ROW" ? c.r + 1 : c.c + 1; }
            const rg = this.refRange(A[0], si); if (!rg) throw new FErr("#VALUE!");
            return name === "ROW" ? rg.r1 + 1 : rg.c1 + 1;
          }
          case "ROWS": case "COLUMNS": {
            if (A.length !== 1) throw new FErr("#VALUE!");
            const rg = this.refRange(A[0], si);
            if (!rg) { const v = this.evalNode(A[0], si); if (v instanceof RangeV) return name === "ROWS" ? v.h : v.w; return 1; }
            return name === "ROWS" ? rg.h : rg.w;
          }
          case "ISREF": { try { return !!this.refRange(A[0], si); } catch { return false; } }
          case "ISFORMULA": { const rg = this.refRange(A[0], si); if (!rg) throw new FErr("#VALUE!"); return !!this.wb.sheets[rg.si]?.cells[`${colName(rg.c1)}${rg.r1 + 1}`]?.f; }
        }
        const fn = FUNCS[name];
        if (!fn) throw new FErr("#NAME?");
        const args = A.map((x) => this.evalNode(x, si));
        for (const x of args) if (x instanceof FErr) throw x;
        return fn(args, this);
      }
    }
  }
}
function scalarOrErr(v: RangeV): Val { return v.h === 1 && v.w === 1 ? v.at(0, 0) : new FErr("#VALUE!"); }

// ── การแสดงผล ─────────────────────────────────────────────────
export function formatValue(v: Val, fmt?: NumFmt, nf?: string): string {
  if (v instanceof FErr) return v.code;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (nf) return formatCode(v, nf).text;
  if (typeof v === "string") return v;
  switch (fmt) {
    case "number": return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "int": return Math.round(v).toLocaleString("en-US");
    case "percent": return (v * 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + "%";
    case "thb": return "฿" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "date": { const d = dateFromSerial(v); return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : String(v); }
    case "datetime": { const d = dateFromSerial(v); return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 16).replace("T", " ") : String(v); }
    case "time": return formatCode(v, "hh:mm:ss").text;
    default: return fmtGeneral(v);
  }
}
/** ข้อความที่แสดง + สีจากรหัสรูปแบบ ([Red] ฯลฯ) */
export function displayCell(v: Val, cell: { fmt?: NumFmt; nf?: string } | undefined): { text: string; color?: string } {
  if (v instanceof FErr) return { text: v.code };
  if (cell?.nf && v != null && typeof v !== "boolean") return formatCode(v, cell.nf);
  return { text: formatValue(v, cell?.fmt) };
}
/** ค่าที่ใช้แก้ในช่อง (ตัวเลขดิบ / วันที่ YYYY-MM-DD) */
export function editText(cell: { v: CellValue; f?: string; fmt?: NumFmt; nf?: string } | undefined): string {
  if (!cell) return "";
  if (cell.f) return "=" + cell.f;
  const v = cell.v;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") {
    const k = cell.nf ? nfKind(cell.nf) : null;
    if (k === "time" || (!k && cell.fmt === "time")) return formatCode(v, "hh:mm:ss").text;
    if (k === "date" || k === "datetime" || (!k && (cell.fmt === "date" || cell.fmt === "datetime"))) return formatValue(v, Number.isInteger(v) ? "date" : "datetime");
    if (k === "percent" || (!k && cell.fmt === "percent")) return fmtGeneral(Number((v * 100).toPrecision(15))) + "%";
    return fmtGeneral(v);
  }
  return v;
}
export { FMT_CODE };

// ── เลื่อน/แก้อ้างอิงในสูตร ─────────────────────────────────────
export type RefInfo = { sheet: string | null; a: RefPart; b: RefPart | null; col: boolean };
const partText = (p: RefPart, col: boolean) => (col ? `${p.absC ? "$" : ""}${colName(p.c)}` : `${p.absC ? "$" : ""}${colName(p.c)}${p.absR ? "$" : ""}${p.r + 1}`);
export function quoteSheet(name: string): string { return /^[A-Za-z_][A-Za-z0-9_.]*$/.test(name) && !/^[A-Za-z]{1,3}\d+$/.test(name) ? name : `'${name.replace(/'/g, "''")}'`; }
export function refText(x: RefInfo): string {
  return (x.sheet != null ? quoteSheet(x.sheet) + "!" : "") + partText(x.a, x.col) + (x.b ? ":" + partText(x.b, x.col) : "");
}
/** เขียนสูตรใหม่โดยให้ fn ตัดสินแต่ละอ้างอิง (คืน null = อ้างอิงเสีย → #REF!) · สูตรที่อ่านไม่ออกคืนตามเดิม */
export function transformRefs(f: string, fn: (x: RefInfo) => RefInfo | null): string {
  let toks: Tok[];
  try { toks = lex(f); } catch { return f; }
  let out = "", last = 0;
  for (const t of toks) {
    if (t.t !== "ref") continue;
    const info: RefInfo = { sheet: t.sheet, a: refPart(t.a, t.col), b: t.b ? refPart(t.b, t.col) : null, col: t.col };
    const n = fn(info);
    out += f.slice(last, t.s) + (n ? refText(n) : "#REF!");
    last = t.e;
  }
  return out + f.slice(last);
}
/** คัดลอก/เติมสูตรไปตำแหน่งใหม่: เลื่อนเฉพาะส่วนที่ไม่ได้ล็อก ($) */
export function shiftFormula(f: string, dr: number, dc: number): string {
  if (!dr && !dc) return f;
  return transformRefs(f, (x) => {
    const mv = (p: RefPart): RefPart | null => { const r = p.absR || x.col ? p.r : p.r + dr, c = p.absC ? p.c : p.c + dc; return r < 0 || c < 0 ? null : { ...p, r, c }; };
    const a = mv(x.a), b = x.b ? mv(x.b) : null;
    if (!a || (x.b && !b)) return null;
    return { ...x, a, b };
  });
}
/** แทรก (n>0) / ลบ (n<0) แถวหรือคอลัมน์ ที่ตำแหน่ง at ในชีต target — ใช้กับสูตรในชีต home */
export function structuralShift(f: string, home: string, target: string, axis: "row" | "col", at: number, n: number): string {
  const same = (s: string | null) => (s ?? home).toLowerCase() === target.toLowerCase();
  return transformRefs(f, (x) => {
    if (!same(x.sheet)) return x;
    if (axis === "row" && x.col) return x;
    const get = (p: RefPart) => (axis === "row" ? p.r : p.c);
    const set = (p: RefPart, v: number): RefPart => (axis === "row" ? { ...p, r: v } : { ...p, c: v });
    if (n > 0) {
      const mv = (p: RefPart) => (get(p) >= at ? set(p, get(p) + n) : p);
      return { ...x, a: mv(x.a), b: x.b ? mv(x.b) : null };
    }
    const k = -n, end = at + k; // ลบช่วง [at, end)
    if (!x.b) { const v = get(x.a); if (v >= at && v < end) return null; return v >= end ? { ...x, a: set(x.a, v - k) } : x; }
    let lo = Math.min(get(x.a), get(x.b)), hi = Math.max(get(x.a), get(x.b));
    if (lo >= at && hi < end) return null;
    const nlo = lo < at ? lo : lo >= end ? lo - k : at;
    const nhi = hi < at ? hi : hi >= end ? hi - k : at - 1;
    lo = nlo; hi = nhi;
    if (hi < lo) return null;
    return { ...x, a: set(x.a, lo), b: set(x.b, hi) };
  });
}
/** เปลี่ยนชื่อ/ลบชีต: แก้อ้างอิงข้ามชีต (to=null = ลบ → #REF!) */
export function renameSheetRefs(f: string, from: string, to: string | null): string {
  return transformRefs(f, (x) => (x.sheet != null && x.sheet.toLowerCase() === from.toLowerCase() ? (to == null ? null : { ...x, sheet: to }) : x));
}
export { parseAddr };
