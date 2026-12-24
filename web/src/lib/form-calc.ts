// ตัวคิดสูตรของแบบฟอร์ม (0186) — ค่าที่หัวหน้าตั้ง (fixed) · ช่องคำนวณ (calc) · ตัวเลขจากระบบ (auto)  ใช้ร่วมหน้าเว็บและเซิร์ฟเวอร์ ค่าจริงคิดที่เซิร์ฟเวอร์ตอนส่ง
//   สูตรเก็บเป็นข้อความ: {รหัสข้อ} = คำตอบ/ค่าของข้อนั้น · {@sales} = ตัวเลขจากระบบ · + − × ÷ ( ) % และ MIN MAX SUM AVG ROUND ABS IF
//   ไม่ใช้ eval · ตัวใดตัวหนึ่งว่าง หรือหารด้วยศูนย์ = ไม่มีค่า (ขีด) ไม่เดาเป็น 0
//   ช่องในใบรายงานที่หัวหน้าเปลี่ยนที่มา (cell) มีผลต่อช่องที่คิดต่อจากมันด้วย เช่น เปลี่ยนเป้า → % และส่วนต่างเปลี่ยนตาม
import { CELL_METRIC, convRate, daysInMonth, type DayMath } from "./daily-report";
import { PCT_METRICS, visible, type Answers, type FormField } from "./forms";

