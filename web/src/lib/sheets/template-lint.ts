// =====================================================================
// ชีตแม่แบบ — ตรวจหาค่าที่ "น่าจะพิมพ์ผิด" แบบกฎ (ก่อน AI) + เสนอคำแก้กดเดียว (ไม่แก้เองอัตโนมัติ)
//   รวมผลตัวตรวจแม่แบบเดิม (validateAgainstTemplate: ชนิด/ช่องบังคับ/ซ้ำ/กฎแถว) แล้วเพิ่มการตรวจเชิงความหมาย:
//   SKU: ไม่พบ → เสนอใกล้สุด (ระยะแก้คำ · ขาดขีด/ศูนย์นำหน้า · O↔0 I↔1 · ตัวพิมพ์ · แป้นไทย↔อังกฤษ "ฟหกด"→"asdf" · บาร์โค้ด · ชื่อสินค้า)
//        ชื่อสินค้าไม่ตรง SKU · SKU ซ้ำค่าขัดกัน
//   วันที่: สิ้นสุดก่อนเริ่ม · ย้อนหลัง · สับสน พ.ศ./ค.ศ. (2569/2026 → ปี 1483) · วัน/เดือนสลับ (03/12 เมื่อแถวอื่นบอกว่าเป็น ด/ว)
//        ช่วงยาวผิดปกติ (>1 ปี) · ทับโปรเดิมของ SKU/สาขาเดียวกัน
//   ราคา: ศูนย์เกิน/ขาด/จุดทศนิยมเลื่อน (1990/19900/199.0) · ต่ำกว่าทุน · ราคาพิเศษ ≥ ราคาหลัก · ลด >90% · % กับบาทสับสน ("15" น่าจะ 15%)
//        ปัดเศษเปลี่ยนค่ามาก · สาขาสะกดผิด → สาขาใกล้สุด · ประเภทราคา/บทบาท ไม่อยู่ในรายการ → ตัวเลือกใกล้สุด
//        คั่นหลักพัน/ช่องว่างเกิน/ตัวเลขเต็มความกว้าง/เลขไทย (๑๒๓) → แปลงให้
//   แคมเปญ: ของแถมไม่มีสินค้าหลัก · จำนวนแถม 0 · SKU เดียวกันเป็นทั้งหลักและของแถม · ชื่อกลุ่มคล้ายกัน
//   ต้นทุน: ต้นทุนใหม่ 0 · กระโดด >50% · นับสต๊อก: ติดลบ · ทศนิยม · จำนวน SN ≠ จำนวนนับ · SN ซ้ำ
//   ใช้ที่เซิร์ฟเวอร์ (พรีวิว + แผง "ปัญหา" ในตัวแก้ — ข้อมูลสินค้าตามสิทธิ์ผู้ใช้) และในสคริปต์ทดสอบ (ชุดคำผิด ≥ 40 แบบ)
// =====================================================================
import { addr, dateFromSerial, parseAddr, serialFromDate, type Cell, type Workbook } from "./model";
import type { Op } from "./collab-ops";
import { colOpts, templateColumnMap, templateRecords, validateAgainstTemplate, type SheetTemplate, type T3, type TemplateBinding, type TplCol, type TplRecord } from "./templates";
import { normText } from "./typed";
import { parseDateCell, parsePriceType, parsePriceValue, parseRounding, type BranchLite } from "../pricing/import-parse";
import { ruleValue, type PriceMode, type Rounding } from "../pricing/rules";
import { analyzeCommission, type CommissionCtx } from "../commission/sheet";

export type LintProduct = { id: string; sku: string; name_th: string; price: number | null; cost?: number | null; brand_id?: string | null; category_id?: string | null; is_active?: boolean; track_serial?: boolean | null };
export type LintRule = { name: string; scope: string; product_ids: string[]; brand_id: string | null; category_id: string | null; branch_ids: string[]; starts_at: string; ends_at: string; status?: string };
export type LintCtx = {
  /** วันนี้ (เวลาไทย) YYYY-MM-DD */
  today: string;
  products: LintProduct[];
  /** บาร์โค้ด → product id */
  barcodes?: Map<string, string>;
  /** สาขาที่ผู้ใช้ตั้งราคาได้ · สาขาที่มีจริงแต่อยู่นอกสิทธิ์ */
  branches?: BranchLite[]; branchesOutside?: BranchLite[];
  rules?: LintRule[];
  brands?: string[]; categories?: string[]; promoNames?: string[];
  /** ดูต้นทุนของแบรนด์นี้ได้ไหม (ไม่ส่ง = ไม่ตรวจต้นทุน) */
  costOk?: (brand: string | null) => boolean;
  /** ปีในช่องวันที่ที่เสนอแก้แสดงแบบ พ.ศ. */
  be?: boolean;
  maxIssues?: number;
  /** แม่แบบค่าคอม: แบรนด์/หมวด/สินค้า/สาขา/คน/แผนในระบบ ตามสิทธิ์ (lib/server/commission) */
  commission?: CommissionCtx;
};
export type LintFix = { label: T3; set: Record<string, Cell | null> };
export type LintLevel = "error" | "warn" | "info";
export type LintIssue = { cell: string; r: number; col: string | null; level: LintLevel; code: string; msg: T3; fixes?: LintFix[]; src: "tpl" | "lint"; /** แม่แบบหลายชีต: ชีตของปัญหา (ไม่มี = ชีตหลัก) */ sheet?: string };
export type LintResult = { issues: LintIssue[]; counts: Record<LintLevel, number>; rows: number };

const L3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const fmtN = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US");

// ───────────────────────── ตัวช่วยข้อความ ─────────────────────────
/** แป้นพิมพ์ไทย (เกษมณี) → ปุ่มอังกฤษ — พิมพ์ SKU ตอนลืมสลับภาษา ("ฟหกด" → "asdf") */
const TH_KEYS: Record<string, string> = {
  "ๅ": "1", "/": "2", "-": "3", "ภ": "4", "ถ": "5", "ุ": "6", "ึ": "7", "ค": "8", "ต": "9", "จ": "0", "ข": "-", "ช": "=",
  "ๆ": "q", "ไ": "w", "ำ": "e", "พ": "r", "ะ": "t", "ั": "y", "ี": "u", "ร": "i", "น": "o", "ย": "p", "บ": "[", "ล": "]", "ฃ": "\\",
  "ฟ": "a", "ห": "s", "ก": "d", "ด": "f", "เ": "g", "้": "h", "่": "j", "า": "k", "ส": "l", "ว": ";", "ง": "'",
  "ผ": "z", "ป": "x", "แ": "c", "อ": "v", "ิ": "b", "ื": "n", "ท": "m", "ม": ",", "ใ": ".", "ฝ": "/",
  "๐": "Q", "ฎ": "E", "ฑ": "R", "ธ": "T", "ํ": "Y", "๊": "U", "ณ": "I", "ฯ": "O", "ญ": "P", "ฐ": "{", "ฅ": "|",
  "ฤ": "A", "ฆ": "S", "ฏ": "D", "โ": "F", "ฌ": "G", "็": "H", "๋": "J", "ษ": "K", "ศ": "L", "ซ": ":",
  "ฉ": "C", "ฮ": "V", "ฺ": "B", "์": "N", "ฒ": "<", "ฬ": ">", "ฦ": "?",
};
const HAS_THAI = /[ก-๏]/;
export const thaiLayoutToEn = (s: string) => (HAS_THAI.test(s) ? [...s].map((ch) => TH_KEYS[ch] ?? ch).join("") : s);
const up = (s: string) => normText(s).trim().replace(/\s+/g, " ").toUpperCase();
const loose = (s: string) => up(s).replace(/[\s\-_./]/g, "");
const conf = (s: string) => s.replace(/O/g, "0").replace(/[IL]/g, "1");
const noLeadZero = (s: string) => s.replace(/(^|[^0-9])0+(?=\d)/g, "$1");
const normName = (s: string) => normText(s).toLowerCase().replace(/[\s()[\]{}"'“”‘’.,:;/\\|_\-–—+*#!?]/g, "");
function bigrams(s: string) { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) ?? 0) + 1); } return m; }
/** ความคล้ายของชื่อ 0–1 (Dice ของคู่ตัวอักษร) */
export function nameSim(a: string, b: string): number {
  const x = normName(a), y = normName(b);
  if (!x || !y) return 0; if (x === y || x.includes(y) || y.includes(x)) return 1;
  const A = bigrams(x), B = bigrams(y); let inter = 0;
  for (const [g, n] of A) inter += Math.min(n, B.get(g) ?? 0);
  return (2 * inter) / Math.max(1, x.length - 1 + y.length - 1);
}
/** ระยะแก้คำ (Damerau–Levenshtein แบบสลับติดกัน) หยุดเมื่อเกิน max */
export function editDist(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length; let p2: number[] = [], p = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const c = [i]; let best = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < best) best = v;
    }
    if (best > max) return max + 1;
    p2 = p; p = c;
  }
  return p[m];
}
/** ตัวเลขจากช่อง: ตัวเลขจริง / ข้อความที่แปลงได้หลังทำความสะอาด (เลขไทย · เต็มความกว้าง · คั่นหลักพัน · ฿ · บาท · .-) */
function numOf(c: Cell | undefined): { n: number | null; raw: unknown; cleaned: boolean; plain: boolean } {
  const v = c?.v;
  if (typeof v === "number") return { n: Number.isFinite(v) ? v : null, raw: v, cleaned: false, plain: true };
  if (typeof v !== "string" || !v.trim()) return { n: null, raw: v, cleaned: false, plain: false };
  const plain = Number(v.trim());
  if (/^[-+]?\d+(\.\d+)?$/.test(v.trim()) && Number.isFinite(plain)) return { n: plain, raw: v, cleaned: false, plain: true };
  const s = normText(v).replace(/(บาท|baht|thb|฿|\.-$|,-$)/gi, "").replace(/[,\s]/g, "");
  const n = /^[-+]?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  return { n: Number.isFinite(n) ? n : null, raw: v, cleaned: true, plain: false };
}
const typoRatio = (a: number, b: number) => { if (!(a > 0 && b > 0)) return 0; const q = b / a; for (const k of [10, 100]) { if (q >= k * 0.7 && q <= k * 1.3) return k; if (q <= 1 / (k * 0.7) && q >= 1 / (k * 1.3)) return 1 / k; } return 0; };

