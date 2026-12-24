// เอาคำตอบ/ค่าที่หัวหน้าตั้ง/สูตร ใส่ลงใบ DAILY SALES REPORT (0186) — ทางเดียวกันทั้งเซิร์ฟเวอร์ ตอนกรอกบนใบ และตัวอย่างในหน้าสร้างฟอร์ม
import { CELL_METRIC, convRate, metricsOf, type DailyReport, type SheetCell, type Slot } from "./daily-report";
import { compute, mathFrom, type CalcBase } from "./form-calc";
import { CONTENT, given, visible, type Answer, type Answers, type FormField } from "./forms";

export const reportBase = (r: Pick<DailyReport, "day" | "sales" | "purchased" | "walkins" | "rate">): CalcBase => ({ day: r.day, metrics: { ...metricsOf(r.sales), sales: r.sales?.today ?? null, bills: r.purchased, visits: r.walkins, rate: r.rate === null ? null : r.rate * 100 } });
const blank = (v: unknown) => v === undefined || v === null || v === "";
/** base = ใบที่มียอดจากระบบ · keep = เก็บแถวเพิ่มเติมที่ยังว่างไว้ด้วย (ตอนกรอก) */
export function fillDaily(base: DailyReport, fields: FormField[], answers: Answers, show: (f: FormField, a: Answer) => string, keep = false): DailyReport {
  const c = compute(fields, answers, reportBase(base)), slots: DailyReport["slots"] = {}, extra: DailyReport["extra"] = [];
  for (const f of fields) {
    if (CONTENT.includes(f.type) || f.type === "auto" || f.cell || !visible(f, answers)) continue;
    const a: Answer = given(f) ? { v: c.out[f.id] } : answers[f.id] ?? {};
    if (blank(a.v)) { if (keep && !f.slot && f.type !== "photo") extra.push({ label: f.label, value: "", id: f.id }); continue; }
    if (f.slot) slots[f.slot as Slot] = given(f) && typeof a.v === "number" ? Math.round(a.v * 100) / 100 : a.v!; else if (f.type !== "photo") extra.push({ label: f.label, value: show(f, a), id: f.id });
  }
  const typed = blank(slots.walkins) ? null : Number(slots.walkins), walkins = typed ?? base.walkins, own = fields.some((f) => f.cell);
  const purchased = own && fields.some((f) => f.cell === "purchased") ? c.metric("bills") : base.purchased;
  return { ...base, slots, extra, walkins, walkins_auto: typed === null && walkins !== null, purchased, rate: own ? c.metric("rate") : convRate(walkins, purchased), sales: own && base.sales ? mathFrom(c) : base.sales };
}
export const cellField = (fields: FormField[], c: SheetCell) => fields.find((f) => f.cell === c);
/** ข้อ "ระบบเติม" ที่แสดงตัวเลขเดียวกับช่องนี้ */
export const autoOf = (fields: FormField[], c: SheetCell) => fields.find((f) => f.type === "auto" && f.metric === CELL_METRIC[c]);
