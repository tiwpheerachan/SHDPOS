// =====================================================================
// ชีตงาน — รูปแบบตัวเลขแบบ Excel (รหัสรูปแบบ เช่น #,##0.00 · 0% · dd/mm/yyyy · "EMP-"0000 · [Red] · # ?/? · 0.00E+00)
//   formatCode(value, code) → { text, color? } · ไม่มี eval · ใช้ทั้งแสดงผลและฟังก์ชัน TEXT()
//   รองรับ: ส่วนบวก;ลบ;ศูนย์;ข้อความ · [สี] · [>100] เงื่อนไข · "ข้อความ" \x _x *x · 0 # ? , . % E+ · เศษส่วน · @
//           วันเวลา yyyy yy mmmm mmm mm m dddd ddd dd d hh h mm ss AM/PM [h] · bbbb = ปี พ.ศ. · [$-th-TH] ชื่อเดือนไทย
// =====================================================================
import { dateFromSerial } from "./model";
import type { NumFmt } from "./model";

const COLORS: Record<string, string> = { black: "#000000", blue: "#2563eb", cyan: "#0891b2", green: "#16a34a", magenta: "#c026d3", red: "#dc2626", white: "#ffffff", yellow: "#ca8a04" };
const MON_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON_TH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const MON_TH_S = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const DAY_TH_S = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