// ───────────────────────── ดัชนีสินค้า ─────────────────────────
type Idx = { bySku: Map<string, LintProduct>; byLoose: Map<string, LintProduct[]>; byConf: Map<string, LintProduct[]>; byNz: Map<string, LintProduct[]>; byName: Map<string, LintProduct[]>; keys: { k: string; p: LintProduct }[]; byId: Map<string, LintProduct> };
const IDX = new WeakMap<LintProduct[], Idx>();
function indexOf(products: LintProduct[]): Idx {
  const hit = IDX.get(products); if (hit) return hit;
  const add = (m: Map<string, LintProduct[]>, k: string, p: LintProduct) => { if (!k) return; const a = m.get(k); if (a) { if (!a.includes(p)) a.push(p); } else m.set(k, [p]); };
  const ix: Idx = { bySku: new Map(), byLoose: new Map(), byConf: new Map(), byNz: new Map(), byName: new Map(), keys: [], byId: new Map() };
  for (const p of products) {
    const k = loose(p.sku);
    ix.bySku.set(up(p.sku), p); ix.byId.set(p.id, p);
    add(ix.byLoose, k, p); add(ix.byConf, conf(k), p); add(ix.byNz, noLeadZero(conf(k)), p); add(ix.byName, normName(p.name_th), p);
    ix.keys.push({ k, p });
  }
  IDX.set(products, ix); return ix;
}
type Cand = { p: LintProduct; why: T3; d: number };
/** หา SKU: ตรง (ไม่สนตัวพิมพ์/ช่องว่างซ้ำ) หรือรายการที่น่าจะหมายถึง */
export function findSku(raw: string, ctx: Pick<LintCtx, "products" | "barcodes">): { p?: LintProduct; loose?: LintProduct; cands: Cand[] } {
  const ix = indexOf(ctx.products);
  const exact = ix.bySku.get(up(raw));
  if (exact) return { p: exact, cands: [] };
  const out: Cand[] = [];
  const push = (ps: LintProduct[] | undefined, why: T3, d: number) => { for (const p of ps ?? []) if (!out.some((x) => x.p.id === p.id)) out.push({ p, why, d }); };
  const n = normText(raw).trim();
  const ly = thaiLayoutToEn(raw.trim());
  // ตัวจับคู่หน้านำเข้าราคาก็จับแบบไม่สนขีด/จุด/ช่องว่าง (ตัวเดียว) → ถือว่า "จับคู่ได้แต่ควรแก้ให้ตรง"
  const lo = ix.byLoose.get(loose(raw));
  if (lo?.length === 1 && n === raw.trim()) return { loose: lo[0], cands: [{ p: lo[0], why: L3("ขีด/ช่องว่างต่างกัน", "separator differs", "分隔符不同"), d: 0 }] };
  if (n !== raw.trim()) push(ix.bySku.has(up(n)) ? [ix.bySku.get(up(n))!] : ix.byLoose.get(loose(n)), L3("ตัวเลขไทย/เต็มความกว้าง", "Thai/full-width digits", "泰文/全角数字"), 0);
  if (ly !== raw.trim()) push(ix.bySku.has(up(ly)) ? [ix.bySku.get(up(ly))!] : ix.byLoose.get(loose(ly)), L3("พิมพ์ตอนแป้นเป็นภาษาไทย", "typed with the Thai keyboard layout", "泰文键盘输入"), 0);
  const k = loose(n);
  push(ix.byLoose.get(k), L3("ขีด/ช่องว่างต่างกัน", "separator differs", "分隔符不同"), 0);
  push(ix.byConf.get(conf(k)), L3("O/0 หรือ I/1 สลับกัน", "O/0 or I/1 mix-up", "O/0 或 I/1 混淆"), 1);
  push(ix.byNz.get(noLeadZero(conf(k))), L3("ศูนย์นำหน้าขาด/เกิน", "missing/extra leading zero", "前导零缺失/多余"), 1);
  if (ctx.barcodes && /^\d{6,}$/.test(k)) { const id = ctx.barcodes.get(k); if (id && ix.byId.has(id)) push([ix.byId.get(id)!], L3("เป็นบาร์โค้ด", "this is a barcode", "这是条码"), 0); }
  push(ix.byName.get(normName(n)), L3("เป็นชื่อสินค้า", "this is the product name", "这是商品名称"), 0);
  if (out.length < 3 && k.length >= 3) {
    const max = k.length >= 8 ? 2 : 1;
    const fz: Cand[] = [];
    for (const { k: k2, p } of ix.keys) { if (Math.abs(k2.length - k.length) > max) continue; const d = editDist(k, k2, max); if (d <= max) fz.push({ p, why: L3(`สะกดต่าง ${d} ตัว`, `${d} character(s) off`, `相差 ${d} 个字符`), d: 1 + d }); }
    fz.sort((a, z) => a.d - z.d || a.p.sku.localeCompare(z.p.sku));
    for (const c of fz) { if (out.length >= 3) break; if (!out.some((x) => x.p.id === c.p.id)) out.push(c); }
  }
  return { cands: out.sort((a, z) => a.d - z.d).slice(0, 3) };
}