export const DAY_REFS = ["day", "days", "days_left"] as const;
const FUNCS = ["MIN", "MAX", "SUM", "AVG", "ROUND", "ABS", "IF"];
export type Token = { t: "num" | "ref" | "op" | "fn"; s: string };
/** แยกสูตรเป็นชิ้น (ใช้ทั้งตัวคิดและกล่องแก้สูตร) */
export function tokens(src: string): Token[] {
  const out: Token[] = []; let i = 0;
  while (i < src.length) {
    const s = src.slice(i), m = /^\s+/.exec(s); if (m) { i += m[0].length; continue; }
    const n = /^\d+(\.\d+)?|^\.\d+/.exec(s), r = /^\{(@?[a-z0-9_-]{1,40})\}/i.exec(s), f = /^[A-Za-z]+/.exec(s), o = /^(>=|<=|<>|[-+*/(),%<>=])/.exec(s);
    if (n) { out.push({ t: "num", s: n[0] }); i += n[0].length; } else if (r) { out.push({ t: "ref", s: r[1] }); i += r[0].length; }
    else if (f && FUNCS.includes(f[0].toUpperCase())) { out.push({ t: "fn", s: f[0].toUpperCase() }); i += f[0].length; } else if (o) { out.push({ t: "op", s: o[0] }); i += o[0].length; }
    else throw new Error(`สูตรมีตัวอักษรที่ใช้ไม่ได้ “${s.slice(0, 12)}”`);
  }
  return out;
}
export const joinTokens = (l: Token[]) => l.map((x) => (x.t === "ref" ? `{${x.s}}` : x.s)).join(" ");
type Num = number | null;
type Node = { k: "n"; v: number } | { k: "r"; s: string } | { k: "u"; a: Node } | { k: "p"; a: Node } | { k: "b"; o: string; a: Node; b: Node } | { k: "f"; s: string; a: Node[] };
export function parseFormula(src: string): Node {
  const l = tokens(src); let i = 0, deep = 0; if (!l.length) throw new Error("ยังไม่ได้ใส่สูตร"); if (l.length > 200) throw new Error("สูตรยาวเกินไป");
  const at = (s: string) => l[i]?.t === "op" && l[i].s === s, need = (s: string) => { if (!at(s)) throw new Error(s === ")" ? "วงเล็บไม่ครบคู่" : `สูตรขาด “${s}”`); i++; };
  const bin = (next: () => Node, ops: string[]) => { let a = next(); while (l[i]?.t === "op" && ops.includes(l[i].s)) { const o = l[i++].s; a = { k: "b", o, a, b: next() }; } return a; };
  const cmp = (): Node => { if (++deep > 40) throw new Error("สูตรซ้อนกันลึกเกินไป"); const x = bin(add, [">", "<", ">=", "<=", "=", "<>"]); deep--; return x; }, add = (): Node => bin(mul, ["+", "-"]), mul = (): Node => bin(un, ["*", "/"]);
  const un = (): Node => { if (at("-")) { i++; if (++deep > 40) throw new Error("สูตรซ้อนกันลึกเกินไป"); const a = un(); deep--; return { k: "u", a }; } let a = atom(); while (at("%")) { i++; a = { k: "p", a }; } return a; };
  const atom = (): Node => {
    const x = l[i++]; if (!x) throw new Error("สูตรยังไม่จบ");
    if (x.t === "num") return { k: "n", v: Number(x.s) }; if (x.t === "ref") return { k: "r", s: x.s };
    if (x.t === "fn") { need("("); const a = [cmp()]; while (at(",")) { i++; a.push(cmp()); } need(")"); const n = a.length; if (x.s === "IF" ? n !== 3 : x.s === "ABS" ? n !== 1 : x.s === "ROUND" ? n > 2 : false) throw new Error(`${x.s} ใส่ค่าไม่ครบหรือเกิน`); return { k: "f", s: x.s, a }; }
    if (x.s === "(") { const a = cmp(); need(")"); return a; } throw new Error(`สูตรวาง “${x.s}” ผิดที่`);
  };
  const root = cmp(); if (i < l.length) throw new Error(l[i].s === ")" ? "วงเล็บไม่ครบคู่" : `ขาดเครื่องหมายก่อน “${l[i].t === "ref" ? "ช่องถัดไป" : l[i].s}”`);
  return root;
}
export const refsOf = (src: string) => tokens(src).filter((x) => x.t === "ref").map((x) => x.s);
const fin = (n: number): Num => (Number.isFinite(n) ? n : null);
function run(n: Node, get: (s: string) => Num): Num {
  if (n.k === "n") return n.v; if (n.k === "r") return get(n.s);
  if (n.k === "u" || n.k === "p") { const a = run(n.a, get); return a === null ? null : n.k === "u" ? -a : a / 100; }
  if (n.k === "b") { const a = run(n.a, get), b = run(n.b, get); if (a === null || b === null) return null; const o = n.o; return fin(o === "+" ? a + b : o === "-" ? a - b : o === "*" ? a * b : o === "/" ? a / b : Number(o === ">" ? a > b : o === "<" ? a < b : o === ">=" ? a >= b : o === "<=" ? a <= b : o === "=" ? a === b : a !== b)); }
  const v = n.a.map((x) => run(x, get)); if (n.s === "IF") return v[0] === null ? null : v[0] ? v[1] : v[2];
  if (v.some((x) => x === null)) return null; const a = v as number[], sum = a.reduce((p, x) => p + x, 0), k = 10 ** Math.max(0, Math.min(6, Math.round(a[1] ?? 0)));
  return fin(n.s === "MIN" ? Math.min(...a) : n.s === "MAX" ? Math.max(...a) : n.s === "SUM" ? sum : n.s === "AVG" ? sum / a.length : n.s === "ABS" ? Math.abs(a[0]) : Math.round(a[0] * k) / k);
}