/** แบ่งส่วนด้วย ; (ไม่นับใน "..." และ [...]) */
function splitSections(code: string): string[] {
  const out: string[] = []; let cur = "", q = false, br = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (q) { cur += ch; if (ch === '"') q = false; continue; }
    if (ch === "\\" && i + 1 < code.length) { cur += ch + code[++i]; continue; }
    if (ch === '"') { q = true; cur += ch; continue; }
    if (ch === "[") br = true; else if (ch === "]") br = false;
    if (ch === ";" && !br) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

type Tok = { k: "lit"; v: string } | { k: "ph"; v: "0" | "#" | "?" } | { k: "dot" } | { k: "comma" } | { k: "pct" } | { k: "exp"; sign: "+" | "-" } | { k: "slash" } | { k: "at" } | { k: "gen" } | { k: "date"; v: string };
type Sec = { toks: Tok[]; color?: string; cond?: { op: string; n: number }; thai: boolean; elapsed?: string };

function parseSection(src: string): Sec {
  const toks: Tok[] = [];
  let color: string | undefined, cond: Sec["cond"], thai = false, elapsed: string | undefined;
  let i = 0;
  const lit = (v: string) => { const last = toks[toks.length - 1]; if (last && last.k === "lit") last.v += v; else toks.push({ k: "lit", v }); };
  // ตรวจว่าเป็นรูปแบบวันเวลาไหม (มีตัวยึดตัวเลข = ไม่ใช่วันที่ · ตัวอักษรอื่นเป็นข้อความตายตัว)
  const bare = src.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, "");
  const hasPh = /[0#?]/.test(bare.replace(/General/gi, ""));
  const isDate = !hasPh && /[ydhsbDYHSB]|m/i.test(bare.replace(/General|AM\/PM|A\/P/gi, "")) || /\[(h+|m+|s+)\]/i.test(src);
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"') { const j = src.indexOf('"', i + 1); lit(src.slice(i + 1, j < 0 ? src.length : j)); i = j < 0 ? src.length : j + 1; continue; }
    if (ch === "\\") { lit(src[i + 1] ?? ""); i += 2; continue; }
    if (ch === "_") { lit(" "); i += 2; continue; }
    if (ch === "*") { i += 2; continue; }
    if (ch === "[") {
      const j = src.indexOf("]", i); const inner = src.slice(i + 1, j < 0 ? src.length : j); i = j < 0 ? src.length : j + 1;
      const low = inner.toLowerCase();
      if (COLORS[low]) { color = COLORS[low]; continue; }
      const cm = /^color\s*(\d+)$/i.exec(inner); if (cm) { color = ["#000000", "#ffffff", "#dc2626", "#16a34a", "#2563eb", "#ca8a04", "#c026d3", "#0891b2"][(+cm[1] - 1) % 8]; continue; }
      const cd = /^(<=|>=|<>|<|>|=)\s*(-?[\d.]+)$/.exec(inner); if (cd) { cond = { op: cd[1], n: Number(cd[2]) }; continue; }
      if (/^\$/.test(inner)) { const sym = /^\$([^-]*)(?:-(.*))?$/.exec(inner); if (sym) { if (sym[1]) lit(sym[1]); if (sym[2] && /41e|th/i.test(sym[2])) thai = true; } continue; }
      if (/^(h+|m+|s+)$/i.test(inner)) { toks.push({ k: "date", v: `[${low}]` }); elapsed = low; continue; }
      continue;
    }
    if (/^General/i.test(src.slice(i))) { toks.push({ k: "gen" }); i += 7; continue; }
    if (isDate) {
      const m = /^(yyyy|yy|e|bbbb|bb|mmmmm|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|am\/pm|A\/P|a\/p|\.0+)/i.exec(src.slice(i));
      if (m) { toks.push({ k: "date", v: m[0] }); i += m[0].length; continue; }
      lit(ch); i++; continue;
    }
    if (ch === "0" || ch === "#" || ch === "?") { toks.push({ k: "ph", v: ch }); i++; continue; }
    if (ch === ".") { toks.push({ k: "dot" }); i++; continue; }
    if (ch === ",") { toks.push({ k: "comma" }); i++; continue; }
    if (ch === "%") { toks.push({ k: "pct" }); i++; continue; }
    if (ch === "@") { toks.push({ k: "at" }); i++; continue; }
    if (ch === "/" && hasPh) { toks.push({ k: "slash" }); i++; continue; }
    if ((ch === "E" || ch === "e") && (src[i + 1] === "+" || src[i + 1] === "-") && /[0#?]/.test(src[i + 2] ?? "")) { toks.push({ k: "exp", sign: src[i + 1] as "+" | "-" }); i += 2; continue; }
    lit(ch); i++;
  }
  return { toks, color, cond, thai, elapsed };
}

const cache = new Map<string, Sec[]>();
function sectionsOf(code: string): Sec[] {
  let s = cache.get(code);
  if (!s) { s = splitSections(code).map(parseSection); if (cache.size > 500) cache.clear(); cache.set(code, s); }
  return s;
}
const isDateSec = (s: Sec) => s.toks.some((t) => t.k === "date");

function fmtGeneralNum(n: number): string {
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  if (Math.abs(n) >= 1e11 || (Math.abs(n) < 1e-9 && n !== 0)) return n.toExponential(5).replace(/\.?0+e/, "E").replace("E+", "E+").replace(/E(-?)(\d)$/, "E$10$2");
  return String(Number(n.toPrecision(11)));
}

function groupThousands(s: string): string { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

function fmtDate(n: number, sec: Sec): string {
  const neg = n < 0; if (neg) n = -n;
  const d = dateFromSerial(n);
  if (!Number.isFinite(d.getTime())) return "#####";
  const Y = d.getUTCFullYear(), M = d.getUTCMonth(), D = d.getUTCDate(), W = d.getUTCDay();
  const totalSec = Math.round(n * 86400);
  let hh = d.getUTCHours(), mi = d.getUTCMinutes(), ss = d.getUTCSeconds();
  const hasAmPm = sec.toks.some((t) => t.k === "date" && /^(am\/pm|a\/p)$/i.test(t.v));
  const out: string[] = [];
  const toks = sec.toks;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.k === "lit") { out.push(t.v); continue; }
    if (t.k !== "date") continue;
    const v = t.v, low = v.toLowerCase();
    // m หลัง h หรือก่อน s = นาที
    const isMin = (low === "m" || low === "mm") && (() => {
      for (let j = i - 1; j >= 0; j--) { const p = toks[j]; if (p.k === "date") return /^h|^\[h/.test(p.v.toLowerCase()); }
      return false;
    })() || (low === "m" || low === "mm") && (() => {
      for (let j = i + 1; j < toks.length; j++) { const p = toks[j]; if (p.k === "date") return /^s|^\[s/.test(p.v.toLowerCase()); }
      return false;
    })();
    if (low.startsWith("[")) {
      if (low[1] === "h") out.push(String(Math.floor(totalSec / 3600)).padStart(low.length - 2, "0"));
      else if (low[1] === "m") out.push(String(Math.floor(totalSec / 60)).padStart(low.length - 2, "0"));
      else out.push(String(totalSec).padStart(low.length - 2, "0"));
      if (low[1] === "h") { hh = 0; }
      continue;
    }
    if (isMin) { out.push(low === "mm" ? String(mi).padStart(2, "0") : String(mi)); continue; }
    switch (low) {
      case "yyyy": out.push(String(Y)); break;
      case "yy": out.push(String(Y).slice(-2)); break;
      case "e": case "bbbb": out.push(String(Y + 543)); break;
      case "bb": out.push(String(Y + 543).slice(-2)); break;
      case "mmmmm": out.push((sec.thai ? MON_TH : MON_EN)[M][0]); break;
      case "mmmm": out.push((sec.thai ? MON_TH : MON_EN)[M]); break;
      case "mmm": out.push(sec.thai ? MON_TH_S[M] : MON_EN[M].slice(0, 3)); break;
      case "mm": out.push(String(M + 1).padStart(2, "0")); break;
      case "m": out.push(String(M + 1)); break;
      case "dddd": out.push((sec.thai ? DAY_TH : DAY_EN)[W]); break;
      case "ddd": out.push(sec.thai ? DAY_TH_S[W] : DAY_EN[W].slice(0, 3)); break;
      case "dd": out.push(String(D).padStart(2, "0")); break;
      case "d": out.push(String(D)); break;
      case "hh": case "h": { const h = hasAmPm ? ((hh + 11) % 12) + 1 : hh; out.push(low === "hh" ? String(h).padStart(2, "0") : String(h)); break; }
      case "ss": out.push(String(ss).padStart(2, "0")); break;
      case "s": out.push(String(ss)); break;
      case "am/pm": out.push(hh < 12 ? (v === "am/pm" ? "am" : "AM") : (v === "am/pm" ? "pm" : "PM")); break;
      case "a/p": out.push(hh < 12 ? (v[0] === "a" ? "a" : "A") : (v[0] === "a" ? "p" : "P")); break;
      default:
        if (low.startsWith(".")) { const frac = n * 86400 - Math.floor(n * 86400); out.push("." + String(Math.round(frac * 10 ** (low.length - 1))).padStart(low.length - 1, "0")); }
    }
  }
  void ss; void mi;
  return (neg ? "-" : "") + out.join("");
}

/** หาเศษส่วนใกล้สุด ตัวส่วน ≤ maxDen */
function approxFrac(x: number, maxDen: number): [number, number] {
  let bestN = 0, bestD = 1, bestE = Math.abs(x);
  for (let d = 1; d <= maxDen; d++) { const n = Math.round(x * d), e = Math.abs(x - n / d); if (e < bestE - 1e-12) { bestE = e; bestN = n; bestD = d; if (e < 1e-12) break; } }
  return [bestN, bestD];
}

function fmtNumber(n: number, sec: Sec, signed: boolean): string {
  const toks = sec.toks;
  if (toks.some((t) => t.k === "gen")) {
    return toks.map((t) => (t.k === "lit" ? t.v : t.k === "gen" ? fmtGeneralNum(signed ? n : Math.abs(n)) : "")).join("");
  }
  const phs = toks.filter((t) => t.k === "ph");
  if (!phs.length) {
    // ไม่มีตัวยึดตัวเลข เช่น "-" หรือ "ศูนย์" → แสดงข้อความตายตัว
    return toks.map((t) => (t.k === "lit" ? t.v : t.k === "pct" ? "%" : t.k === "at" ? "" : "")).join("");
  }
  let x = Math.abs(n);
  const neg = n < 0 && signed;
  const pctCount = toks.filter((t) => t.k === "pct").length;
  x *= 100 ** pctCount;
  // ── วิทยาศาสตร์ ──
  const expI = toks.findIndex((t) => t.k === "exp");
  if (expI >= 0) {
    const mant = toks.slice(0, expI), ex = toks.slice(expI + 1);
    const dotI = mant.findIndex((t) => t.k === "dot");
    const intPh = (dotI < 0 ? mant : mant.slice(0, dotI)).filter((t) => t.k === "ph").length || 1;
    const dec = dotI < 0 ? 0 : mant.slice(dotI).filter((t) => t.k === "ph").length;
    let e = x === 0 ? 0 : Math.floor(Math.log10(x));
    e = Math.floor(e / intPh) * intPh;
    let m = x / 10 ** e;
    if (Number(m.toFixed(dec)) >= 10 ** intPh) { m /= 10 ** intPh; e += intPh; }
    const expDigits = ex.filter((t) => t.k === "ph").length;
    const sign = (toks[expI] as { sign: string }).sign;
    const es = (e < 0 ? "-" : sign === "+" ? "+" : "") + String(Math.abs(e)).padStart(expDigits, "0");
    const pre = mant.filter((t) => t.k === "lit").map((t) => (t as { v: string }).v).join("");
    return (neg ? "-" : "") + pre + m.toFixed(dec) + "E" + es + ex.filter((t) => t.k === "lit").map((t) => (t as { v: string }).v).join("");
  }
  // ── เศษส่วน ──
  const slI = toks.findIndex((t) => t.k === "slash");
  if (slI >= 0) {
    // ส่วนหน้า: [จำนวนเต็ม] [ตัวเศษ] / [ตัวส่วน]
    const before = toks.slice(0, slI), after = toks.slice(slI + 1);
    // หาตัวเศษ = กลุ่มตัวยึดติดกันกลุ่มสุดท้ายก่อน /
    let k = before.length - 1; while (k >= 0 && before[k].k !== "ph") k--;
    let j = k; while (j - 1 >= 0 && before[j - 1].k === "ph") j--;
    const wholeToks = before.slice(0, j), numToks = before.slice(j, k + 1), between = before.slice(k + 1);
    const hasWhole = wholeToks.some((t) => t.k === "ph");
    const denLit = after.filter((t) => t.k === "lit").map((t) => (t as { v: string }).v).join("");
    const fixedDen = /^\s*(\d+)/.exec(denLit)?.[1];
    const denPh = after.filter((t) => t.k === "ph").length;
    let whole = hasWhole ? Math.floor(x) : 0;
    const rest = x - whole;
    let [nu, de] = fixedDen ? [Math.round(rest * Number(fixedDen)), Number(fixedDen)] : approxFrac(rest, 10 ** Math.max(1, denPh) - 1);
    if (de && nu === de) { whole += 1; nu = 0; }
    const wholeStr = hasWhole ? (whole === 0 && nu !== 0 ? "" : String(whole)) : "";
    const firstPh = wholeToks.findIndex((t) => t.k === "ph");
    const pre = (firstPh < 0 ? wholeToks : wholeToks.slice(0, firstPh)).filter((t) => t.k === "lit").map((t) => (t as { v: string }).v).join("");
    const sep = wholeToks.length && hasWhole ? " " : "";
    const fracStr = nu === 0 && hasWhole ? "" : `${String(nu).padStart(numToks.length, " ")}${between.map((t) => (t.k === "lit" ? t.v : "")).join("")}/${fixedDen ?? String(de).padEnd(denPh, " ")}`;
    return (neg ? "-" : "") + pre + wholeStr + (wholeStr && fracStr ? sep : "") + fracStr || "0";
  }
  // ── ตัวเลขทั่วไป ──
  const dotI = toks.findIndex((t) => t.k === "dot");
  const intToks = dotI < 0 ? toks : toks.slice(0, dotI), fracToks = dotI < 0 ? [] : toks.slice(dotI + 1);
  // คอมมาท้ายตัวยึดสุดท้าย = หารพัน
  let scale = 0;
  const lastPh = (() => { for (let i = toks.length - 1; i >= 0; i--) if (toks[i].k === "ph") return i; return -1; })();
  for (let i = lastPh + 1; i < toks.length && toks[i].k === "comma"; i++) scale++;
  if (dotI < 0 || lastPh < dotI) { /* ตัวยึดสุดท้ายอยู่ฝั่งจำนวนเต็ม */ }
  x /= 1000 ** scale;
  const intPhIdx: number[] = []; intToks.forEach((t, i) => { if (t.k === "ph") intPhIdx.push(i); });
  const thousands = intToks.some((t, i) => t.k === "comma" && intPhIdx.length && i > intPhIdx[0] && i < intPhIdx[intPhIdx.length - 1]);
  const fracPh = fracToks.filter((t) => t.k === "ph") as { k: "ph"; v: string }[];
  const dec = fracPh.length;
  const fixed = x.toFixed(dec);
  let [ip, fp = ""] = fixed.split(".");
  const minInt = intToks.filter((t) => t.k === "ph" && t.v === "0").length;
  if (ip === "0" && minInt === 0) ip = "";
  // ── ส่วนจำนวนเต็ม ──
  let intOut = "";
  if (thousands) {
    const padded = ip.padStart(minInt, "0");
    const grouped = padded ? groupThousands(padded) : "";
    let placed = false;
    for (const t of intToks) {
      if (t.k === "lit") intOut += t.v;
      else if (t.k === "pct") intOut += "%";
      else if (t.k === "ph" && !placed) { intOut += grouped; placed = true; }
    }
  } else {
    const digits = ip.split("");
    const out: string[] = [];
    let di = digits.length - 1;
    for (let i = intToks.length - 1; i >= 0; i--) {
      const t = intToks[i];
      if (t.k === "ph") {
        const first = i === intPhIdx[0];
        if (di >= 0) { let s = digits[di--]; if (first) while (di >= 0) s = digits[di--] + s; out.unshift(s); }
        else out.unshift(t.v === "0" ? "0" : t.v === "?" ? " " : "");
      } else if (t.k === "lit") out.unshift(t.v);
      else if (t.k === "pct") out.unshift("%");
      else if (t.k === "comma") { /* หารพัน/คั่น จัดการแล้ว */ }
    }
    intOut = out.join("");
  }
  // ── ทศนิยม ──
  let fracOut = "";
  if (dotI >= 0) {
    const fd = fp.split("");
    // ตัด 0 ท้ายของตัวยึด # / ?
    const chars: string[] = fracPh.map((p, i) => fd[i] ?? "0");
    for (let i = chars.length - 1; i >= 0; i--) { if (chars[i] !== "0") break; if (fracPh[i].v === "#") chars[i] = ""; else if (fracPh[i].v === "?") chars[i] = " "; else break; }
    let pi = 0;
    fracOut = ".";
    for (const t of fracToks) {
      if (t.k === "ph") fracOut += chars[pi++] ?? "";
      else if (t.k === "lit") fracOut += t.v;
      else if (t.k === "pct") fracOut += "%";
    }
  }
  return (neg ? "-" : "") + intOut + fracOut;
}

/** จัดรูปค่าด้วยรหัสรูปแบบแบบ Excel */
export function formatCode(v: number | string | boolean | null, code: string): { text: string; color?: string } {
  if (v == null) return { text: "" };
  if (typeof v === "boolean") return { text: v ? "TRUE" : "FALSE" };
  const secs = sectionsOf(code);
  if (typeof v === "string") {
    const ts = secs.length >= 4 ? secs[3] : secs.find((s) => s.toks.some((t) => t.k === "at"));
    if (!ts) return { text: v };
    return { text: ts.toks.map((t) => (t.k === "lit" ? t.v : t.k === "at" ? v : "")).join(""), color: ts.color };
  }
  if (!Number.isFinite(v)) return { text: "#NUM!" };
  let sec: Sec, signed = true;
  const condSecs = secs.filter((s) => s.cond);
  if (condSecs.length) {
    const test = (s: Sec) => { const c = s.cond!; switch (c.op) { case "<": return v < c.n; case ">": return v > c.n; case "<=": return v <= c.n; case ">=": return v >= c.n; case "=": return v === c.n; case "<>": return v !== c.n; } return false; };
    const hit = secs.slice(0, 3).find((s) => s.cond && test(s));
    sec = hit ?? secs.slice(0, 3).find((s) => !s.cond) ?? secs[0];
    signed = !hit || hit.cond!.op !== "<";
  } else if (v < 0 && secs.length >= 2 && secs[1].toks.length) { sec = secs[1]; signed = false; }
  else if (v === 0 && secs.length >= 3) { sec = secs[2]; }
  else sec = secs[0];
  if (sec.toks.length === 1 && sec.toks[0].k === "at") return { text: fmtGeneralNum(v), color: sec.color };
  if (!sec.toks.length) return { text: "" };
  const text = isDateSec(sec) ? fmtDate(v, sec) : fmtNumber(v, sec, signed);
  return { text, color: sec.color };
}

// ── ชนิดของรหัสรูปแบบ (ใช้ตัดสินว่าแก้ช่องเป็นวันที่/ร้อยละ/ข้อความ) ──
export type NfKind = "general" | "number" | "percent" | "date" | "time" | "datetime" | "text" | "fraction" | "scientific";
export function nfKind(code: string | undefined): NfKind {
  if (!code || code === "General") return "general";
  const sec = sectionsOf(code)[0];
  if (sec.toks.length === 1 && sec.toks[0].k === "at") return "text";
  if (isDateSec(sec)) {
    const ds = sec.toks.filter((t) => t.k === "date").map((t) => (t as { v: string }).v.toLowerCase());
    const hasD = ds.some((d) => /^(y|d|e|b)/.test(d)) || ds.some((d) => /^m{3,}$/.test(d)) || (ds.some((d) => /^mm?$/.test(d)) && !ds.some((d) => /^h|^s|^\[/.test(d)));
    const hasT = ds.some((d) => /^(h|s|\[)/.test(d) || /am\/pm|a\/p/.test(d));
    return hasD && hasT ? "datetime" : hasT ? "time" : "date";
  }
  if (sec.toks.some((t) => t.k === "pct")) return "percent";
  if (sec.toks.some((t) => t.k === "exp")) return "scientific";
  if (sec.toks.some((t) => t.k === "slash")) return "fraction";
  return "number";
}

/** รหัส Excel ของรูปแบบสำเร็จแบบเดิม */
export const FMT_CODE: Record<NumFmt, string | undefined> = { general: undefined, number: "#,##0.00", int: "#,##0", percent: "0.00%", thb: '"฿"#,##0.00', date: "yyyy-mm-dd", datetime: "yyyy-mm-dd hh:mm", time: "hh:mm:ss", text: "@" };
/** เดารูปแบบสำเร็จ (fmt) ที่ใกล้ที่สุดจากรหัส — ให้โค้ดเดิม (แก้ช่อง/กรอง) ทำงานต่อได้ */
export function fmtFromCode(code: string | undefined): NumFmt | undefined {
  const k = nfKind(code);
  switch (k) {
    case "general": return undefined;
    case "text": return "text";
    case "percent": return "percent";
    case "date": return "date";
    case "time": return "time";
    case "datetime": return "datetime";
    default: return /฿/.test(code ?? "") ? "thb" : /\.0/.test(code ?? "") ? "number" : /#,##0|^0$/.test(code ?? "") ? "int" : undefined;
  }
}

/** เพิ่ม/ลดทศนิยม (delta = +1/-1) ของรหัสรูปแบบ — คืนรหัสใหม่ */
export function adjustDecimals(code: string | undefined, delta: number, sample?: number): string {
  if (!code || code === "General") {
    const d = sample != null && Number.isFinite(sample) && !Number.isInteger(sample) ? Math.min(10, (String(Number(sample.toPrecision(11))).split(".")[1] ?? "").length) : 0;
    const n = Math.max(0, d + delta);
    return n ? `0.${"0".repeat(n)}` : "0";
  }
  return splitSections(code).map((sec) => {
    if (/[ydhs]/i.test(sec.replace(/"[^"]*"|\[[^\]]*\]/g, "")) && !/[0#?]/.test(sec.replace(/"[^"]*"/g, ""))) return sec;
    // หาตัวยึดสุดท้ายนอกเครื่องหมายคำพูด
    let lastPh = -1, dot = -1, q = false;
    for (let i = 0; i < sec.length; i++) { const ch = sec[i]; if (ch === '"') q = !q; if (q) continue; if (ch === "\\") { i++; continue; } if (/[0#?]/.test(ch)) lastPh = i; if (ch === "." && dot < 0 && /[0#?]/.test(sec[i + 1] ?? "") ) dot = i; if (ch === "." && dot < 0 && /[0#?]/.test(sec[i - 1] ?? "")) dot = i; }
    if (lastPh < 0) return sec;
    if (delta > 0) {
      if (dot < 0) return sec.slice(0, lastPh + 1) + "." + "0".repeat(delta) + sec.slice(lastPh + 1);
      return sec.slice(0, lastPh + 1) + "0".repeat(delta) + sec.slice(lastPh + 1);
    }
    if (dot < 0 || lastPh < dot) return sec;
    const decs = lastPh - dot;
    if (decs <= -delta) return sec.slice(0, dot) + sec.slice(lastPh + 1);
    return sec.slice(0, lastPh + 1 + delta) + sec.slice(lastPh + 1);
  }).join(";");
}

// ── ชุดรูปแบบสำเร็จในหน้าต่างจัดรูปแบบ ──
export type NfCategory = "general" | "number" | "currency" | "accounting" | "date" | "time" | "percent" | "fraction" | "scientific" | "text" | "special" | "custom";
export function buildCode(cat: NfCategory, o: { dec?: number; thou?: boolean; neg?: 0 | 1 | 2 | 3; sym?: string; pick?: string }): string | undefined {
  const dec = Math.max(0, Math.min(10, o.dec ?? 2));
  const d = dec ? "." + "0".repeat(dec) : "";
  const negWrap = (p: string) => { switch (o.neg ?? 0) { case 1: return `${p};[Red]-${p}`; case 2: return `${p};(${p})`; case 3: return `${p};[Red](${p})`; default: return p; } };
  const sym = o.sym ?? "฿";
  switch (cat) {
    case "general": return undefined;
    case "number": return negWrap(`${o.thou ? "#,##0" : "0"}${d}`);
    case "currency": return negWrap(`${sym ? `"${sym}"` : ""}#,##0${d}`);
    case "accounting": { const s = sym ? `"${sym}"` : ""; return `_-${s}* #,##0${d}_-;-${s}* #,##0${d}_-;_-${s}* "-"${dec ? "?".repeat(dec) : ""}_-;_-@_-`; }
    case "percent": return `0${d}%`;
    case "scientific": return `0${d}E+00`;
    case "text": return "@";
    default: return o.pick;
  }
}
export const DATE_CODES = ["dd/mm/yyyy", "d/m/yyyy", "yyyy-mm-dd", "d mmm yyyy", "dddd, d mmmm yyyy", "mmm-yy", "dd/mm/bbbb", "[$-th-TH]d mmmm bbbb", "[$-th-TH]d mmm bb", "dd/mm/yyyy hh:mm"];
export const TIME_CODES = ["hh:mm", "hh:mm:ss", "h:mm AM/PM", "[h]:mm:ss", "mm:ss"];
export const FRACTION_CODES = ["# ?/?", "# ??/??", "# ?/2", "# ?/4", "# ?/8", "# ??/100"];
export const SPECIAL_CODES = ["000000", "00000", "000-000-0000", "0-0000-00000-00-0", '"EMP-"0000'];
export const CUSTOM_EXAMPLES = ["0", "0.00", "#,##0", "#,##0.00", '"฿"#,##0.00', "0%", "0.00%", "000000", '"EMP-"0000', "dd/mm/yyyy", "#,##0;[Red]-#,##0", '[Red][<0]#,##0;[Blue]#,##0', '#,##0.00 "บาท"', "0.00E+00", "# ?/?", "@"];

/** รหัสแบบสำเร็จ → หมวดในหน้าต่าง (ใช้เปิดหน้าต่างให้ตรงกับช่องปัจจุบัน) */
export function categoryOf(code: string | undefined): NfCategory {
  if (!code) return "general";
  if (code === "@") return "text";
  if (DATE_CODES.includes(code)) return code.includes("h") ? "date" : "date";
  if (TIME_CODES.includes(code)) return "time";
  if (FRACTION_CODES.includes(code)) return "fraction";
  if (SPECIAL_CODES.includes(code)) return "special";
  if (/^_-/.test(code)) return "accounting";
  if (/^0(\.0+)?%$/.test(code)) return "percent";
  if (/^0(\.0+)?E\+00$/.test(code)) return "scientific";
  if (/^"[^"]+"#,##0/.test(code)) return "currency";
  if (/^(#,##0|0)(\.0+)?(;|$)/.test(code)) return "number";
  return "custom";
}