// ───────────────────────── วันที่ ─────────────────────────
type DateRead = { iso: string | null; y: number; m: number; d: number; text: string | null; parts: [number, number, number] | null; bad: boolean };
function readDate(c: Cell | undefined): DateRead | null {
  const v = c?.v;
  if (v == null || v === "") return null;
  if (typeof v === "number") {
    const dt = dateFromSerial(v); const y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    return { iso: Number.isFinite(y) ? `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null, y, m, d, text: null, parts: null, bad: !(v > 20000 && v < 80000) };
  }
  const s = normText(String(v)).trim();
  const pm = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  const parts: [number, number, number] | null = pm ? [+pm[1], +pm[2], +pm[3]] : null;
  const iso = parseDateCell(s);
  if (typeof iso === "string") { const [y, m, d] = iso.split("-").map(Number); return { iso, y, m, d, text: String(v), parts, bad: s !== String(v).trim() }; }
  return { iso: null, y: NaN, m: NaN, d: NaN, text: String(v), parts, bad: true };
}
const ymd = (y: number, m: number, d: number) => { const dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null; };
const fixYear = (y: number) => (y < 100 ? (y >= 50 ? 2500 + y - 543 : 2000 + y) : y > 2400 ? y - 543 : y);
const dayN = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const thDate = (iso: string, be = true) => { const [y, m, d] = iso.split("-").map(Number); return `${d}/${m}/${be ? y + 543 : y}`; };

// ───────────────────────── ตรวจทั้งชีต ─────────────────────────
export function lintTemplate(wb: Workbook, t: SheetTemplate, b: TemplateBinding, ctx: LintCtx): LintResult {
  if (t.id === "commission") return lintCommission(wb, t, b, ctx);
  const max = ctx.maxIssues ?? 3000;
  const sh = wb.sheets.find((s) => s.name === b.sheet);
  const base = validateAgainstTemplate(wb, t, b, { maxIssues: max });
  const out: LintIssue[] = base.issues.map((i) => ({ cell: i.cell, r: i.row, col: i.col, level: i.level === "warn" ? "warn" : "error", code: `tpl:${i.code}`, msg: i.msg, src: "tpl" }));
  if (!sh) return finish(out, base.rows);
  const cm = templateColumnMap(t);
  const has = (k: string) => cm[k] != null;
  const be = ctx.be !== false;
  const A = (r: number, k: string) => addr(r, cm[k]);
  const cellOf = (r: number, k: string) => (has(k) ? sh.cells[A(r, k)] : undefined);
  const keep = (old: Cell | undefined, v: Cell["v"], extra: Partial<Cell> = {}): Cell => ({ v, ...(old?.st ? { st: old.st } : {}), ...extra });
  const dateCell = (old: Cell | undefined, iso: string): Cell => { const [y, m, d] = iso.split("-").map(Number); return keep(old, serialFromDate(new Date(Date.UTC(y, m - 1, d))), { fmt: "date", nf: be ? "dd/mm/bbbb" : "dd/mm/yyyy" }); };
  const lint: LintIssue[] = [];
  /** replaces = รหัสของตัวตรวจเดิมในช่องเดียวกันที่ข้อนี้อธิบายละเอียดกว่า (ซ่อนตัวเดิม) */
  const replaced = new Set<string>();
  const push = (r: number, k: string | null, level: LintLevel, code: string, msg: T3, fixes?: LintFix[], replaces?: string[]) => {
    const cell = k && has(k) ? A(r, k) : addr(r, 0);
    lint.push({ cell, r, col: k, level, code, msg, src: "lint", ...(fixes?.length ? { fixes } : {}) });
    for (const x of replaces ?? []) replaced.add(`${x}|${x.startsWith("tpl:rule:") ? addr(r, 0) : cell}`);
  };
  const recs = templateRecords(wb, t, b);
  const ix = indexOf(ctx.products);
  const today = ctx.today;
  const prodOf = new Map<number, LintProduct>();

  // ── SKU + ชื่อสินค้า ──
  const skuCol = t.columns.find((c) => c.key === t.keyCol)!;
  for (const x of recs) {
    const c = x.raw[t.keyCol]; const raw = c?.v == null ? "" : String(c.v);
    if (!raw.trim()) continue;
    const f = findSku(raw, ctx);
    const nameFix = (p: LintProduct): Record<string, Cell | null> => (has("name") ? { [A(x.r, "name")]: keep(cellOf(x.r, "name"), p.name_th, { st: { ...(cellOf(x.r, "name")?.st ?? {}), fc: "#6b7280" } }) } : {});
    const skuFix = (p: LintProduct, why?: T3): LintFix => ({ label: L3(`ใช้ ${p.sku} — ${p.name_th.slice(0, 40)}${why ? ` (${why.th})` : ""}`, `Use ${p.sku} — ${p.name_th.slice(0, 40)}${why ? ` (${why.en})` : ""}`, `改为 ${p.sku} — ${p.name_th.slice(0, 40)}${why ? `（${why.zh}）` : ""}`), set: { [A(x.r, t.keyCol)]: keep(c, p.sku), ...nameFix(p) } });
    if (f.p) {
      prodOf.set(x.r, f.p);
      if (normText(raw).trim() !== raw.trim()) push(x.r, t.keyCol, "error", "sku_normalize", L3(`SKU "${raw}" มีตัวอักษรเต็มความกว้าง/เลขไทย — หน้านำเข้าจะหาไม่เจอ ควรเป็น ${f.p.sku}`, `SKU "${raw}" has full-width/Thai characters — the import won't match it; should be ${f.p.sku}`, `SKU 含全角/泰文字符 — 应为 ${f.p.sku}`), [skuFix(f.p)]);
      else if (raw !== raw.trim() || /\s{2,}/.test(raw)) push(x.r, t.keyCol, "info", "sku_spaces", L3("SKU มีช่องว่างเกิน — ระบบตัดให้เอง กดแก้ให้สะอาดได้", "SKU has extra spaces — trimmed automatically", "SKU 有多余空格"), [skuFix(f.p)]);
    } else if (f.loose) {
      prodOf.set(x.r, f.loose);
      push(x.r, t.keyCol, "warn", "sku_loose", L3(`SKU "${raw}" สะกดไม่ตรงทุกตัว (ระบบจะจับคู่เป็น ${f.loose.sku}) — แก้ให้ตรง`, `SKU "${raw}" isn't exact (matches ${f.loose.sku}) — fix it`, `SKU "${raw}" 不完全一致（匹配 ${f.loose.sku}）`), [skuFix(f.loose)], ["tpl:sku_unknown"]);
    } else {
      const sg = f.cands;
      push(x.r, t.keyCol, "error", "sku_unknown", sg.length
        ? L3(`ไม่พบ SKU "${raw}" — หมายถึง ${sg.map((s) => `${s.p.sku} (${s.why.th})`).join(" / ")} ไหม?`, `SKU "${raw}" not found — did you mean ${sg.map((s) => `${s.p.sku} (${s.why.en})`).join(" / ")}?`, `未找到 SKU "${raw}" — 是否指 ${sg.map((s) => `${s.p.sku}（${s.why.zh}）`).join(" / ")}？`)
        : L3(`ไม่พบ SKU "${raw}" ในสินค้าที่คุณเห็นได้`, `SKU "${raw}" not found in your catalog`, `在您可见的商品中找不到 SKU "${raw}"`), sg.map((s) => skuFix(s.p, s.why)), ["tpl:sku_unknown"]);
    }
    // ชื่อสินค้าไม่ตรง SKU (ระบบเติมให้ — ถ้าไม่ตรงแปลว่า SKU หรือชื่อถูกวางผิดแถว)
    const p = prodOf.get(x.r); const nm = cellOf(x.r, "name")?.v;
    if (p && typeof nm === "string" && nm.trim() && nameSim(nm, p.name_th) < 0.5) {
      const other = (ix.byName.get(normName(nm)) ?? []).filter((q) => q.id !== p.id);
      push(x.r, "name", "warn", "name_mismatch", L3(`ชื่อในชีต "${nm.slice(0, 40)}" ไม่ตรงกับ ${p.sku} (${p.name_th.slice(0, 40)})${other.length ? ` — ชื่อนี้คือ ${other[0].sku}` : ""}`, `Name "${nm.slice(0, 40)}" doesn't match ${p.sku} (${p.name_th.slice(0, 40)})${other.length ? ` — that name is ${other[0].sku}` : ""}`, `名称与 ${p.sku} 不符${other.length ? ` — 该名称属于 ${other[0].sku}` : ""}`),
        [{ label: L3(`ใช้ชื่อของ ${p.sku}`, `Use ${p.sku}'s name`, `使用 ${p.sku} 的名称`), set: nameFix(p) }, ...other.slice(0, 2).map((q) => ({ label: L3(`เปลี่ยน SKU เป็น ${q.sku} (ตรงกับชื่อ)`, `Change SKU to ${q.sku} (matches the name)`, `SKU 改为 ${q.sku}`), set: { [A(x.r, t.keyCol)]: keep(x.raw[t.keyCol], q.sku) } }))]);
    }
  }
  void skuCol;

  // ── ซ้ำ: ค่าขัดกัน ──
  const groups = new Map<string, TplRecord[]>();
  for (const x of recs) { const p = prodOf.get(x.r); const k = p ? p.id : String(x.raw[t.keyCol]?.v ?? "").trim().toUpperCase(); if (!k) continue; groups.set(k, [...(groups.get(k) ?? []), x]); }
  const editable = t.columns.filter((c) => !c.info && c.key !== t.keyCol).map((c) => c.key);
  const sig = (x: TplRecord, keys = editable) => keys.map((k) => JSON.stringify(x.rec[k] ?? null)).join("|");
  if (t.id !== "stock_count" && t.id !== "campaign_sku") for (const [, g] of groups) {
    if (g.length < 2) continue;
    const first = g[0];
    for (const x of g.slice(1)) {
      const same = sig(x) === sig(first);
      const clear: Record<string, Cell | null> = Object.fromEntries(t.columns.map((c) => [A(x.r, c.key), null]));
      push(x.r, t.keyCol, "error", same ? "dup_same" : "dup_conflict", same
        ? L3(`ซ้ำกับแถว ${first.r + 1} ค่าเหมือนกัน — ลบแถวนี้ได้`, `Same as row ${first.r + 1} — safe to clear`, `与第 ${first.r + 1} 行相同`)
        : L3(`SKU ซ้ำกับแถว ${first.r + 1} แต่ค่าไม่เหมือนกัน (${editable.filter((k) => JSON.stringify(x.rec[k] ?? null) !== JSON.stringify(first.rec[k] ?? null)).map((k) => t.columns.find((c) => c.key === k)!.th).join(", ")}) — ระบบใช้แถวแรกเท่านั้น`, `Duplicate of row ${first.r + 1} with different values — only the first row is used`, `与第 ${first.r + 1} 行重复且值不同 — 仅使用第一行`),
        [{ label: L3("ล้างแถวนี้ (ใช้แถวแรก)", "Clear this row (keep the first)", "清空此行（保留第一行）"), set: clear }], ["tpl:duplicate"]);
    }
  }

  // ── ตัวเลข/ข้อความที่ต้องทำความสะอาด (เลขไทย · เต็มความกว้าง · คั่นหลักพัน) ──
  for (const x of recs) for (const col of t.columns) {
    if (col.info || !["money", "int", "number"].includes(col.type)) continue;
    const c = cellOf(x.r, col.key); if (c == null || c.v == null || c.v === "") continue;
    const nv = numOf(c);
    if (nv.n != null && nv.cleaned) {
      const bad = !!x.errors[col.key];
      push(x.r, col.key, bad ? "error" : "info", "normalize", L3(`"${String(c.v)}" → ${fmtN(nv.n)} (แปลงเลขไทย/ตัวคั่น/ช่องว่างให้)`, `"${String(c.v)}" → ${fmtN(nv.n)} (normalised digits/separators)`, `"${String(c.v)}" → ${fmtN(nv.n)}（已规范数字）`),
        [{ label: L3(`แก้เป็น ${fmtN(nv.n)}`, `Change to ${fmtN(nv.n)}`, `改为 ${fmtN(nv.n)}`), set: { [A(x.r, col.key)]: keep(c, nv.n) } }], bad ? ["tpl:type"] : undefined);
    }
    // ติดลบ / ทศนิยมในคอลัมน์จำนวนเต็ม → เสนอค่าที่ใช้ได้
    if (nv.n != null && col.type === "int" && !Number.isInteger(nv.n)) push(x.r, col.key, "error", "decimal_unit", L3(`${col.th} เป็นหน่วยนับ — ใส่ทศนิยม ${nv.n} ไม่ได้`, `${col.en} is a unit count — ${nv.n} has decimals`, `${col.zh} 为整数单位`), [Math.round(nv.n), Math.floor(nv.n)].filter((v, i, a) => a.indexOf(v) === i && (col.min == null || v >= col.min)).map((v) => ({ label: L3(`แก้เป็น ${v}`, `Change to ${v}`, `改为 ${v}`), set: { [A(x.r, col.key)]: keep(c, v) } })), ["tpl:type"]);
    if (nv.n != null && nv.n < 0 && col.min != null && col.min >= 0) push(x.r, col.key, "error", "negative", L3(`${col.th} ติดลบไม่ได้ (${nv.n})`, `${col.en} can't be negative (${nv.n})`, `${col.zh} 不能为负`), [{ label: L3(`แก้เป็น ${Math.abs(nv.n)}`, `Change to ${Math.abs(nv.n)}`, `改为 ${Math.abs(nv.n)}`), set: { [A(x.r, col.key)]: keep(c, Math.abs(nv.n)) } }], ["tpl:type"]);
  }

  // ── ตัวเลือก (ประเภทราคา/ปัดเศษ/บทบาท) ไม่อยู่ในรายการ → ใกล้สุด ──
  for (const col of t.columns) {
    const opts = colOpts(col); if (!opts || col.info) continue;
    for (const x of recs) {
      if (!x.errors[col.key]) continue;
      const c = cellOf(x.r, col.key); const raw = normText(String(c?.v ?? "")).trim(); if (!raw) continue;
      const lang: keyof T3 = HAS_THAI.test(raw) ? "th" : /[一-鿿]/.test(raw) ? "zh" : "en";
      const guess = col.key === "type" ? parsePriceType(raw) : col.key === "rounding" ? parseRounding(raw) : null;
      const scored = opts.map((o) => ({ o, d: Math.min(...[o.v, o.th, o.en, o.zh].map((y) => editDist(raw.toLowerCase(), y.toLowerCase(), 6))) })).sort((a, z) => a.d - z.d);
      const picks = [...(guess && guess !== "other" ? opts.filter((o) => o.v === guess) : []), ...scored.filter((s) => s.d <= Math.max(2, Math.floor(raw.length / 3))).map((s) => s.o)].filter((o, i, a) => a.indexOf(o) === i).slice(0, 2);
      push(x.r, col.key, "error", "option_unknown", L3(`"${raw}" ไม่มีใน${col.th}${picks.length ? ` — ใกล้สุด: ${picks.map((o) => o.th).join(" / ")}` : ""}${col.key === "type" ? " (ถ้าไม่แก้ หน้านำเข้าจะนับเป็น \"ราคาพิเศษอื่น ๆ\")" : ""}`, `"${raw}" isn't a ${col.en} option${picks.length ? ` — closest: ${picks.map((o) => o.en).join(" / ")}` : ""}`, `"${raw}" 不是有效的${col.zh}${picks.length ? ` — 最接近：${picks.map((o) => o.zh).join(" / ")}` : ""}`),
        picks.map((o) => ({ label: L3(`ใช้ "${o.th}"`, `Use "${o.en}"`, `使用“${o.zh}”`), set: { [A(x.r, col.key)]: keep(c, o[lang]) } })), ["tpl:type"]);
    }
  }

  // ── รายตามแม่แบบ ──
  if (t.id === "price") lintPrice();
  if (t.id === "cost") lintCost();
  if (t.id === "stock_count") lintCount();
  if (t.id === "campaign_sku") lintCampaign();
  if (t.id === "product_bulk") lintBulk();
  return finish([...out.filter((i) => !replaced.has(`${i.code}|${i.cell}`)), ...lint], base.rows);

  // ═════════ ราคา ═════════
  function lintPrice() {
    // ตัวบ่งชี้รูปแบบวันที่ของทั้งคอลัมน์ (วัน/เดือน vs เดือน/วัน)
    const evidence = (k: string) => { let dm = 0, md = 0; for (const x of recs) { const d = readDate(cellOf(x.r, k)); if (d?.parts) { if (d.parts[0] > 12) dm++; if (d.parts[1] > 12) md++; } } return { dm, md }; };
    const ev = { start: evidence("start"), end: evidence("end") };
    const mdCols = ev.start.md + ev.end.md > ev.start.dm + ev.end.dm;
    const famRatio = new Map<string, { r: number; row: number }[]>();
    const promoVariants = new Map<string, Map<string, number[]>>();
    const branchesAll = [...(ctx.branches ?? []), ...(ctx.branchesOutside ?? [])];
    const bnorm = (s: string) => normText(s).toLowerCase().replace(/[\s[\]()_-]/g, "");
    for (const x of recs) {
      const p = prodOf.get(x.r);
      const list0 = p?.price != null ? Number(p.price) : null;
      // ราคาหลักใหม่
      const nlC = cellOf(x.r, "new_list"), nl = numOf(nlC).n;
      if (nl != null && nl > 0 && list0 && list0 > 0) {
        const k = typoRatio(list0, nl);
        if (k) { const fix = Math.round((nl / k) * 100) / 100; push(x.r, "new_list", "warn", "typo_digits", L3(`ราคาหลักใหม่ ${fmtN(nl)} ต่างจากเดิม ${fmtN(list0)} ราว ${k >= 1 ? k : `1/${Math.round(1 / k)}`} เท่า — ศูนย์เกิน/ขาด หรือจุดทศนิยมเลื่อน?`, `New list ${fmtN(nl)} is ~${k >= 1 ? k : `1/${Math.round(1 / k)}`}× the current ${fmtN(list0)} — extra/missing zero or decimal slip?`, `新标价 ${fmtN(nl)} 与原价 ${fmtN(list0)} 相差约 ${k >= 1 ? k : `1/${Math.round(1 / k)}`} 倍 — 多/少一个零？`), [{ label: L3(`แก้เป็น ${fmtN(fix)}`, `Change to ${fmtN(fix)}`, `改为 ${fmtN(fix)}`), set: { [A(x.r, "new_list")]: keep(nlC, fix) } }]); }
        else if (Math.abs(nl - list0) / list0 >= 0.5) push(x.r, "new_list", "warn", "big_change", L3(`ราคาหลักเปลี่ยน ${Math.round(((nl - list0) / list0) * 100)}% (${fmtN(list0)} → ${fmtN(nl)})`, `List price changes ${Math.round(((nl - list0) / list0) * 100)}%`, `标价变动 ${Math.round(((nl - list0) / list0) * 100)}%`));
        if (ctx.costOk?.(p!.brand_id ?? null) && p!.cost != null && Number(p!.cost) > 0 && nl / 1.07 < Number(p!.cost)) push(x.r, "new_list", "warn", "below_cost", L3("ราคาหลักใหม่ (ก่อน VAT) ต่ำกว่าต้นทุน", "New list price (ex VAT) is below cost", "新标价（不含税）低于成本"));
      }
      const listN = nl != null && nl > 0 ? nl : list0;
      // ราคาพิเศษ / ส่วนลด
      const spC = cellOf(x.r, "special"); let sp: { mode: PriceMode; value: number } | null = null;
      if (spC && spC.v != null && spC.v !== "") {
        const raw = spC.v;
        const p1 = parsePriceValue(raw);
        const nrm = typeof raw === "string" ? normText(raw).replace(/\s+/g, " ").trim() : raw;
        const p2 = typeof nrm === "string" && nrm !== raw ? parsePriceValue(nrm) : null;
        if (p1 && "error" in p1) {
          if (p2 && !("error" in p2)) { sp = p2; push(x.r, "special", "error", "normalize", L3(`อ่าน "${String(raw)}" ไม่ได้ — น่าจะเป็น "${nrm}"`, `Can't read "${String(raw)}" — probably "${nrm}"`, `无法读取 "${String(raw)}"`), [{ label: L3(`แก้เป็น ${nrm}`, `Change to ${nrm}`, `改为 ${nrm}`), set: { [A(x.r, "special")]: keep(spC, String(nrm)) } }], ["tpl:type"]); }
          else { const pm = /^(\d+(?:\.\d+)?)\s*%$/.exec(String(nrm)); const v = pm ? Number(pm[1]) : NaN; push(x.r, "special", "error", "pct_range", L3(`"${String(raw)}" ใช้ไม่ได้ — % ต้องอยู่ระหว่าง 0–100 · ลดบาทใส่ -100 · ตั้งราคาใส่ 1490`, `"${String(raw)}" is invalid — % must be 0–100 · baht off: -100 · price: 1490`, `"${String(raw)}" 无效`), v >= 100 && v / 10 < 100 ? [{ label: L3(`แก้เป็น ${v / 10}%`, `Change to ${v / 10}%`, `改为 ${v / 10}%`), set: { [A(x.r, "special")]: keep(spC, `${v / 10}%`) } }] : undefined, ["tpl:type"]); }
        } else if (p1) sp = p1;
      }
      if (sp && listN && listN > 0) {
        const fin = ruleValue(sp.mode, sp.value, listN, (readEnum("rounding", x) as Rounding | null) ?? "baht");
        const fixTo = (v: string, th: string, en: string): LintFix => ({ label: L3(`${th} (${v})`, `${en} (${v})`, `${en} (${v})`), set: { [A(x.r, "special")]: keep(spC, v) } });
        if (sp.mode === "price") {
          if (sp.value < 1) push(x.r, "special", "warn", "pct_or_amount", L3(`ราคาพิเศษ ${sp.value} ต่ำผิดปกติ — ตั้งใจลด ${Math.round(sp.value * 100)}% หรือไม่?`, `Special price ${sp.value} is tiny — meant ${Math.round(sp.value * 100)}% off?`, `特价 ${sp.value} 异常低`), [fixTo(`${Math.round(sp.value * 10000) / 100}%`, "ลดเป็น %", "Percent off")]);
          else if (sp.value < 100 && listN >= 300 && sp.value <= listN * 0.2) push(x.r, "special", "warn", "pct_or_amount", L3(`"${sp.value}" จะตั้งราคาขายเป็น ฿${fmtN(sp.value)} (ราคาหลัก ฿${fmtN(listN)}) — ตั้งใจลด ${sp.value}% หรือลด ${sp.value} บาท?`, `"${sp.value}" sets the price to ฿${fmtN(sp.value)} (list ฿${fmtN(listN)}) — meant ${sp.value}% or ฿${sp.value} off?`, `"${sp.value}" 将售价设为 ฿${fmtN(sp.value)} — 是否指 ${sp.value}% 或减 ${sp.value}？`), [fixTo(`${sp.value}%`, "ลดเป็น %", "Percent off"), fixTo(`-${sp.value}`, "ลดเป็นบาท", "Baht off")]);
          else { const k = typoRatio(listN, sp.value); if (k && sp.value > listN) { const v = Math.round((sp.value / k) * 100) / 100; push(x.r, "special", "warn", "typo_digits", L3(`ราคาพิเศษ ${fmtN(sp.value)} สูงกว่าราคาหลัก ${fmtN(listN)} ราว ${k} เท่า — ศูนย์เกิน?`, `Special ${fmtN(sp.value)} is ~${k}× the list ${fmtN(listN)} — extra zero?`, `特价约为标价的 ${k} 倍 — 多一个零？`), [fixTo(String(v), "แก้ราคา", "Fix price")]); }
            else if (k && sp.value < listN) { const v = Math.round((sp.value / k) * 100) / 100; push(x.r, "special", "warn", "typo_digits", L3(`ราคาพิเศษ ${fmtN(sp.value)} ต่ำกว่าราคาหลัก ${fmtN(listN)} ราว ${Math.round(1 / k)} เท่า — ศูนย์ขาด/จุดเลื่อน?`, `Special ${fmtN(sp.value)} is ~1/${Math.round(1 / k)} of the list ${fmtN(listN)} — missing zero?`, `特价约为标价的 1/${Math.round(1 / k)} — 少一个零？`), v < listN ? [fixTo(String(v), "แก้ราคา", "Fix price")] : undefined); }
            else if (sp.value >= listN) push(x.r, "special", "warn", "special_ge_list", L3(`ราคาพิเศษ ฿${fmtN(sp.value)} ไม่ต่ำกว่าราคาหลัก ฿${fmtN(listN)} — ไม่ใช่ราคาลด`, `Special ฿${fmtN(sp.value)} is not below the list ฿${fmtN(listN)}`, `特价不低于标价`)); }
        } else if (sp.mode === "amount" && sp.value >= listN) push(x.r, "special", "error", "amount_ge_list", L3(`ลด ${fmtN(sp.value)} บาท มากกว่า/เท่าราคาหลัก ฿${fmtN(listN)} — ราคาจะเป็น 0`, `฿${fmtN(sp.value)} off is ≥ the list ฿${fmtN(listN)}`, `减额不小于标价`), sp.value / 10 < listN ? [fixTo(`-${sp.value / 10}`, "ลดบาท", "Baht off")] : undefined);
        if (fin != null && listN > 0 && (listN - fin) / listN > 0.9) push(x.r, "special", "warn", "discount_huge", L3(`ลด ${Math.round(((listN - fin) / listN) * 100)}% (฿${fmtN(listN)} → ฿${fmtN(fin)}) — เกิน 90% ตรวจอีกครั้ง`, `${Math.round(((listN - fin) / listN) * 100)}% off — over 90%`, `折扣超过 90%`));
        if (fin != null && p && ctx.costOk?.(p.brand_id ?? null) && p.cost != null && Number(p.cost) > 0 && fin / 1.07 < Number(p.cost)) push(x.r, "special", "warn", "below_cost", L3(`ราคาหลังลด ฿${fmtN(fin)} (ก่อน VAT) ต่ำกว่าต้นทุน`, `Price after discount ฿${fmtN(fin)} (ex VAT) is below cost`, `折后价低于成本`));
        // ปัดเศษเปลี่ยนค่ามาก
        const rd = readEnum("rounding", x) as Rounding | null;
        if (sp.mode !== "price" && rd && rd !== "none" && fin != null) { const raw = sp.mode === "amount" ? listN - sp.value : listN * (1 - sp.value / 100); if (Math.abs(raw - fin) > Math.max(1, raw * 0.05)) push(x.r, "rounding", "warn", "rounding_big", L3(`ปัดเศษเปลี่ยนราคา ${fmtN(raw)} → ${fmtN(fin)} (${fmtN(fin - raw)})`, `Rounding changes ${fmtN(raw)} → ${fmtN(fin)}`, `取整改变 ${fmtN(raw)} → ${fmtN(fin)}`)); }
        if (sp.mode === "price" && rd && rd !== "baht" && cellOf(x.r, "rounding")?.v) push(x.r, "rounding", "info", "rounding_ignored", L3("ตั้งราคาตรง ๆ — การปัดเศษไม่มีผล", "Fixed price — rounding has no effect", "固定价 — 取整无效"));
        if (fin != null && p) { const fam = family(p.sku); famRatio.set(fam, [...(famRatio.get(fam) ?? []), { r: fin / listN, row: x.r }]); }
      }
      // วันที่
      const sC = cellOf(x.r, "start"), eC = cellOf(x.r, "end");
      const ds = readDate(sC), de = readDate(eC);
      const dateIssues = (d: DateRead | null, k: "start" | "end", c: Cell | undefined) => {
        if (!d) return null;
        let iso = d.iso;
        if (d.parts) {
          const [a, bb, yRaw] = d.parts; const y = fixYear(yRaw);
          const sw = ymd(y, a, bb);
          if (!iso && sw) { push(x.r, k, "error", "date_mmdd", L3(`"${d.text}" ไม่มีจริงแบบ วัน/เดือน — น่าจะเป็น เดือน/วัน = ${thDate(sw, be)}`, `"${d.text}" isn't a valid day/month — probably month/day = ${sw}`, `"${d.text}" 不是有效的 日/月 — 可能是 月/日`), [{ label: L3(`ใช้ ${thDate(sw, be)}`, `Use ${sw}`, `使用 ${sw}`), set: { [A(x.r, k)]: dateCell(c, sw) } }], ["tpl:type"]); return sw; }
          if (iso && sw && a !== bb && a <= 12 && bb <= 12 && mdCols) push(x.r, k, "warn", "date_ambiguous", L3(`"${d.text}" อ่านเป็น ${thDate(iso, be)} (วัน/เดือน) แต่แถวอื่นในคอลัมน์เขียนแบบ เดือน/วัน — หมายถึง ${thDate(sw, be)} ไหม?`, `"${d.text}" read as ${iso} (day/month) but other rows use month/day — meant ${sw}?`, `"${d.text}" 按 日/月 解读，但其他行为 月/日`), [{ label: L3(`ใช้ ${thDate(sw, be)}`, `Use ${sw}`, `使用 ${sw}`), set: { [A(x.r, k)]: dateCell(c, sw) } }]);
        }
        if (iso && d.text && d.bad && x.errors[k]) { push(x.r, k, "error", "normalize", L3(`"${d.text}" มีเลขไทย/ตัวอักษรเต็มความกว้าง — ระบบนำเข้าอ่านไม่ได้ ควรเป็น ${thDate(iso, be)}`, `"${d.text}" has Thai/full-width digits — should be ${iso}`, `"${d.text}" 含泰文/全角数字`), [{ label: L3(`ใช้ ${thDate(iso, be)}`, `Use ${iso}`, `使用 ${iso}`), set: { [A(x.r, k)]: dateCell(c, iso) } }], ["tpl:type"]); }
        if (!iso && d.text) { const n2 = parseDateCell(normText(d.text).replace(/\s+/g, " ")); if (typeof n2 === "string") { push(x.r, k, "error", "normalize", L3(`อ่านวันที่ "${d.text}" ไม่ได้ — น่าจะเป็น ${thDate(n2, be)}`, `Can't read "${d.text}" — probably ${n2}`, `无法读取日期`), [{ label: L3(`ใช้ ${thDate(n2, be)}`, `Use ${n2}`, `使用 ${n2}`), set: { [A(x.r, k)]: dateCell(c, n2) } }], ["tpl:type"]); return n2; } return null; }
        // ปี: พ.ศ./ค.ศ. สับสน
        const ty = Number(today.slice(0, 4));
        if (Number.isFinite(d.y) && (d.y < 2000 || d.y > 2400)) {
          // ปีที่ถูกน่าจะเป็น ±543 · ถ้ายังก่อนวันเริ่ม/วันนี้ ลองปีถัดไป (เช่น โปรข้ามปี ธ.ค. → ม.ค.)
          const floor = k === "end" && ds?.iso ? ds.iso : today; const base = d.y < 2000 ? d.y + 543 : d.y - 543;
          const f2 = [base, base + 1].map((yy) => ymd(yy, d.m, d.d)).find((z) => !!z && z >= floor) ?? ymd(base, d.m, d.d); const fy = Number(f2?.slice(0, 4) ?? base);
          push(x.r, k, "error", "year_be_ce", L3(`ปี ${d.y} (= พ.ศ. ${d.y + 543}) ผิดปกติ — สับสน พ.ศ./ค.ศ.? น่าจะเป็น ${f2 ? thDate(f2, be) : fy}`, `Year ${d.y} looks wrong — Buddhist/Christian era mix-up? Probably ${f2 ?? fy}`, `年份 ${d.y} 异常 — 佛历/公历混淆？`), f2 ? [{ label: L3(`ใช้ ${thDate(f2, be)}`, `Use ${f2}`, `使用 ${f2}`), set: { [A(x.r, k)]: dateCell(c, f2) } }] : undefined, ["tpl:type"]);
          return f2;
        }
        if (Number.isFinite(d.y) && d.y > ty + 1) { const f2 = [ty, ty + 1].map((yy) => ymd(yy, d.m, d.d)).find((z) => !!z && z >= today) ?? null; push(x.r, k, "warn", "year_far", L3(`ปี ${d.y + 543} (ค.ศ. ${d.y}) ไกลเกินไป — พิมพ์ปีผิดหรือไม่?`, `Year ${d.y} is far ahead — typo?`, `年份 ${d.y} 过远`), f2 ? [{ label: L3(`ใช้ ${thDate(f2, be)}`, `Use ${f2}`, `使用 ${f2}`), set: { [A(x.r, k)]: dateCell(c, f2) } }] : undefined); }
        return iso;
      };
      const sIso = dateIssues(ds, "start", sC), eIso = dateIssues(de, "end", eC);
      if (sIso && eIso && eIso < sIso) {
        const fixes: LintFix[] = [{ label: L3("สลับวันเริ่ม/วันสิ้นสุด", "Swap start/end", "交换开始/结束"), set: { [A(x.r, "start")]: dateCell(sC, eIso), [A(x.r, "end")]: dateCell(eC, sIso) } }];
        const [ey, em, ed] = eIso.split("-").map(Number); const ny = ymd(ey + 1, em, ed);
        if (ny && ny >= sIso && dayN(ny) - dayN(sIso) <= 120) fixes.unshift({ label: L3(`วันสิ้นสุดปีหน้า ${thDate(ny, be)}`, `End next year ${ny}`, `结束改为明年 ${ny}`), set: { [A(x.r, "end")]: dateCell(eC, ny) } });
        push(x.r, "end", "error", "end_before_start", L3(`วันสิ้นสุด ${thDate(eIso, be)} อยู่ก่อนวันเริ่ม ${thDate(sIso, be)}`, `End ${eIso} is before start ${sIso}`, `结束 ${eIso} 早于开始 ${sIso}`), fixes, ["tpl:rule:date_order"]);
      } else if (sIso && eIso) {
        if (eIso < today) push(x.r, "end", "warn", "past_end", L3(`ช่วง ${thDate(sIso, be)}–${thDate(eIso, be)} จบไปแล้ว — จะไม่มีผล`, `Period ${sIso}–${eIso} already ended — no effect`, `时段已结束 — 不会生效`));
        else if (sIso < today) push(x.r, "start", "info", "past_start", L3(`วันเริ่ม ${thDate(sIso, be)} ผ่านมาแล้ว — มีผลทันทีที่นำไปใช้`, `Start ${sIso} is in the past — applies immediately`, `开始日期已过 — 立即生效`));
        const span = dayN(eIso) - dayN(sIso) + 1;
        if (span > 366) push(x.r, "end", "warn", "span_long", L3(`ช่วงโปรยาว ${span} วัน (เกิน 1 ปี) — ตั้งใจหรือพิมพ์ปีผิด?`, `Promo spans ${span} days (> 1 year) — intended?`, `促销持续 ${span} 天（超过一年）`));
        if (sIso > dateAdd(today, 366)) push(x.r, "start", "warn", "start_far", L3(`วันเริ่ม ${thDate(sIso, be)} อีกเกิน 1 ปี — พิมพ์ปีผิดหรือไม่?`, `Start ${sIso} is over a year away — typo?`, `开始日期超过一年后`));
      } else if (eIso && !sIso && eIso < today) push(x.r, "end", "warn", "past_end", L3(`วันสิ้นสุด ${thDate(eIso, be)} ผ่านมาแล้ว — จะไม่มีผล`, `End ${eIso} already passed — no effect`, `结束日期已过`));
      // สาขา
      const brC = cellOf(x.r, "branches"); const brRaw = brC?.v == null ? "" : normText(String(brC.v)).trim();
      let brIds: string[] = [];
      if (brRaw && !/^(ทุกสาขา|all|ทั้งหมด|\*)$/i.test(brRaw) && ctx.branches) {
        const parts = brRaw.split(/[,;/\n]+/).map((s) => s.trim()).filter(Boolean);
        if (parts.some((s) => /^(ทุกสาขา|all|ทั้งหมด|\*)$/i.test(s))) push(x.r, "branches", "warn", "branch_all_mixed", L3("ใส่ \"ทุกสาขา\" ปนกับรหัสสาขา — ระบบจะไม่เข้าใจ ให้เลือกอย่างใดอย่างหนึ่ง", "\"All branches\" mixed with branch codes — pick one", "“全部门店”与门店代码混用"), [{ label: L3("ใช้ทุกสาขา", "Use all branches", "全部门店"), set: { [A(x.r, "branches")]: keep(brC, "ทุกสาขา") } }]);
        const found: string[] = [];
        for (const part of parts) {
          if (/^(ทุกสาขา|all|ทั้งหมด|\*)$/i.test(part)) continue;
          const k = bnorm(part);
          const hit = (list: BranchLite[]) => list.find((y) => bnorm(y.code) === k) ?? list.find((y) => bnorm(y.name_th ?? "") === k || bnorm(y.name) === k) ?? list.find((y) => bnorm(y.name_th ?? "").includes(k) || bnorm(y.name).includes(k));
          const b1 = hit(ctx.branches);
          if (b1) { found.push(b1.id); continue; }
          const b2 = ctx.branchesOutside ? hit(ctx.branchesOutside) : undefined;
          if (b2) { push(x.r, "branches", "error", "branch_scope", L3(`สาขา ${part} อยู่นอกสาขาที่คุณดูแล`, `Branch ${part} is outside your branches`, `门店 ${part} 不在您的权限范围`)); continue; }
          const sc = ctx.branches.map((y) => ({ y, d: Math.min(editDist(k, bnorm(y.code), 4), editDist(k, bnorm(y.name_th ?? ""), 4), editDist(k, bnorm(y.name), 4)) })).sort((a, z) => a.d - z.d).filter((s) => s.d <= Math.max(2, Math.floor(k.length / 3))).slice(0, 2);
          const rest = parts.filter((p0) => p0 !== part);
          push(x.r, "branches", "error", "branch_unknown", L3(`ไม่พบสาขา "${part}"${sc.length ? ` — หมายถึง ${sc.map((s) => `${s.y.code} (${s.y.name_th ?? s.y.name})`).join(" / ")} ไหม?` : ""}`, `Branch "${part}" not found${sc.length ? ` — did you mean ${sc.map((s) => s.y.code).join(" / ")}?` : ""}`, `未找到门店 "${part}"${sc.length ? ` — 是否指 ${sc.map((s) => s.y.code).join(" / ")}？` : ""}`),
            sc.map((s) => ({ label: L3(`ใช้ ${s.y.code} · ${s.y.name_th ?? s.y.name}`, `Use ${s.y.code} · ${s.y.name}`, `使用 ${s.y.code}`), set: { [A(x.r, "branches")]: keep(brC, [...rest, s.y.code].join(", ")) } })));
        }
        brIds = found;
      }
      void branchesAll;
      // ทับโปรเดิมของ SKU/สาขาเดียวกัน
      if (sp && p && ctx.rules?.length) {
        const from = sIso ?? today, to = eIso ?? monthEnd(today);
        const ov = ctx.rules.filter((ru) => (ru.status ?? "active") === "active" && covers(ru, p) && Date.parse(ru.starts_at) < Date.parse(`${to}T23:59:59+07:00`) && Date.parse(ru.ends_at) > Date.parse(`${from}T00:00:00+07:00`) && (!ru.branch_ids.length || !brIds.length || ru.branch_ids.some((y) => brIds.includes(y))));
        if (ov.length) { const sku = ov.filter((ru) => ru.scope === "sku"); push(x.r, "start", sku.length ? "warn" : "info", "overlap_rule", L3(`ช่วงเวลาทับโปรเดิม ${ov.length} รายการ (${ov.slice(0, 2).map((ru) => `"${ru.name}" ถึง ${ru.ends_at.slice(0, 10)}`).join(", ")}) — ช่วงที่ทับ โปรที่เริ่มทีหลังจะชนะ`, `Overlaps ${ov.length} existing price rule(s) (${ov.slice(0, 2).map((ru) => ru.name).join(", ")})`, `与 ${ov.length} 条原价格规则时段重叠`)); }
      }
      // ชื่อโปร: กลุ่มตัวสะกด
      const pr = cellOf(x.r, "promo")?.v;
      if (typeof pr === "string" && pr.trim()) { const k = normName(pr); const m = promoVariants.get(k) ?? new Map<string, number[]>(); m.set(pr.trim(), [...(m.get(pr.trim()) ?? []), x.r]); promoVariants.set(k, m); }
    }
    // ชื่อโปรสะกดต่างกันเล็กน้อย (ในชีต + กับโปรที่มีอยู่) — ตัวเลขต้องเหมือนกัน (12.12 ≠ 11.11 = คนละโปร)
    const allNames = [...promoVariants.values()].flatMap((m) => [...m.entries()].map(([name, rows]) => ({ name, rows })));
    const digits = (s: string) => s.replace(/\D/g, "");
    const known = (ctx.promoNames ?? []).map((n) => n.trim()).filter(Boolean);
    for (const it of allNames) {
      const k = normName(it.name);
      const peers = allNames.filter((o) => o !== it && digits(o.name) === digits(it.name) && (normName(o.name) === k || editDist(normName(o.name), k, 2) <= (k.length >= 8 ? 2 : 1)) && o.rows.length > it.rows.length);
      const ext = known.filter((n) => n !== it.name && digits(n) === digits(it.name) && (normName(n) === k || editDist(normName(n), k, 2) <= (k.length >= 8 ? 2 : 1)));
      const best = peers.sort((a, z) => z.rows.length - a.rows.length)[0]?.name ?? (known.includes(it.name) ? null : ext[0]);
      if (best) for (const r of it.rows) push(r, "promo", "warn", "promo_similar", L3(`ชื่อโปร "${it.name}" คล้าย "${best}" — สะกดให้ตรงกันไหม (ไม่งั้นจะเป็นคนละโปร)`, `Promo "${it.name}" looks like "${best}" — same promo?`, `促销名“${it.name}”与“${best}”相似`), [{ label: L3(`ใช้ "${best}"`, `Use "${best}"`, `使用“${best}”`), set: { [A(r, "promo")]: keep(cellOf(r, "promo"), best) } }]);
    }
    // รูปแบบผิดจากกลุ่มสินค้าเดียวกัน (สัดส่วนราคาหลังลด/ราคาหลัก)
    for (const [, arr] of famRatio) {
      if (arr.length < 4) continue;
      const med = [...arr].sort((a, z) => a.r - z.r)[Math.floor(arr.length / 2)].r;
      for (const a of arr) if (Math.abs(a.r - med) > 0.35) push(a.row, "special", "info", "pattern_break", L3(`ส่วนลดแถวนี้ต่างจากสินค้ากลุ่มเดียวกัน (${Math.round((1 - a.r) * 100)}% vs ส่วนใหญ่ ${Math.round((1 - med) * 100)}%)`, `Discount differs from the same product family (${Math.round((1 - a.r) * 100)}% vs ${Math.round((1 - med) * 100)}%)`, `折扣与同系列不同`));
    }
  }
  function readEnum(k: string, x: TplRecord) { return x.errors[k] ? null : (x.rec[k] as string | null | undefined) ?? null; }

  // ═════════ ต้นทุน ═════════
  function lintCost() {
    for (const x of recs) {
      const p = prodOf.get(x.r); if (!p) continue;
      const c = cellOf(x.r, "cost"); const nv = numOf(c).n; if (nv == null) continue;
      const old = p.cost != null ? Number(p.cost) : null;
      if (nv === 0 && old != null && old > 0) push(x.r, "cost", "warn", "zero_cost", L3(`ต้นทุนใหม่ 0 (เดิม ${fmtN(old)}) — รายงานกำไรจะผิด`, `New cost 0 (was ${fmtN(old)})`, `新成本为 0`), [{ label: L3(`คงเดิม ${fmtN(old)}`, `Keep ${fmtN(old)}`, `保持 ${fmtN(old)}`), set: { [A(x.r, "cost")]: keep(c, old) } }]);
      else if (old != null && old > 0 && nv > 0) {
        const k = typoRatio(old, nv);
        if (k) { const v = Math.round((nv / k) * 10000) / 10000; push(x.r, "cost", "warn", "typo_digits", L3(`ต้นทุนใหม่ ${fmtN(nv)} ต่างจากเดิม ${fmtN(old)} ราว ${k >= 1 ? k : `1/${Math.round(1 / k)}`} เท่า — ศูนย์เกิน/ขาด?`, `New cost ${fmtN(nv)} is ~${k >= 1 ? k : `1/${Math.round(1 / k)}`}× the old ${fmtN(old)} — typo?`, `新成本与原成本相差约10倍`), [{ label: L3(`แก้เป็น ${fmtN(v)}`, `Change to ${fmtN(v)}`, `改为 ${fmtN(v)}`), set: { [A(x.r, "cost")]: keep(c, v) } }]); }
        else if (Math.abs(nv - old) / old > 0.5) push(x.r, "cost", "warn", "cost_jump", L3(`ต้นทุนเปลี่ยน ${Math.round(((nv - old) / old) * 100)}% (${fmtN(old)} → ${fmtN(nv)})`, `Cost changes ${Math.round(((nv - old) / old) * 100)}%`, `成本变动 ${Math.round(((nv - old) / old) * 100)}%`));
      }
      const price = p.price != null ? Number(p.price) : 0;
      if (price > 0 && nv > 0 && nv > price / 1.07) push(x.r, "cost", "warn", "cost_above_price", L3(`ต้นทุน ${fmtN(nv)} สูงกว่าราคาขาย (ก่อน VAT ${fmtN(price / 1.07)})`, `Cost ${fmtN(nv)} exceeds the selling price ex VAT`, `成本高于售价`));
    }
  }

  // ═════════ นับสต๊อก ═════════
  function lintCount() {
    const seen = new Map<string, number>();
    for (const x of recs) {
      const cnt = numOf(cellOf(x.r, "counted")).n, sys = numOf(cellOf(x.r, "system")).n;
      const snRaw = cellOf(x.r, "serial")?.v; const sns = typeof snRaw === "string" ? normText(snRaw).split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean) : [];
      if (sns.length && cnt != null && Number.isInteger(cnt) && cnt >= 0 && sns.length !== cnt) push(x.r, "serial", "warn", "sn_count", L3(`SN ${sns.length} ตัว ไม่เท่ากับจำนวนนับ ${cnt}`, `${sns.length} serial(s) vs counted ${cnt}`, `序列号 ${sns.length} ≠ 数量 ${cnt}`), cnt !== sns.length ? [{ label: L3(`แก้จำนวนนับเป็น ${sns.length}`, `Set counted to ${sns.length}`, `数量改为 ${sns.length}`), set: { [A(x.r, "counted")]: keep(cellOf(x.r, "counted"), sns.length) } }] : undefined);
      for (const s of sns) { const k = s.toUpperCase(); const prev = seen.get(k); if (prev != null && prev !== x.r) push(x.r, "serial", "error", "sn_dup", L3(`SN ${s} ซ้ำกับแถว ${prev + 1}`, `Serial ${s} also on row ${prev + 1}`, `序列号 ${s} 与第 ${prev + 1} 行重复`)); else if (prev === x.r) push(x.r, "serial", "error", "sn_dup", L3(`SN ${s} ใส่ซ้ำในช่องเดียวกัน`, `Serial ${s} repeated in the cell`, `序列号 ${s} 重复`)); seen.set(k, x.r); }
      const p = prodOf.get(x.r);
      if (sns.length && p && p.track_serial === false) push(x.r, "serial", "info", "sn_untracked", L3("สินค้านี้ไม่ได้ตั้งให้สแกน SN — ระบบไม่ใช้ SN ในแถวนี้", "Product doesn't track serials", "该商品不追踪序列号"));
      if (cnt != null && sys != null && sys >= 2 && cnt > 0 && Number.isInteger(cnt)) { const k = typoRatio(sys, cnt); if (k && k >= 10) push(x.r, "counted", "warn", "count_typo", L3(`นับได้ ${cnt} แต่ระบบมี ${sys} (ราว ${k} เท่า) — พิมพ์ศูนย์เกิน?`, `Counted ${cnt} vs system ${sys} (~${k}×) — extra zero?`, `实盘 ${cnt} 与系统 ${sys} 相差约 ${k} 倍`), [{ label: L3(`แก้เป็น ${Math.round(cnt / k)}`, `Change to ${Math.round(cnt / k)}`, `改为 ${Math.round(cnt / k)}`), set: { [A(x.r, "counted")]: keep(cellOf(x.r, "counted"), Math.round(cnt / k)) } }]); }
    }
  }

  // ═════════ แคมเปญ ═════════
  function lintCampaign() {
    const roleOf = (x: TplRecord) => (x.errors.role ? null : (x.rec.role as string | null));
    const mains = recs.filter((x) => roleOf(x) === "eligible"), gifts = recs.filter((x) => roleOf(x) === "gift");
    if (gifts.length && !mains.length) push(gifts[0].r, "role", "error", "gift_no_main", L3(`มีของแถม ${gifts.length} รายการแต่ไม่มีสินค้าร่วมรายการ (สินค้าหลัก) — ลูกค้าจะไม่ได้ของแถม`, `${gifts.length} gift(s) but no eligible (main) product`, `有赠品但没有参与商品`));
    const key = (x: TplRecord) => prodOf.get(x.r)?.id ?? String(x.rec.sku ?? "").trim().toUpperCase();
    const mainKeys = new Map(mains.map((x) => [key(x), x.r]));
    const seenRole = new Map<string, number>();
    for (const x of recs) {
      const role = roleOf(x); const k = key(x); if (!k || !role) continue;
      const rk = `${role}|${k}`; const prev = seenRole.get(rk);
      if (prev != null) push(x.r, t.keyCol, "error", "dup_role", L3(`SKU นี้อยู่ในแถว ${prev + 1} ด้วยบทบาทเดียวกันแล้ว`, `Same SKU and role as row ${prev + 1}`, `与第 ${prev + 1} 行重复`), [{ label: L3("ล้างแถวนี้", "Clear this row", "清空此行"), set: Object.fromEntries(t.columns.map((c) => [A(x.r, c.key), null])) }]);
      else seenRole.set(rk, x.r);
      if (role === "gift" && mainKeys.has(k)) push(x.r, "role", "error", "main_is_gift", L3(`SKU เดียวกับสินค้าหลักแถว ${mainKeys.get(k)! + 1} — เป็นทั้งสินค้าหลักและของแถมไม่ได้`, `Same SKU as main product on row ${mainKeys.get(k)! + 1}`, `与第 ${mainKeys.get(k)! + 1} 行主商品相同`));
      if (role === "gift") { const q = numOf(cellOf(x.r, "qty")); if (q.n === 0) push(x.r, "qty", "error", "gift_qty_zero", L3("จำนวนแถม 0 — ลูกค้าจะไม่ได้ของ (ว่าง = 1)", "Gift qty 0 — customer gets nothing (blank = 1)", "赠送数量为 0"), [{ label: L3("แก้เป็น 1", "Change to 1", "改为 1"), set: { [A(x.r, "qty")]: keep(cellOf(x.r, "qty"), 1) } }], ["tpl:type"]); }
    }
    // ชื่อกลุ่มของแถมคล้ายกัน (สะกดต่าง = คนละกลุ่ม → ลูกค้าได้ 2 ชิ้น)
    const gv = new Map<string, number[]>();
    for (const x of gifts) { const g = cellOf(x.r, "gift_group")?.v; if (typeof g === "string" && g.trim()) gv.set(g.trim(), [...(gv.get(g.trim()) ?? []), x.r]); }
    const names = [...gv.keys()];
    for (const n of names) {
      const k = normName(n);
      const peer = names.filter((o) => o !== n && (normName(o) === k || editDist(normName(o), k, 2) <= (k.length >= 6 ? 2 : 1)) && (gv.get(o)!.length > gv.get(n)!.length || (gv.get(o)!.length === gv.get(n)!.length && o < n)))[0];
      if (peer) for (const r of gv.get(n)!) push(r, "gift_group", "warn", "group_similar", L3(`กลุ่ม "${n}" คล้าย "${peer}" — สะกดต่างจะกลายเป็นคนละกลุ่ม (ลูกค้าได้ทั้งสองชิ้น)`, `Group "${n}" looks like "${peer}" — different spelling = separate groups`, `组“${n}”与“${peer}”相似`), [{ label: L3(`ใช้ "${peer}"`, `Use "${peer}"`, `使用“${peer}”`), set: { [A(r, "gift_group")]: keep(cellOf(r, "gift_group"), peer) } }]);
    }
    // ลำดับสำรองซ้ำในกลุ่มเดียวกัน
    for (const [g, rows] of gv) { const pri = new Map<number, number>(); for (const r of rows) { const v = numOf(cellOf(r, "gift_priority")).n; if (v == null) continue; if (pri.has(v)) push(r, "gift_priority", "warn", "priority_dup", L3(`ลำดับสำรอง ${v} ซ้ำในกลุ่ม "${g}" (แถว ${pri.get(v)! + 1})`, `Backup order ${v} repeated in group "${g}"`, `组内备选顺序重复`)); else pri.set(v, r); } }
  }

  // ═════════ ข้อมูลสินค้า ═════════
  function lintBulk() {
    const listCheck = (k: "brand" | "category", list: string[] | undefined) => {
      if (!list?.length) return;
      const low = new Map(list.map((n) => [n.trim().toLowerCase(), n]));
      for (const x of recs) {
        const c = cellOf(x.r, k); const raw = c?.v == null ? "" : normText(String(c.v)).trim(); if (!raw) continue;
        const ex = low.get(raw.toLowerCase());
        if (ex) { if (ex !== raw) push(x.r, k, "info", "case", L3(`ใช้ตัวสะกดตามระบบ "${ex}"`, `Use the system spelling "${ex}"`, `使用系统拼写“${ex}”`), [{ label: L3(`ใช้ "${ex}"`, `Use "${ex}"`, `使用“${ex}”`), set: { [A(x.r, k)]: keep(c, ex) } }]); continue; }
        const sc = list.map((n) => ({ n, d: editDist(normName(raw), normName(n), 4) })).sort((a, z) => a.d - z.d).filter((s) => s.d <= Math.max(2, Math.floor(raw.length / 3))).slice(0, 2);
        const nm = k === "brand" ? L3("แบรนด์", "brand", "品牌") : L3("หมวด", "category", "类别");
        push(x.r, k, "error", `${k}_unknown`, L3(`ไม่มี${nm.th} "${raw}" ในระบบ${sc.length ? ` — หมายถึง ${sc.map((s) => `"${s.n}"`).join(" / ")} ไหม?` : ""}`, `No ${nm.en} "${raw}"${sc.length ? ` — did you mean ${sc.map((s) => `"${s.n}"`).join(" / ")}?` : ""}`, `系统中没有${nm.zh}“${raw}”`), sc.map((s) => ({ label: L3(`ใช้ "${s.n}"`, `Use "${s.n}"`, `使用“${s.n}”`), set: { [A(x.r, k)]: keep(c, s.n) } })));
      }
    };
    listCheck("brand", ctx.brands); listCheck("category", ctx.categories);
    for (const x of recs) {
      const p = prodOf.get(x.r);
      const prC = cellOf(x.r, "price"), pr = numOf(prC).n, cur = numOf(cellOf(x.r, "cur_price")).n ?? (p?.price != null ? Number(p.price) : null);
      if (pr != null && pr > 0 && cur && cur > 0) { const k = typoRatio(cur, pr); if (k) { const v = Math.round((pr / k) * 100) / 100; push(x.r, "price", "warn", "typo_digits", L3(`ราคาขายใหม่ ${fmtN(pr)} ต่างจากเดิม ${fmtN(cur)} ราว ${k >= 1 ? k : `1/${Math.round(1 / k)}`} เท่า — ศูนย์เกิน/ขาด?`, `New price ${fmtN(pr)} is ~${k >= 1 ? k : `1/${Math.round(1 / k)}`}× the current ${fmtN(cur)} — typo?`, `新售价与原价相差约10倍`), [{ label: L3(`แก้เป็น ${fmtN(v)}`, `Change to ${fmtN(v)}`, `改为 ${fmtN(v)}`), set: { [A(x.r, "price")]: keep(prC, v) } }]); } }
      if (x.rec.activate === true && p && p.is_active === false) {
        const miss: T3[] = [];
        if (!((pr != null && pr > 0) || (cur != null && cur > 0))) miss.push(L3("ราคา", "price", "价格"));
        if (!x.rec.brand) miss.push(L3("แบรนด์", "brand", "品牌"));
        if (!x.rec.category) miss.push(L3("หมวด", "category", "类别"));
        if (miss.length) push(x.r, "activate", "warn", "activate_not_ready", L3(`ติ๊กเปิดขายแต่ยังขาด ${miss.map((m) => m.th).join(", ")} — เปิดขายไม่ได้`, `Marked on sale but missing ${miss.map((m) => m.en).join(", ")}`, `标记上架但缺少 ${miss.map((m) => m.zh).join(", ")}`));
      }
    }
  }
}

