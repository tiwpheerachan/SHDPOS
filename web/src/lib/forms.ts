import { CELLS, COUNT_SLOTS, PCT_CELLS, SLOTS, type SheetCell, type Slot } from "./daily-report";
import { checkFormulas } from "./form-calc";
import type { FormAccess } from "./form-access";
import type { JobPerson } from "./jobs";
// แบบฟอร์มประเมินสาขา (0181) — ชนิดคำถาม · ตรวจแม่แบบ · ตรวจคำตอบ · คิดคะแนน  ใช้ร่วมหน้าเว็บและเซิร์ฟเวอร์ (คะแนนจริงคิดที่เซิร์ฟเวอร์)
export const FIELD_TYPES = ["section", "note", "image", "check", "score", "choice", "multi", "number", "text", "list", "date", "time", "person", "photo", "auto", "fixed", "calc"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
/** บล็อกเนื้อหา ไม่ใช่คำถาม */
export const CONTENT: readonly FieldType[] = ["section", "note", "image"];
/** ข้อที่พนักงานไม่ต้องกรอก: ระบบเติม (auto) · หัวหน้าตั้งไว้ (fixed) · คำนวณตามสูตร (calc) */
export const GIVEN: readonly FieldType[] = ["auto", "fixed", "calc"];
export const given = (f: { type: FieldType }) => GIVEN.includes(f.type);
/** ข้อที่คนตอบเอง */
export const asks = (f: { type: FieldType }) => !CONTENT.includes(f.type) && !given(f);
/** หน้าตาตอนกรอกและในใบผลลัพธ์ (0186): เรียงเป็นข้อ · ตารางช่องเหมือนใบกระดาษ */
export const STYLES = ["form", "sheet"] as const;
export type FormStyle = (typeof STYLES)[number];
/** ความกว้างช่องในแบบตาราง (จาก 6 ส่วน) */
export const WIDTHS = [2, 3, 4, 6] as const;
/** รูปแบบคำตอบของข้อความ (ไม่ระบุ = ยาวได้) */
export const TEXT_FORMATS = ["short", "phone", "email", "link"] as const;
export type TextFormat = (typeof TEXT_FORMATS)[number];
/** ใครใช้ฟอร์มได้ (0185): เฉพาะคนสร้าง · ทีมตามสิทธิ์ · ใครมีลิงก์ก็ได้ */
export const VISIBILITY = ["me", "team", "public"] as const;
export type Visibility = (typeof VISIBILITY)[number];
export type PublicOpts = { /** ปิดรับหลังวันนี้ */ until?: string; /** รับไม่เกินกี่คำตอบ */ limit?: number; thanks?: string };
/** ชนิดที่ใช้ในลิงก์สาธารณะไม่ได้: เปิดเผยยอดขาย/ตัวเลขภายใน หรือรายชื่อพนักงาน (รูปถ่ายใช้ได้ตั้งแต่ 0188) */
export const NOT_PUBLIC: readonly FieldType[] = ["auto", "fixed", "calc", "person"];
/** ข้อที่ขอรูป (ต้องมี · ขอเมื่อไม่ผ่าน · ข้อรูปถ่าย) — ลิงก์สาธารณะแนบรูปได้เฉพาะข้อเหล่านี้ */
export const takesPhoto = (f: Pick<FormField, "type" | "photo_must" | "photo_on_fail">) => f.type === "photo" || !!f.photo_must || !!f.photo_on_fail;
/** รูปต่อข้อ */
export const PHOTO_MAX = 20;
export const ASSET = /^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;
/** ตัวเลขที่ระบบเติมให้เอง ณ ตอนส่ง */
export const METRICS = ["sales", "bills", "visits", "rate", "target", "mtd", "mtd_ach", "mtd_gap", "avg", "forecast", "forecast_ach", "today_target", "today_ach", "today_gap", "walkin_sales", "col_sales"] as const;
/** ตัวเลขชุดเป้า/สะสม (0183) — คิดที่ lib/daily-report.ts */
export const REPORT_METRICS: readonly string[] = METRICS.slice(4);
export const PCT_METRICS: readonly string[] = ["rate", "mtd_ach", "forecast_ach", "today_ach"];
/** ใบที่แสดงหลังส่ง */
export const LAYOUTS = ["standard", "daily_sales"] as const;
export type FormLayout = (typeof LAYOUTS)[number];
/** ตั้งต้นคำตอบจากที่พนักงานแตะบันทึกลูกค้าไว้ (แก้ได้) */
export const PREFILLS = ["visits", "looking", "lost", "today", "me"] as const;
export type Prefill = (typeof PREFILLS)[number];
export type Metric = (typeof METRICS)[number];
export type FormField = {
  id: string; type: FieldType; label: string; help?: string; required?: boolean;
  /** น้ำหนักคะแนน (check / score) */ weight?: number;
  /** คะแนนเต็มของ score */ max?: number;
  /** ข้อสำคัญ: ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม */ critical?: boolean;
  /** ไม่ผ่าน → ต้องแนบรูป */ photo_on_fail?: boolean;
  /** ข้อนี้ต้องมีรูปทุกครั้งที่ตอบ */ photo_must?: boolean; /** อย่างน้อยกี่รูป (ข้อรูปถ่าย และข้อที่ต้องมีรูป) */ photo_min?: number;
  options?: string[]; unit?: string; metric?: Metric;
  /** แสดงเฉพาะเมื่อข้อก่อนหน้า (check) ไม่ผ่าน */ show_if_fail?: string;
  /** แสดงเฉพาะเมื่อข้อก่อนหน้าตอบค่านี้ (0185) */ show_if?: { id: string; v: string };
  /** รูปประกอบ (ชื่อไฟล์ใน /api/forms/asset) */ image?: string;
  /** ตัวเลือก: แสดงเป็นรายการเลื่อนลง / พิมพ์คำตอบอื่นได้ */ dropdown?: boolean; other?: boolean;
  format?: TextFormat;
  /** ช่องในใบรายงานขายประจำวันที่ข้อนี้ไปแสดง */ slot?: Slot; prefill?: Prefill;
  /** ช่องยอดขายในใบรายงานที่ข้อนี้มาแทนค่าจากระบบ */ cell?: SheetCell;
  /** หัวหน้าตั้งไว้: ค่าที่ใช้ทุกสาขา และค่าเฉพาะสาขา (ส่งให้พนักงานเฉพาะค่าของสาขาตัวเอง) */ value?: string | number; values?: Record<string, string | number>; /** ค่าเป็นข้อความ */ words?: boolean;
  /** สูตรของช่องคำนวณ (lib/form-calc.ts) */ formula?: string; /** แสดงเป็นเปอร์เซ็นต์ */ pct?: boolean;
  /** ความกว้างในแบบตาราง */ w?: number;
};
export type Answer = { v?: string | number | null; note?: string; files?: string[]; /** ชื่อที่แสดง (คำตอบชนิดพนักงาน) */ t?: string };
export type Answers = Record<string, Answer>;
export type FormScore = { score: number; max: number; pct: number | null; passed: boolean | null; fails: number; failed: string[]; critical: string[] };
export type RunPhase = "upcoming" | "open" | "overdue" | "returned" | "submitted" | "reviewed" | "cancelled";

export const SCORED: FieldType[] = ["check", "score"];
const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** ตรวจแม่แบบ → คืนคำถามที่สะอาดแล้ว หรือโยนข้อความผิดพลาด */
export function cleanFields(raw: unknown, layout: FormLayout = "standard", visibility: Visibility = "team"): FormField[] {
  if (!Array.isArray(raw) || !raw.length) throw new Error("เพิ่มคำถามอย่างน้อย 1 ข้อ");
  if (raw.length > 100) throw new Error("แบบฟอร์มมีได้ไม่เกิน 100 ข้อ");
  const out: FormField[] = [], seen = new Set<string>();
  for (const [i, x] of raw.entries()) {
    const f = (x ?? {}) as Record<string, unknown>, n = i + 1, id = str(f.id, 40), type = f.type as FieldType, label = str(f.label, 200);
    if (!/^[a-z0-9_-]{1,40}$/i.test(id) || seen.has(id)) throw new Error(`ข้อ ${n}: รหัสคำถามซ้ำหรือไม่ถูกต้อง`);
    if (!FIELD_TYPES.includes(type)) throw new Error(`ข้อ ${n}: ชนิดคำถามไม่ถูกต้อง`);
    const o: FormField = { id, type, label }, help = str(f.help, type === "note" ? 2000 : 300), image = str(f.image, 60);
    if (help) o.help = help;
    if (image) { if (!ASSET.test(image)) throw new Error(`ข้อ ${n}: รูปประกอบไม่ถูกต้อง อัปโหลดใหม่อีกครั้ง`); o.image = image; }
    if (type === "image" ? !image : type === "note" ? !label && !help : !label) throw new Error(type === "image" ? `ข้อ ${n}: ยังไม่ได้เลือกรูป` : type === "note" ? `ข้อ ${n}: ยังไม่ได้ใส่ข้อความ` : `ข้อ ${n}: ยังไม่ได้ใส่คำถาม`);
    if (visibility === "public" && NOT_PUBLIC.includes(type)) throw new Error(`ข้อ ${n} “${label}”: ฟอร์มสาธารณะใช้ข้อพนักงานหรือตัวเลขที่ระบบเติมให้ไม่ได้ เปลี่ยนชนิดข้อหรือเลือก “ทีม”`);
    if (asks({ type })) o.required = f.required !== false; // เก็บ false ไว้ด้วย: ฟอร์มถูกตรวจสองรอบ (หน้าเว็บ+เซิร์ฟเวอร์) ถ้าหายไปจะกลายเป็นบังคับตอบ
    if (SCORED.includes(type)) { const w = Number(f.weight ?? 1); if (!Number.isInteger(w) || w < 0 || w > 100) throw new Error(`ข้อ ${n}: น้ำหนักต้องเป็น 0–100`); o.weight = w; }
    if (type === "check") { if (f.critical) o.critical = true; if (f.photo_on_fail && !f.photo_must) o.photo_on_fail = true; }
    if (asks({ type }) && type !== "photo" && f.photo_must) o.photo_must = true;
    if (type === "photo" || o.photo_must) { const m = Number(f.photo_min ?? 1); if (!Number.isInteger(m) || m < 1 || m > PHOTO_MAX) throw new Error(`ข้อ ${n}: จำนวนรูปต้องเป็น 1–${PHOTO_MAX}`); if (m > 1) o.photo_min = m; }
    if (type === "score") { const m = Number(f.max ?? 5); if (!Number.isInteger(m) || m < 2 || m > 10) throw new Error(`ข้อ ${n}: คะแนนเต็มต้องเป็น 2–10`); o.max = m; }
    if (type === "choice" || type === "multi") {
      const opts = Array.isArray(f.options) ? [...new Set(f.options.map((s) => str(s, 80)).filter(Boolean))] : [];
      if (opts.length < (type === "multi" ? 1 : 2) || opts.length > 50) throw new Error(`ข้อ ${n}: ใส่ตัวเลือก 2–50 ตัวเลือก`);
      o.options = opts; if (f.other) o.other = true; if (type === "choice" && f.dropdown) o.dropdown = true;
    }
    if (type === "number") { const u = str(f.unit, 20); if (u) o.unit = u; }
    if (type === "text" && TEXT_FORMATS.includes(f.format as TextFormat)) o.format = f.format as TextFormat;
    if (type === "auto") { if (!METRICS.includes(f.metric as Metric)) throw new Error(`ข้อ ${n}: เลือกตัวเลขที่ให้ระบบเติม`); o.metric = f.metric as Metric; }
    if (type === "fixed") {
      if (f.words) o.words = true;
      const val = (v: unknown): string | number | undefined => { if (v === undefined || v === null || String(v).trim() === "") return undefined; if (o.words) return str(String(v), 500) || undefined; const x = Number(v); if (!Number.isFinite(x) || Math.abs(x) > 1e12) throw new Error(`ข้อ ${n} “${label}”: ค่าที่ตั้งไว้ต้องเป็นตัวเลข`); return x; };
      const v = val(f.value); if (v !== undefined) o.value = v;
      const by = Object.entries((f.values && typeof f.values === "object" ? f.values : {}) as object).slice(0, 500).flatMap(([k, x]) => { const y = val(x); return /^[0-9a-f-]{36}$/i.test(k) && y !== undefined ? [[k, y] as const] : []; }); if (by.length) o.values = Object.fromEntries(by);
    }
    if (type === "calc") o.formula = str(f.formula, 1000);
    if ((type === "calc" || (type === "fixed" && !o.words)) && f.pct) o.pct = true;
    if (given({ type }) && type !== "auto" && !o.pct) { const u = str(f.unit, 20); if (u) o.unit = u; }
    if (f.cell && layout === "daily_sales" && ["number", "fixed", "calc"].includes(type)) {
      const cell = f.cell as SheetCell; if (!CELLS.includes(cell)) throw new Error(`ข้อ ${n}: ช่องในใบรายงานไม่ถูกต้อง`);
      if (out.some((p) => p.cell === cell)) throw new Error(`ข้อ ${n}: มีข้ออื่นใช้ช่องนี้ในใบรายงานแล้ว`);
      if (o.words) throw new Error(`ข้อ ${n}: ช่องนี้ในใบรายงานต้องเป็นตัวเลข`);
      o.cell = cell; if (PCT_CELLS.includes(cell)) { o.pct = true; delete o.unit; } else delete o.pct;
    }
    const w0 = Number(f.w); if ((WIDTHS as readonly number[]).includes(w0) && w0 !== 6 && type !== "section") o.w = w0;
    if (["number", "text", "list", "choice", "fixed", "calc"].includes(type) && f.slot && !o.cell && layout === "daily_sales") {
      const slot = f.slot as Slot; if (!SLOTS.includes(slot)) throw new Error(`ข้อ ${n}: ช่องในใบรายงานไม่ถูกต้อง`);
      if (out.some((p) => p.slot === slot)) throw new Error(`ข้อ ${n}: มีข้ออื่นใช้ช่องนี้ในใบรายงานแล้ว`);
      if (COUNT_SLOTS.includes(slot) && type !== "number" && type !== "calc" && (type !== "fixed" || o.words)) throw new Error(`ข้อ ${n}: ช่องนี้ในใบรายงานต้องเป็นตัวเลข`);
      o.slot = slot;
    }
    const pre = f.prefill as Prefill; if (type === "number" ? pre === "visits" || pre === "looking" : type === "list" ? pre === "lost" : type === "date" ? pre === "today" : type === "person" && pre === "me") o.prefill = pre;
    const dep = str(f.show_if_fail, 40);
    if (dep) { if (!out.some((p) => p.id === dep && p.type === "check")) throw new Error(`ข้อ ${n}: เงื่อนไขต้องอ้างถึงข้อ “ผ่าน/ไม่ผ่าน” ที่อยู่ก่อนหน้า`); o.show_if_fail = dep; }
    const w = f.show_if as { id?: unknown; v?: unknown } | undefined;
    if (w && !dep) {
      const p = out.find((x) => x.id === w.id), v = str(w.v, 80), can = p?.type === "check" ? ["pass", "fail", "na"] : p?.type === "choice" || p?.type === "multi" ? p.options ?? [] : [];
      if (!p || !can.includes(v)) throw new Error(`ข้อ ${n}: เงื่อนไขการแสดงไม่ตรงกับคำตอบของข้อก่อนหน้า เลือกใหม่`);
      o.show_if = { id: p.id, v };
    }
    seen.add(id); out.push(o);
  }
  if (layout === "daily_sales" && !out.some((f) => f.slot === "walkins")) throw new Error("ใบรายงานขายประจำวันต้องมีข้อ “ลูกค้าเข้าร้าน”");
  if (out.every((f) => CONTENT.includes(f.type))) throw new Error("เพิ่มคำถามอย่างน้อย 1 ข้อ");
  checkFormulas(out, METRICS);
  return out;
}

export const visible = (f: FormField, a: Answers) => (f.show_if_fail ? a[f.show_if_fail]?.v === "fail" : !f.show_if || String(a[f.show_if.id]?.v ?? "").split("\n").includes(f.show_if.v));
const empty = (v: unknown) => v === undefined || v === null || v === "";

/** ตั้งให้ต้องถ่ายรูปได้ไหม (ข้อที่คนตอบเอง และไม่ใช่ข้อรูปถ่ายอยู่แล้ว) */
export const photoable = (f: { type: FieldType }) => asks(f) && f.type !== "photo";
/** ข้อที่ต้องถ่ายรูปแน่ ๆ (ไม่รวมข้อที่ขอรูปเฉพาะตอนไม่ผ่าน) */
export const wantsPhoto = (f: FormField) => (f.type === "photo" ? !!f.required : !!f.photo_must);
/** ตามคำตอบตอนนี้ ข้อนี้ต้องมีอย่างน้อยกี่รูป */
export function photoNeed(f: FormField, x: Answer = {}): number {
  if (f.type === "photo") return f.required ? f.photo_min ?? 1 : 0;
  if (f.photo_must && asks(f) && x.v !== "na" && (f.required || !empty(x.v))) return f.photo_min ?? 1;
  return f.photo_on_fail && x.v === "fail" ? 1 : 0;
}
/** ข้อนี้ยังขาดอะไร (null = ครบ) — ข้อความเป็นรหัส หน้าเว็บแปลเอง */
export function missing(f: FormField, a: Answers): "answer" | "photo" | null {
  if (!asks(f) || !visible(f, a)) return null;
  const x = a[f.id] ?? {};
  if (f.type !== "photo" && f.required && empty(x.v)) return "answer";
  return (x.files?.length ?? 0) < photoNeed(f, x) ? "photo" : null;
}

/** ข้อความไม่ตรงรูปแบบที่ข้อกำหนด */
export const badFormat = (k: TextFormat, s: string) => (k === "phone" ? !/^\+?[\d\s()-]{6,20}$/.test(s) : k === "email" ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) : k === "link" ? !/^https?:\/\/\S+\.\S+/i.test(s) : false);

