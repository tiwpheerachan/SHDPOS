// =====================================================================
// ชีตงาน — กฎของช่อง: จัดรูปแบบตามเงื่อนไข (CF) + ตรวจสอบข้อมูล (Data Validation)
//   makeCf(eng, si) → (r,c) → { st, bar, icon } · คำนวณสถิติของแต่ละกฎครั้งเดียว (เฉพาะช่องที่มีค่า)
//   checkValidation(...) → ผ่าน/ไม่ผ่าน · listItems(...) → รายการดรอปดาวน์ (จากรายการ/ช่วง/ชื่อช่วง)
// =====================================================================
import { Engine, FErr, shiftFormula, type Val } from "./formula";
import { addr, dateFromSerial, extent, parseDateText, parseRange, parseTimeText, type CfRule, type CfStyle, type Sheet, type Validation, type ValidationOp } from "./model";

type R = { r1: number; c1: number; r2: number; c2: number };
const inR = (g: R, r: number, c: number) => r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2;
export type CfOut = { st?: CfStyle; bar?: { pct: number; color: string }; icon?: { ch: string; color: string } };

export const ICON_SETS: Record<NonNullable<CfRule["icons"]>, { ch: string; color: string }[]> = {
  arrows3: [{ ch: "▼", color: "#dc2626" }, { ch: "▶", color: "#ca8a04" }, { ch: "▲", color: "#16a34a" }],
  traffic3: [{ ch: "●", color: "#dc2626" }, { ch: "●", color: "#eab308" }, { ch: "●", color: "#16a34a" }],
  symbols3: [{ ch: "✖", color: "#dc2626" }, { ch: "!", color: "#ca8a04" }, { ch: "✔", color: "#16a34a" }],
  flags3: [{ ch: "⚑", color: "#dc2626" }, { ch: "⚑", color: "#eab308" }, { ch: "⚑", color: "#16a34a" }],
};

function opTest(op: ValidationOp | undefined, x: number | string, a: number | string, b: number | string): boolean {
  const cmp = (p: number | string, q: number | string) => (typeof p === "number" && typeof q === "number" ? p - q : String(p).localeCompare(String(q), "th", { sensitivity: "base" }));
  switch (op ?? "between") {
    case "between": return cmp(x, a) >= 0 && cmp(x, b) <= 0 || cmp(x, b) >= 0 && cmp(x, a) <= 0;
    case "notBetween": return !(cmp(x, a) >= 0 && cmp(x, b) <= 0 || cmp(x, b) >= 0 && cmp(x, a) <= 0);
    case "eq": return cmp(x, a) === 0;
    case "neq": return cmp(x, a) !== 0;
    case "gt": return cmp(x, a) > 0;
    case "lt": return cmp(x, a) < 0;
    case "gte": return cmp(x, a) >= 0;
    case "lte": return cmp(x, a) <= 0;
  }
}
/** ค่าของเงื่อนไข: "=สูตร" (เลื่อนตามตำแหน่งในช่วง) · วันที่ · ตัวเลข · ข้อความ */
function operand(eng: Engine, si: number, raw: string | undefined, g: R, r: number, c: number): number | string {
  if (raw == null || raw === "") return "";
  if (raw.startsWith("=")) { const v = eng.evalFormula(shiftFormula(raw.slice(1), r - g.r1, c - g.c1), si, { r, c }); return v instanceof FErr || v == null ? "" : typeof v === "boolean" ? (v ? 1 : 0) : v; }
  const n = Number(raw.replace(/,/g, "")); if (raw.trim() !== "" && Number.isFinite(n)) return n;
  const d = parseDateText(raw); if (d != null) return d;
  const t = parseTimeText(raw); if (t != null) return t;
  return raw;
}
const lerp = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, "0")).join("");
};