// ───────────────────────── ตัวช่วยท้ายไฟล์ ─────────────────────────
const family = (sku: string) => { const s = up(sku); const m = /^([A-Z0-9]+)[-_ /.]/.exec(s); return m ? m[1] : s.slice(0, 5); };
const dateAdd = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const monthEnd = (iso: string) => { const [y, m] = iso.split("-").map(Number); return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; };
const covers = (ru: LintRule, p: LintProduct) => (ru.scope === "sku" ? ru.product_ids.includes(p.id) : ru.scope === "category" ? !!p.category_id && ru.category_id === p.category_id && (!ru.brand_id || ru.brand_id === p.brand_id) : ru.scope === "brand" ? !!p.brand_id && ru.brand_id === p.brand_id : false);
const RANK: Record<LintLevel, number> = { error: 0, warn: 1, info: 2 };
function finish(list: LintIssue[], rows: number): LintResult {
  // ข้อเดียวกันในช่องเดียวกันซ้ำ → เก็บตัวแรก
  const seen = new Set<string>(); const issues: LintIssue[] = [];
  for (const i of list) { const k = `${i.sheet ?? ""}|${i.cell}|${i.code}|${i.msg.th}`; if (seen.has(k)) continue; seen.add(k); issues.push(i); }
  issues.sort((a, z) => RANK[a.level] - RANK[z.level] || a.r - z.r || a.cell.localeCompare(z.cell));
  const counts = { error: 0, warn: 0, info: 0 }; for (const i of issues) counts[i.level]++;
  return { issues, counts, rows };
}
/** คำแก้ → คำสั่งแก้ช่อง (ส่งผ่านเส้นทางเดียวกับ AI ช่วยทำ · ผู้ใช้กดรับเอง) */
export function fixOps(wb: Workbook, sheet: string, fix: LintFix): Op[] {
  const sh = wb.sheets.find((s) => s.name === sheet); if (!sh) return [];
  return Object.entries(fix.set).filter(([a]) => !!parseAddr(a)).map(([a, v]) => ({ t: "cell", s: sheet, a, v, b: sh.cells[a] ?? null }) as Op);
}
/** ใช้คำแก้กับสำเนาสมุดงาน (ตรวจว่า AI/คำแก้ไม่ทำให้เกิดข้อผิดใหม่ก่อนเสนอ) */
export function applyFixes(wb: Workbook, sheet: string, sets: Record<string, Cell | null>[]): Workbook {
  const si = wb.sheets.findIndex((s) => s.name === sheet); if (si < 0) return wb;
  const cells = { ...wb.sheets[si].cells };
  for (const s of sets) for (const [a, v] of Object.entries(s)) { if (v == null) delete cells[a]; else cells[a] = v; }
  return { ...wb, sheets: wb.sheets.map((x, i) => (i === si ? { ...x, cells } : x)) };
}
export type { TplCol };