/** ตัดคำตอบให้เหลือเฉพาะข้อที่มีจริงและค่าที่ถูกต้อง (ใช้ที่เซิร์ฟเวอร์ก่อนบันทึก) */
export function cleanAnswers(fields: FormField[], raw: unknown): Answers {
  const src = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, Answer>, out: Answers = {};
  for (const [i, f] of fields.entries()) {
    if (!asks(f) || !visible(f, out)) continue;
    const x = src[f.id]; if (!x || typeof x !== "object") continue;
    const bad = () => new Error(`ข้อ ${i + 1} “${f.label}” คำตอบไม่ถูกต้อง`), a: Answer = {};
    if (!empty(x.v) && f.type !== "photo") {
      if (f.type === "check") { if (!["pass", "fail", "na"].includes(String(x.v))) throw bad(); a.v = String(x.v); }
      else if (f.type === "score") { const n = Number(x.v); if (!Number.isInteger(n) || n < 1 || n > (f.max ?? 5)) throw bad(); a.v = n; }
      else if (f.type === "number") { const n = Number(x.v); if (!Number.isFinite(n) || Math.abs(n) > 1e12 || (f.slot && COUNT_SLOTS.includes(f.slot) && (!Number.isInteger(n) || n < 0))) throw bad(); a.v = n; }
      else if (f.type === "choice") { const s = str(x.v, 200); if (!f.options?.includes(s) && !(f.other && s)) throw bad(); a.v = s; }
      else if (f.type === "multi") { const l = [...new Set(String(x.v).split("\n").map((s) => s.trim().slice(0, 200)).filter(Boolean))], extra = l.filter((s) => !f.options?.includes(s)); if (extra.length > (f.other ? 1 : 0)) throw bad(); if (l.length) a.v = l.join("\n"); }
      else if (f.type === "date") { const s = String(x.v); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) !== s) throw bad(); a.v = s; }
      else if (f.type === "time") { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(x.v))) throw bad(); a.v = String(x.v); }
      else if (f.type === "person") { if (!/^[0-9a-f-]{36}$/i.test(String(x.v))) throw bad(); a.v = String(x.v); }
      else if (f.type === "text" && f.format) { const s = str(x.v, 300); if (s && badFormat(f.format, s)) throw bad(); if (s) a.v = s; }
      else if (f.type === "list") { const s = String(x.v).split("\n").map((l) => l.trim().slice(0, 300)).filter(Boolean).slice(0, 20).join("\n"); if (s) a.v = s; }
      else { const s = str(x.v, 2000); if (s) a.v = s; }
    }
    const note = str(x.note, 500); if (note) a.note = note;
    if (Array.isArray(x.files) && x.files.length) a.files = [...new Set(x.files.map(String))].slice(0, PHOTO_MAX);
    if (Object.keys(a).length) out[f.id] = a;
  }
  return out;
}