/** ตัวประเมินกฎ CF ของชีต (null = ไม่มีกฎ) */
export function makeCf(eng: Engine, si: number): ((r: number, c: number) => CfOut | null) | null {
  const sh = eng.wb.sheets[si];
  const rules = sh?.cf ?? [];
  if (!rules.length) return null;
  const ex = extent(sh);
  const prepared = rules.map((rule) => {
    const g0 = parseRange(rule.ref); if (!g0) return null;
    const g: R = { ...g0, r2: Math.min(g0.r2, Math.max(ex.rows - 1, g0.r1)), c2: Math.min(g0.c2, Math.max(ex.cols - 1, g0.c1)) };
    let stats: { nums: number[]; min: number; max: number; avg: number; counts: Map<string, number> } | null = null;
    const getStats = () => {
      if (stats) return stats;
      const nums: number[] = []; const counts = new Map<string, number>();
      for (const [k] of Object.entries(sh.cells)) {
        const m = /^([A-Z]+)(\d+)$/.exec(k)!; const r = Number(m[2]) - 1; let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; c--;
        if (!inR(g, r, c)) continue;
        const v = eng.value(si, r, c);
        if (typeof v === "number") nums.push(v);
        if (v != null && v !== "" && !(v instanceof FErr)) { const key = String(v).toLowerCase(); counts.set(key, (counts.get(key) ?? 0) + 1); }
      }
      const min = nums.length ? Math.min(...nums) : 0, max = nums.length ? Math.max(...nums) : 0;
      stats = { nums, min, max, avg: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0, counts };
      return stats;
    };
    let threshold: number | null = null;
    const thr = () => {
      if (threshold != null) return threshold;
      const st = getStats(); const xs = [...st.nums].sort((a, b) => (rule.type === "top" ? b - a : a - b));
      const n = rule.pct ? Math.max(1, Math.floor((xs.length * (rule.n ?? 10)) / 100)) : rule.n ?? 10;
      threshold = xs.length ? xs[Math.min(xs.length, n) - 1] : NaN;
      return threshold;
    };
    return { rule, g, getStats, thr };
  });
  return (r, c) => {
    let out = null as CfOut | null;
    for (const p of prepared) {
      if (!p || !inR(p.g, r, c)) continue;
      const { rule } = p;
      const v: Val = eng.value(si, r, c);
      let hit = false;
      switch (rule.type) {
        case "cell": {
          if (v == null || v === "" || v instanceof FErr) break;
          const x = typeof v === "boolean" ? (v ? 1 : 0) : v;
          hit = opTest(rule.op, x, operand(eng, si, rule.a, p.g, r, c), operand(eng, si, rule.b, p.g, r, c));
          break;
        }
        case "text": {
          if (v == null || v instanceof FErr) break;
          const s = String(v).toLowerCase(), t = (rule.text ?? "").toLowerCase();
          hit = rule.textOp === "notContains" ? !s.includes(t) : rule.textOp === "begins" ? s.startsWith(t) : rule.textOp === "ends" ? s.endsWith(t) : s.includes(t);
          break;
        }
        case "blank": hit = v == null || v === ""; break;
        case "noblank": hit = !(v == null || v === ""); break;
        case "dup": case "unique": {
          if (v == null || v === "" || v instanceof FErr) break;
          const n = p.getStats().counts.get(String(v).toLowerCase()) ?? 0;
          hit = rule.type === "dup" ? n > 1 : n === 1;
          break;
        }
        case "top": case "bottom": { if (typeof v !== "number") break; const t = p.thr(); hit = rule.type === "top" ? v >= t : v <= t; break; }
        case "aboveAvg": case "belowAvg": { if (typeof v !== "number") break; const a = p.getStats().avg; hit = rule.type === "aboveAvg" ? v > a : v < a; break; }
        case "formula": {
          if (!rule.f) break;
          const x = eng.evalFormula(shiftFormula(rule.f.replace(/^=/, ""), r - p.g.r1, c - p.g.c1), si, { r, c });
          hit = x === true || (typeof x === "number" && x !== 0);
          break;
        }
        case "bar": {
          if (typeof v !== "number") break;
          const st = p.getStats(); const lo = Math.min(0, st.min), hi = st.max;
          out = { ...(out ?? {}), bar: out?.bar ?? { pct: hi > lo ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 1, color: rule.color ?? "#638ec6" } };
          continue;
        }
        case "scale": {
          if (typeof v !== "number") break;
          const st = p.getStats(); const cs = rule.colors ?? ["#f8696b", "#ffeb84", "#63be7b"];
          const t = st.max > st.min ? (v - st.min) / (st.max - st.min) : 0.5;
          const bg = cs.length === 3 ? (t < 0.5 ? lerp(cs[0], cs[1], t * 2) : lerp(cs[1], cs[2], (t - 0.5) * 2)) : lerp(cs[0], cs[1], t);
          if (!out?.st?.bg) out = { ...(out ?? {}), st: { ...(out?.st ?? {}), bg } };
          continue;
        }
        case "icons": {
          if (typeof v !== "number") break;
          const st = p.getStats(); const t = st.max > st.min ? (v - st.min) / (st.max - st.min) : 1;
          const set = ICON_SETS[rule.icons ?? "arrows3"];
          if (!out?.icon) out = { ...(out ?? {}), icon: set[t >= 0.67 ? 2 : t >= 0.33 ? 1 : 0] };
          continue;
        }
      }
      if (hit && rule.style) {
        const merged: CfStyle = { ...rule.style, ...(out?.st ?? {}) }; // กฎก่อนหน้ามีลำดับสูงกว่า
        out = { ...(out ?? {}), st: merged };
      }
      if (hit && rule.stop) break;
    }
    return out;
  };
}

