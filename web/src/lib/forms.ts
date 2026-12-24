import { COUNT_SLOTS, SLOTS, type Slot } from "./daily-report";
import type { FormAccess } from "./form-access";
import type { JobPerson } from "./jobs";
// แบบฟอร์มประเมินสาขา (0181) — ชนิดคำถาม · ตรวจแม่แบบ · ตรวจคำตอบ · คิดคะแนน  ใช้ร่วมหน้าเว็บและเซิร์ฟเวอร์ (คะแนนจริงคิดที่เซิร์ฟเวอร์)
export const FIELD_TYPES = ["section", "check", "score", "choice", "number", "text", "list", "photo", "auto"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
/** ตัวเลขที่ระบบเติมให้เอง ณ ตอนส่ง */
export const METRICS = ["sales", "bills", "visits", "rate", "target", "mtd", "mtd_ach", "mtd_gap", "avg", "forecast", "forecast_ach", "today_target", "today_ach", "today_gap", "walkin_sales", "col_sales"] as const;
/** ตัวเลขชุดเป้า/สะสม (0183) — คิดที่ lib/daily-report.ts */
export const REPORT_METRICS: readonly string[] = METRICS.slice(4);
export const PCT_METRICS: readonly string[] = ["rate", "mtd_ach", "forecast_ach", "today_ach"];
/** ใบที่แสดงหลังส่ง */
export const LAYOUTS = ["standard", "daily_sales"] as const;
export type FormLayout = (typeof LAYOUTS)[number];
/** ตั้งต้นคำตอบจากที่พนักงานแตะบันทึกลูกค้าไว้ (แก้ได้) */
export const PREFILLS = ["visits", "looking", "lost"] as const;
export type Prefill = (typeof PREFILLS)[number];
export type Metric = (typeof METRICS)[number];
export type FormField = {
  id: string; type: FieldType; label: string; help?: string; required?: boolean;
  /** น้ำหนักคะแนน (check / score) */ weight?: number;
  /** คะแนนเต็มของ score */ max?: number;
  /** ข้อสำคัญ: ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม */ critical?: boolean;
  /** ไม่ผ่าน → ต้องแนบรูป */ photo_on_fail?: boolean;
  options?: string[]; unit?: string; metric?: Metric;
  /** แสดงเฉพาะเมื่อข้อก่อนหน้า (check) ไม่ผ่าน */ show_if_fail?: string;
  /** ช่องในใบรายงานขายประจำวันที่ข้อนี้ไปแสดง */ slot?: Slot; prefill?: Prefill;
};
export type Answer = { v?: string | number | null; note?: string; files?: string[] };
export type Answers = Record<string, Answer>;
export type FormScore = { score: number; max: number; pct: number | null; passed: boolean | null; fails: number; failed: string[]; critical: string[] };
export type RunPhase = "upcoming" | "open" | "overdue" | "returned" | "submitted" | "reviewed" | "cancelled";

export const SCORED: FieldType[] = ["check", "score"];
const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** ตรวจแม่แบบ → คืนคำถามที่สะอาดแล้ว หรือโยนข้อความผิดพลาด */
export function cleanFields(raw: unknown, layout: FormLayout = "standard"): FormField[] {
  if (!Array.isArray(raw) || !raw.length) throw new Error("เพิ่มคำถามอย่างน้อย 1 ข้อ");
  if (raw.length > 100) throw new Error("แบบฟอร์มมีได้ไม่เกิน 100 ข้อ");
  const out: FormField[] = [], seen = new Set<string>();
  for (const [i, x] of raw.entries()) {
    const f = (x ?? {}) as Record<string, unknown>, n = i + 1, id = str(f.id, 40), type = f.type as FieldType, label = str(f.label, 200);
    if (!/^[a-z0-9_-]{1,40}$/i.test(id) || seen.has(id)) throw new Error(`ข้อ ${n}: รหัสคำถามซ้ำหรือไม่ถูกต้อง`);
    if (!FIELD_TYPES.includes(type)) throw new Error(`ข้อ ${n}: ชนิดคำถามไม่ถูกต้อง`);
    if (!label) throw new Error(`ข้อ ${n}: ยังไม่ได้ใส่คำถาม`);
    const o: FormField = { id, type, label }, help = str(f.help, 300);
    if (help) o.help = help;
    if (type !== "section" && type !== "auto" && f.required !== false) o.required = true;
    if (SCORED.includes(type)) { const w = Number(f.weight ?? 1); if (!Number.isInteger(w) || w < 0 || w > 100) throw new Error(`ข้อ ${n}: น้ำหนักต้องเป็น 0–100`); o.weight = w; }
    if (type === "check") { if (f.critical) o.critical = true; if (f.photo_on_fail) o.photo_on_fail = true; }
    if (type === "score") { const m = Number(f.max ?? 5); if (!Number.isInteger(m) || m < 2 || m > 10) throw new Error(`ข้อ ${n}: คะแนนเต็มต้องเป็น 2–10`); o.max = m; }
    if (type === "choice") {
      const opts = Array.isArray(f.options) ? [...new Set(f.options.map((s) => str(s, 80)).filter(Boolean))] : [];
      if (opts.length < 2 || opts.length > 20) throw new Error(`ข้อ ${n}: ใส่ตัวเลือก 2–20 ตัวเลือก`);
      o.options = opts;
    }
    if (type === "number") { const u = str(f.unit, 20); if (u) o.unit = u; }
    if (type === "auto") { if (!METRICS.includes(f.metric as Metric)) throw new Error(`ข้อ ${n}: เลือกตัวเลขที่ให้ระบบเติม`); o.metric = f.metric as Metric; }
    if (type !== "section" && type !== "auto" && type !== "photo" && f.slot && layout === "daily_sales") {
      const slot = f.slot as Slot; if (!SLOTS.includes(slot)) throw new Error(`ข้อ ${n}: ช่องในใบรายงานไม่ถูกต้อง`);
      if (out.some((p) => p.slot === slot)) throw new Error(`ข้อ ${n}: มีข้ออื่นใช้ช่องนี้ในใบรายงานแล้ว`);
      if (COUNT_SLOTS.includes(slot) && type !== "number") throw new Error(`ข้อ ${n}: ช่องนี้ในใบรายงานต้องเป็นตัวเลข`);
      o.slot = slot;
    }
    if (PREFILLS.includes(f.prefill as Prefill) && (type === "number" ? f.prefill !== "lost" : type === "list" && f.prefill === "lost")) o.prefill = f.prefill as Prefill;
    const dep = str(f.show_if_fail, 40);
    if (dep) { if (!out.some((p) => p.id === dep && p.type === "check")) throw new Error(`ข้อ ${n}: เงื่อนไขต้องอ้างถึงข้อ “ผ่าน/ไม่ผ่าน” ที่อยู่ก่อนหน้า`); o.show_if_fail = dep; }
    seen.add(id); out.push(o);
  }
  if (layout === "daily_sales" && !out.some((f) => f.slot === "walkins")) throw new Error("ใบรายงานขายประจำวันต้องมีข้อ “ลูกค้าเข้าร้าน”");
  if (out.every((f) => f.type === "section")) throw new Error("เพิ่มคำถามอย่างน้อย 1 ข้อ");
  return out;
}

export const visible = (f: FormField, a: Answers) => !f.show_if_fail || a[f.show_if_fail]?.v === "fail";
const empty = (v: unknown) => v === undefined || v === null || v === "";

/** ข้อนี้ยังขาดอะไร (null = ครบ) — ข้อความเป็นรหัส หน้าเว็บแปลเอง */
export function missing(f: FormField, a: Answers): "answer" | "photo" | null {
  if (f.type === "section" || f.type === "auto" || !visible(f, a)) return null;
  const x = a[f.id] ?? {};
  if (f.type === "photo") return f.required && !x.files?.length ? "photo" : null;
  if (f.required && empty(x.v)) return "answer";
  if (f.photo_on_fail && x.v === "fail" && !x.files?.length) return "photo";
  return null;
}

/** ตัดคำตอบให้เหลือเฉพาะข้อที่มีจริงและค่าที่ถูกต้อง (ใช้ที่เซิร์ฟเวอร์ก่อนบันทึก) */
export function cleanAnswers(fields: FormField[], raw: unknown): Answers {
  const src = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, Answer>, out: Answers = {};
  for (const [i, f] of fields.entries()) {
    if (f.type === "section" || f.type === "auto" || !visible(f, out)) continue;
    const x = src[f.id]; if (!x || typeof x !== "object") continue;
    const bad = () => new Error(`ข้อ ${i + 1} “${f.label}” คำตอบไม่ถูกต้อง`), a: Answer = {};
    if (!empty(x.v) && f.type !== "photo") {
      if (f.type === "check") { if (!["pass", "fail", "na"].includes(String(x.v))) throw bad(); a.v = String(x.v); }
      else if (f.type === "score") { const n = Number(x.v); if (!Number.isInteger(n) || n < 1 || n > (f.max ?? 5)) throw bad(); a.v = n; }
      else if (f.type === "number") { const n = Number(x.v); if (!Number.isFinite(n) || Math.abs(n) > 1e12 || (f.slot && COUNT_SLOTS.includes(f.slot) && (!Number.isInteger(n) || n < 0))) throw bad(); a.v = n; }
      else if (f.type === "choice") { if (!f.options?.includes(String(x.v))) throw bad(); a.v = String(x.v); }
      else if (f.type === "list") { const s = String(x.v).split("\n").map((l) => l.trim().slice(0, 300)).filter(Boolean).slice(0, 20).join("\n"); if (s) a.v = s; }
      else { const s = str(x.v, 2000); if (s) a.v = s; }
    }
    const note = str(x.note, 500); if (note) a.note = note;
    if (Array.isArray(x.files) && x.files.length) a.files = [...new Set(x.files.map(String))].slice(0, 20);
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

export type FormTpl = { id: string; brand_id: string | null; brand_name: string | null; name: string; description: string; fields: FormField[]; pass_pct: number; active: boolean; version: number; editable: boolean; updated_at: string; used: number; layout: FormLayout; access: FormAccess };
export type FormPlan = { id: string; form_id: string; form_name: string; name: string; branch_ids: string[]; freq: "daily" | "weekly" | "monthly"; every: number; weekdays: number[]; monthdays: number[]; start_date: string; end_date: string | null; start_time: string; window_min: number; note: string | null; active: boolean; version: number; editable: boolean };
export type FormRun = {
  id: string; plan_id: string | null; plan_name: string | null; note: string | null; form_id: string; form_name: string; brand_id: string | null; questions: number; layout: FormLayout; /** ผู้เปิดดูกรอกได้ / ดูผลได้ (ตามที่ตั้งไว้ในแบบฟอร์ม) */ mine: { fill: boolean; view: boolean }; branch_id: string; branch_name: string; run_date: string; starts_at: string; due_at: string;
  phase: RunPhase; late: boolean; pct: number | null; passed: boolean | null; fails: number; by: string | null; at: string | null; return_note: string | null; cancel_reason: string | null; /** คนที่ได้รับมอบให้ทำ (0184) */ people?: JobPerson[];
};
export type FormFile = { id: string; field_id: string; url: string | null; name: string | null; by: string | null; at: string; mine: boolean };
export type FormRunDetail = {
  run: FormRun; form: { version: number; pass_pct: number; description: string }; fields: FormField[]; answers: Answers; files: FormFile[]; auto: Record<string, number | null>; prefill: Record<string, string | number>;
  submission: { id: string; status: string; score: number; max: number; pct: number | null; passed: boolean | null; failed: string[]; filled_by_id: string; reviewed_by: string | null; reviewed_at: string | null; review_note: string | null } | null;
  can: { fill: boolean; review: boolean; plan: boolean };
};