/** แม่แบบค่าคอม (3 ชีต): ตัวตรวจแม่แบบ (ชนิด/ช่องบังคับ/กฎแถว ทุกชีต) + ตัวตรวจความหมาย (lib/commission/sheet) */
function lintCommission(wb: Workbook, t: SheetTemplate, b: TemplateBinding, ctx: LintCtx): LintResult {
  const base = validateAgainstTemplate(wb, t, b, { maxIssues: ctx.maxIssues ?? 3000 });
  const out: LintIssue[] = base.issues.map((i) => ({ cell: i.cell, r: i.row, col: i.col, level: i.level === "warn" ? "warn" : "error", code: `tpl:${i.code}`, msg: i.msg, src: "tpl", ...(i.sheet !== b.sheet ? { sheet: i.sheet } : {}) }));
  if (!ctx.commission) return finish(out, base.rows);
  const a = analyzeCommission(wb, t, b, ctx.commission);
  for (const i of a.issues) out.push({ cell: i.cell, r: i.r, col: i.col, level: i.level, code: i.code, msg: i.msg, src: "lint", ...(i.sheet !== b.sheet ? { sheet: i.sheet } : {}), ...(i.fixes?.length ? { fixes: i.fixes.map((f) => ({ label: f.label, set: f.set })) } : {}) });
  return finish(out, base.rows);
}