export function scoreOf(fields: FormField[], a: Answers, passPct: number): FormScore {
  let score = 0, max = 0; const failed: string[] = [], critical: string[] = [];
  for (const f of fields) {
    if (!SCORED.includes(f.type) || !visible(f, a)) continue;
    const v = a[f.id]?.v, w = f.weight ?? 1;
    if (empty(v) || v === "na") continue;
    max += w;
    if (f.type === "check") { if (v === "pass") score += w; else { failed.push(f.id); if (f.critical) critical.push(f.id); } }
    else { const m = f.max ?? 5; score += (w * Number(v)) / m; if (Number(v) / m < 0.5) failed.push(f.id); }
  }
  score = Math.round(score * 100) / 100;
  const pct = max ? Math.round((score / max) * 100) : null;
  return { score, max, pct, passed: critical.length ? false : pct === null ? null : pct >= passPct, fails: failed.length, failed, critical };
}

export function runPhase(r: { starts_at: string; due_at: string; cancelled_at?: string | null }, sub: { status: string } | null, returned: boolean, now = Date.now()): RunPhase {
  if (sub) return sub.status === "reviewed" ? "reviewed" : "submitted";
  if (r.cancelled_at) return "cancelled";
  if (returned) return "returned";
  return now < Date.parse(r.starts_at) ? "upcoming" : now <= Date.parse(r.due_at) ? "open" : "overdue";
}
export const NOW_PHASES: RunPhase[] = ["open", "overdue", "returned"];