// ── ตรวจสอบข้อมูล ──
export function validationAt(sh: Sheet, r: number, c: number): Validation | undefined {
  const vs = sh.validations; if (!vs) return undefined;
  for (let i = vs.length - 1; i >= 0; i--) { const g = parseRange(vs[i].ref); if (g && inR(g, r, c)) return vs[i]; }
  return undefined;
}
/** รายการของดรอปดาวน์: "a,b,c" · "=$A$1:$A$9" · "=ชื่อช่วง" · "=Sheet2!A:A" */
export function listItems(eng: Engine, si: number, v: Validation): string[] {
  const src = (v.list ?? "").trim();
  if (!src) return [];
  if (src.startsWith("=")) {
    const rg = eng.rangeOf(src.slice(1), si);
    if (!rg) return [];
    const out: string[] = []; const seen = new Set<string>();
    for (let r = rg.r1; r <= rg.r2 && out.length < 1000; r++) for (let c = rg.c1; c <= rg.c2; c++) { const x = eng.value(rg.si, r, c); if (x == null || x === "" || x instanceof FErr) continue; const s = typeof x === "number" ? String(x) : String(x); if (!seen.has(s)) { seen.add(s); out.push(s); } }
    return out;
  }
  return src.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
}
/** ค่าใหม่ผ่านกฎไหม (v = ค่าที่จะบันทึก) */
export function checkValidation(eng: Engine, si: number, val: Validation, v: Val, r: number, c: number): boolean {
  const blank = v == null || v === "";
  if (blank) return val.blank !== false;
  if (v instanceof FErr) return false;
  const g = parseRange(val.ref)!;
  const A = operand(eng, si, val.a, g, r, c), B = operand(eng, si, val.b, g, r, c);
  switch (val.type) {
    case "list": { const items = listItems(eng, si, val).map((s) => s.toLowerCase()); return items.includes(String(v).toLowerCase()); }
    case "whole": return typeof v === "number" && Number.isInteger(v) && opTest(val.op, v, A, B);
    case "decimal": return typeof v === "number" && opTest(val.op, v, A, B);
    case "date": return typeof v === "number" && opTest(val.op, Math.floor(v), typeof A === "number" ? Math.floor(A) : A, typeof B === "number" ? Math.floor(B) : B);
    case "time": return typeof v === "number" && opTest(val.op, v - Math.floor(v), A, B);
    case "textLength": return opTest(val.op, String(v).length, A, B);
    case "custom": { if (!val.a) return true; const x = eng.evalFormula(shiftFormula(val.a.replace(/^=/, ""), r - g.r1, c - g.c1), si, { r, c }); return x === true || (typeof x === "number" && x !== 0); }
  }
  return true;
}
/** คำอธิบายกฎ (ใช้ในข้อความแจ้งเตือนเมื่อไม่ได้ตั้งเอง) */
export function describeValidation(v: Validation, L: (th: string, en: string, zh: string) => string): string {
  const op = v.op ?? "between";
  const opTxt: Record<ValidationOp, string> = { between: L("ระหว่าง", "between", "介于"), notBetween: L("ไม่อยู่ระหว่าง", "not between", "不介于"), eq: "=", neq: "≠", gt: ">", lt: "<", gte: "≥", lte: "≤" };
  const fmt = (x?: string) => { if (!x) return ""; if (v.type === "date" && /^\d+$/.test(x)) return dateFromSerial(Number(x)).toISOString().slice(0, 10); return x; };
  const rng = op === "between" || op === "notBetween" ? `${opTxt[op]} ${fmt(v.a)} – ${fmt(v.b)}` : `${opTxt[op]} ${fmt(v.a)}`;
  switch (v.type) {
    case "list": return L("ต้องเลือกจากรายการ", "Must be one of the list items", "必须从列表中选择");
    case "whole": return L(`จำนวนเต็ม ${rng}`, `Whole number ${rng}`, `整数 ${rng}`);
    case "decimal": return L(`ตัวเลข ${rng}`, `Decimal ${rng}`, `小数 ${rng}`);
    case "date": return L(`วันที่ ${rng}`, `Date ${rng}`, `日期 ${rng}`);
    case "time": return L(`เวลา ${rng}`, `Time ${rng}`, `时间 ${rng}`);
    case "textLength": return L(`ความยาวข้อความ ${rng}`, `Text length ${rng}`, `文本长度 ${rng}`);
    case "custom": return L(`ต้องตรงสูตร ${v.a ?? ""}`, `Must satisfy ${v.a ?? ""}`, `必须满足 ${v.a ?? ""}`);
  }
}
export { addr };