/** metrics = ตัวเลขจากระบบ (เปอร์เซ็นต์เก็บเป็น 0–100 เหมือนที่ระบบเติมในฟอร์ม) · ไม่มีสิทธิ์/ไม่มีข้อมูล = null */
export type CalcBase = { day: string; metrics: Record<string, Num> };
export type Computed = { /** ค่าที่แสดงและเก็บ: auto หน่วยเดิม · fixed ตามที่ตั้ง · calc ตัวเลขจริง (เปอร์เซ็นต์ = เศษส่วน) */ out: Record<string, number | string | null>; metric: (m: string) => Num; num: (id: string) => Num; /** สูตรอ้างวนกันเอง */ loop: boolean };
const r6 = (n: Num) => (n === null ? null : Math.round(n * 1e6) / 1e6);
export function compute(fields: FormField[], answers: Answers, base: CalcBase): Computed {
  const by = new Map(fields.map((f) => [f.id, f])), over = new Map<string, FormField>(); for (const f of fields) if (f.cell) over.set(CELL_METRIC[f.cell], f);
  const memo = new Map<string, Num>(), busy = new Set<string>(); let loop = false;
  const once = (k: string, f: () => Num): Num => { if (memo.has(k)) return memo.get(k)!; if (busy.has(k)) { loop = true; return null; } busy.add(k); const v = f(); busy.delete(k); memo.set(k, v); return v; };
  const d = Number(base.day.slice(8, 10)), dim = daysInMonth(base.day), raw = (m: string): Num => { const v = base.metrics[m]; return v === null || v === undefined || !Number.isFinite(v) ? null : PCT_METRICS.includes(m) ? v / 100 : v; };
  const op = (f: (...a: number[]) => number, ...a: Num[]): Num => (a.some((x) => x === null) ? null : fin(f(...(a as number[])))), div = (a: number, b: number) => a / b, walk = fields.find((f) => f.slot === "walkins");
  const natural = (m: string): Num => once(`n:${m}`, () => {
    if (!over.size) return raw(m);
    const before = () => (over.has("mtd") ? op((a, b) => a - b, metric("mtd"), metric("sales")) : op((a, b) => a - b, raw("mtd"), raw("sales")));
    switch (m) {
      case "sales": return over.has("walkin_sales") || over.has("col_sales") ? op((a, b) => a + b, metric("walkin_sales"), metric("col_sales")) : raw(m);
      case "mtd": return op((a, b) => a + b, before(), metric("sales"));
      case "mtd_ach": return op(div, metric("mtd"), metric("target")); case "mtd_gap": return op((a, b) => a - b, metric("target"), metric("mtd"));
      case "avg": return op((a) => a / d, metric("mtd")); case "forecast": return op((a) => a * dim, metric("avg")); case "forecast_ach": return op(div, metric("forecast"), metric("target"));
      case "today_target": return op((t, b) => Math.max(0, (t - b) / Math.max(1, dim - d)), metric("target"), before());
      case "today_ach": return op(div, metric("sales"), metric("today_target")); case "today_gap": return op((a, b) => a - b, metric("today_target"), metric("sales"));
      case "rate": return walk || over.has("bills") ? convRate(walk ? num(walk.id) : raw("visits"), metric("bills")) : raw(m);
      default: return raw(m);
    }
  });
  const metric = (m: string): Num => { if (m === "day") return d; if (m === "days") return dim; if (m === "days_left") return dim - d; const f = over.get(m); return f ? num(f.id) : natural(m); };
  const num = (id: string): Num => { const f = by.get(id); if (!f) return null; return once(`f:${id}`, () => {
    if (f.type === "auto") return metric(f.metric!);
    if (f.type === "calc") { try { return run(parseFormula(f.formula ?? ""), (s) => (s[0] !== "@" ? num(s) : f.cell && CELL_METRIC[f.cell] === s.slice(1) ? natural(s.slice(1)) : metric(s.slice(1)))); } catch { return null; } }
    const v = f.type === "fixed" ? f.value : f.type === "number" || f.type === "score" ? (visible(f, answers) ? answers[id]?.v : null) : null;
    if (v === null || v === undefined || v === "" || (f.type === "fixed" && f.words)) return null; const n = Number(v); return Number.isFinite(n) ? (f.pct ? n / 100 : n) : null;
  }); };
  const out: Computed["out"] = {};
  for (const f of fields) { if (f.type === "auto") { const v = num(f.id); out[f.id] = v === null ? null : PCT_METRICS.includes(f.metric ?? "") ? Math.round(v * 10000) / 100 : v; } else if (f.type === "calc") out[f.id] = r6(num(f.id)); else if (f.type === "fixed") out[f.id] = f.value ?? null; }
  return { out, metric, num, get loop() { return loop; } };
}
/** ยอดของใบรายงานหลังใช้ช่องที่หัวหน้าเปลี่ยนที่มา (ค่าว่าง = ขีด) */
export function mathFrom(c: Computed): DayMath {
  const g = (m: string) => c.metric(m) as number;
  return { target: g("target"), mtd: g("mtd"), ach: g("mtd_ach"), gap: g("mtd_gap"), avg: g("avg"), forecast: g("forecast"), forecastAch: g("forecast_ach"), todayTarget: g("today_target"), today: g("sales"), walkin: g("walkin_sales"), col: g("col_sales"), todayAch: g("today_ach"), todayGap: g("today_gap") };
}
/** ข้อที่เปิดเผยยอดขาย (ตรงหรือผ่านสูตร): คนไม่มีสิทธิ์ยอดขายต้องไม่เห็น */
export function moneyFields(fields: FormField[]): Set<string> {
  const by = new Map(fields.map((f) => [f.id, f])), memo = new Map<string, boolean>(), free = ["visits", ...DAY_REFS] as string[];
  const hit = (f: FormField): boolean => { if (memo.has(f.id)) return memo.get(f.id)!; memo.set(f.id, false); let v = f.type === "auto" && f.metric !== "visits"; if (f.type === "calc") try { v = refsOf(f.formula ?? "").some((s) => (s[0] === "@" ? !free.includes(s.slice(1)) : !!by.get(s) && hit(by.get(s)!))); } catch { v = false; } memo.set(f.id, v); return v; };
  return new Set(fields.filter(hit).map((f) => f.id));
}
/** ฟอร์มนี้ต้องใช้ตัวเลขจากระบบไหม */
export const needsMetrics = (fields: FormField[]) => fields.some((f) => f.type === "auto" || !!f.cell || (f.type === "calc" && /\{@/.test(f.formula ?? "")));
/** ค่าที่หัวหน้าตั้งไว้ของสาขานี้ และเอาค่าของสาขาอื่นออก (พนักงานไม่ต้องเห็น) */
export const forBranch = (fields: FormField[], branch: string | null): FormField[] => fields.map((f) => { if (f.type !== "fixed" || !f.values) return f; const { values, ...x } = f, v = branch ? values[branch] : undefined; return v === undefined ? x : { ...x, value: v }; });
/** ข้อที่หัวหน้าต้องตั้งค่าแต่ยังว่าง */
export const unset = (f: FormField) => f.type === "fixed" && (f.value === undefined || f.value === "") && !Object.keys(f.values ?? {}).length;

/** ตรวจสูตรทั้งฟอร์ม (โยนข้อความผิดพลาด) */
export function checkFormulas(fields: FormField[], metrics: readonly string[]) {
  const by = new Map(fields.map((f) => [f.id, f]));
  for (const [i, f] of fields.entries()) {
    if (f.type !== "calc") continue; const who = `ข้อ ${i + 1} “${f.label}”`;
    try {
      parseFormula(f.formula ?? "");
      for (const s of refsOf(f.formula ?? "")) {
        if (s[0] === "@") { if (!metrics.includes(s.slice(1)) && !(DAY_REFS as readonly string[]).includes(s.slice(1))) throw new Error("ใช้ตัวเลขจากระบบที่ไม่มีอยู่"); continue; }
        const x = by.get(s); if (!x) throw new Error("สูตรอ้างถึงข้อที่ถูกลบไปแล้ว"); if (!["number", "score", "fixed", "calc", "auto"].includes(x.type) || x.words) throw new Error(`สูตรใช้ “${x.label}” ไม่ได้ เพราะไม่ใช่ตัวเลข`);
      }
    } catch (e) { throw new Error(`${who}: ${(e as Error).message}`); }
  }
  // ใส่ 1 ทุกช่องแล้วลองคิด เพื่อหาสูตรที่อ้างวนกันเอง (รวมผ่านช่องในใบรายงาน)
  const c = compute(fields.map((f) => (f.type === "fixed" ? { ...f, words: undefined, value: 1 } : f)), Object.fromEntries(fields.map((f) => [f.id, { v: 1 }])), { day: "2026-01-15", metrics: Object.fromEntries(metrics.map((m) => [m, 1])) });
  for (const f of fields) if (f.type === "calc") c.num(f.id); for (const m of metrics) c.metric(m);
  if (c.loop) throw new Error("สูตรอ้างถึงกันเป็นวงกลม เช่น ช่อง ก คิดจาก ข และ ข คิดจาก ก แก้สูตรใดสูตรหนึ่ง");
}