export type FormTpl = { id: string; brand_id: string | null; brand_name: string | null; name: string; description: string; fields: FormField[]; pass_pct: number; active: boolean; version: number; editable: boolean; updated_at: string; used: number; layout: FormLayout; access: FormAccess; visibility: Visibility; cover: string | null; public_opts: PublicOpts; /** มีให้เฉพาะคนที่แก้ฟอร์มนี้ได้ */ public_token: string | null; owner: string | null; mine: boolean; responses: number; style: FormStyle; /** ทำมาจากเทมเพลตไหน */ from: string | null };
/** หน้าแรกของลิงก์ทีม /f/<ฟอร์ม> */
export type FormOpen = { me: { id: string; name: string }; form: { id: string; name: string; description: string; cover: string | null; questions: number; /** รวมอย่างน้อยกี่รูป */ photos: number; daily: boolean }; branches: { id: string; name: string; todo: { id: string; phase: RunPhase; mine: boolean } | null; /** ส่งแล้ววันนี้ (id = null คือดูผลไม่ได้) */ done: { id: string | null; by: string | null; at: string } | null }[] };
/** คำตอบหนึ่งชุดในหน้าสรุป */
export type FormResponse = { id: string; source: "branch" | "public" | "self"; run_id: string | null; at: string; by: string | null; branch: string | null; pct: number | null; passed: boolean | null; answers: Answers };
export type FormPlan = { id: string; form_id: string; form_name: string; name: string; branch_ids: string[]; freq: "daily" | "weekly" | "monthly"; every: number; weekdays: number[]; monthdays: number[]; start_date: string; end_date: string | null; start_time: string; window_min: number; note: string | null; active: boolean; version: number; editable: boolean };
export type FormRun = {
  id: string; plan_id: string | null; plan_name: string | null; note: string | null; form_id: string; form_name: string; brand_id: string | null; questions: number; layout: FormLayout; /** ผู้เปิดดูกรอกได้ / ดูผลได้ (ตามที่ตั้งไว้ในแบบฟอร์ม) */ mine: { fill: boolean; view: boolean }; branch_id: string; branch_name: string; run_date: string; starts_at: string; due_at: string;
  phase: RunPhase; late: boolean; pct: number | null; passed: boolean | null; fails: number; by: string | null; at: string | null; return_note: string | null; cancel_reason: string | null; /** คนที่ได้รับมอบให้ทำ (0184) */ people?: JobPerson[];
};
export type FormFile = { id: string; field_id: string; url: string | null; name: string | null; by: string | null; at: string; mine: boolean };
export type FormRunDetail = {
  run: FormRun; form: { version: number; pass_pct: number; description: string }; fields: FormField[]; answers: Answers; files: FormFile[]; auto: Record<string, number | string | null>; prefill: Record<string, string | number>;
  submission: { id: string; status: string; score: number; max: number; pct: number | null; passed: boolean | null; failed: string[]; filled_by_id: string; reviewed_by: string | null; reviewed_at: string | null; review_note: string | null } | null;
  can: { fill: boolean; review: boolean; plan: boolean; /** แชร์ใบผลลัพธ์เป็นลิงก์ได้ */ share?: boolean }; cover?: string | null; /** ตัวเลือกของข้อชนิดพนักงาน */ people?: { id: string; name: string }[];
  style?: FormStyle; /** ตัวเลขจากระบบให้สูตรคิดสดตอนกรอก (มีเฉพาะงานที่ยังไม่ส่ง) */ metrics?: Record<string, number | null>; /** ชื่อคนที่จะได้รับผล */ to?: string[]; /** ใครสั่งงานนี้ */ makers?: string[];
};

export function cleanPublicOpts(v: unknown): PublicOpts {
  const o = (v ?? {}) as Record<string, unknown>, out: PublicOpts = {}, n = Number(o.limit), thanks = str(o.thanks, 300);
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(o.until ?? ""))) out.until = String(o.until);
  if (Number.isInteger(n) && n > 0) out.limit = Math.min(n, 20_000);
  if (thanks) out.thanks = thanks;
  return out;
}
/** คนที่เกี่ยวข้องกับแบบฟอร์ม (/api/forms/people) · รายชื่อว่าง = ไม่จำกัด */
export type FormPeople = {
  owner: string | null; from: string | null; copies: string[]; visibility: Visibility;
  plans: { id: string; name: string; branches: number; active: boolean; by: string | null; freq: "daily" | "weekly" | "monthly"; every: number; weekdays: number[]; monthdays: number[] }[];
  jobs: { id: string; day: string; branch: string; to: string[]; by: string[]; phase: RunPhase; done_by: string | null; at: string | null }[];
  send: { people: string[]; assigner: boolean }; fill: { roles: string[]; people: string[] }; view: { roles: string[]; people: string[] };
};
