// ใบผลลัพธ์ของแบบฟอร์ม (A4) — โครงข้อมูลเดียวใช้ทั้งหน้างาน ตัวอย่างในหน้าสร้างฟอร์ม และลิงก์แชร์ (ภาพนิ่ง)
import { PCT_METRICS, visible, type Answer, type Answers, type FormField } from "./forms";
import { convRate, dayMath, type DailyReport, type Slot } from "./daily-report";

export type ResultRow = { k: "section" | "row"; label: string; value?: string; /** ผ่าน/ไม่ผ่าน/ไม่เกี่ยว แปลตอนแสดง */ check?: "pass" | "fail" | "na"; bad?: boolean; note?: string; /** ลิงก์รูป (ในภาพนิ่งเก็บเป็นรหัสไฟล์) · ว่าง = ช่องรูปตัวอย่าง */ photos?: string[] };
export type ResultScore = { pct: number; score: number; max: number; passed: boolean | null; pass_pct: number };
export type FormResult = { form: string; branch: string | null; brand: string | null; day: string; by: string | null; at: string | null; reviewed_by: string | null; score: ResultScore | null; rows: ResultRow[] };
/** สิ่งที่ลิงก์แชร์เปิดเห็น */
export type SharedResult = { title: string; kind: "daily"; report: DailyReport } | { title: string; kind: "form"; result: FormResult };

const num = (n: number, d = 2) => n.toLocaleString("en-US", { maximumFractionDigits: d });
export function valueText(f: FormField, a: Answer | undefined): string {
  const v = a?.v; if (v === undefined || v === null || v === "" || f.type === "check") return "";
  if (f.type === "person") return a?.t ?? "";
  if (f.type === "date") return `${Number(String(v).slice(8, 10))}/${Number(String(v).slice(5, 7))}/${String(v).slice(0, 4)}`;
  if (f.type === "score") return `${v}/${f.max ?? 5}`;
  if (f.type === "auto") return PCT_METRICS.includes(f.metric ?? "") ? `${num(Number(v), 1)}%` : num(Number(v), 0);
  if (typeof v === "number") return `${num(v)}${f.unit ? ` ${f.unit}` : ""}`;
  return f.type === "multi" ? v.split("\n").join(", ") : v;
}
export function resultRows(o: { fields: FormField[]; answers: Answers; auto?: Record<string, number | null>; failed?: string[]; photos?: Record<string, string[]> }): ResultRow[] {
  const out: ResultRow[] = [];
  for (const f of o.fields) {
    if (!visible(f, o.answers) || f.type === "note" || f.type === "image") continue;
    if (f.type === "section") { out.push({ k: "section", label: f.label }); continue; }
    const a = f.type === "auto" ? { v: o.auto?.[f.id] ?? null } : o.answers[f.id], photos = o.photos?.[f.id], value = valueText(f, a);
    out.push({ k: "row", label: f.label, ...(value ? { value } : {}), ...(f.type === "check" && a?.v ? { check: a.v as "pass" } : {}), ...(o.failed?.includes(f.id) ? { bad: true } : {}), ...(a && "note" in a && a.note ? { note: a.note } : {}), ...(photos?.length ? { photos } : {}) });
  }
  // หัวข้อที่ไม่มีข้อข้างใต้ (ถูกซ่อนตามเงื่อนไข) ไม่ต้องแสดง
  return out.filter((r, i) => r.k !== "section" || out[i + 1]?.k === "row");
}

// ── ตัวอย่างในหน้าสร้างฟอร์ม: ใช้คำตอบที่ลองตอบ ข้อที่ยังไม่ตอบใส่ค่าสมมติ ──
type Tx = (th: string, en: string, zh: string) => string;
export function sampleAnswers(fields: FormField[], a: Answers, day: string, L: Tx): Answers {
  const out: Answers = { ...a };
  for (const f of fields) {
    const v = a[f.id]?.v; if (v !== undefined && v !== null && v !== "") continue;
    const s: Answer["v"] | undefined = f.type === "check" ? "pass" : f.type === "score" ? Math.max(1, (f.max ?? 5) - 1) : f.type === "choice" || f.type === "multi" ? f.options?.find((x) => x.trim()) ?? L("ตัวเลือก 1", "Option 1", "选项 1")
      : f.type === "number" ? 12 : f.type === "date" ? day : f.type === "time" ? "10:30" : f.type === "person" ? "-" : f.type === "list" ? L("คำตอบบรรทัดที่ 1\nคำตอบบรรทัดที่ 2", "Answer line 1\nAnswer line 2", "回答第 1 行\n回答第 2 行")
        : f.type === "text" ? (f.format === "phone" ? "081-000-0000" : f.format === "email" ? "name@example.com" : f.format === "link" ? "https://example.com" : L("คำตอบของพนักงาน", "Staff answer", "员工的回答")) : undefined;
    if (s !== undefined) out[f.id] = { ...a[f.id], v: s, ...(f.type === "person" ? { t: L("ชื่อพนักงาน", "Staff name", "员工姓名") } : {}) };
  }
  return out;
}
const SAMPLE_AUTO: Record<string, number> = { sales: 54_400, bills: 5, visits: 32, rate: 15.6, target: 1_500_000, mtd: 768_400, mtd_ach: 51.2, mtd_gap: 731_600, avg: 32_017, forecast: 992_517, forecast_ach: 66.2, today_target: 112_286, today_ach: 48.4, today_gap: 57_886, walkin_sales: 45_900, col_sales: 8_500 };
export const sampleAuto = (fields: FormField[]) => Object.fromEntries(fields.filter((f) => f.type === "auto").map((f) => [f.id, SAMPLE_AUTO[f.metric ?? "sales"] ?? 0]));
const SLOT_NUM: Partial<Record<Slot, number>> = { walkins: 32, assisted: 27, unassisted: 5, presented: 20, demoed: 12, browsing: 15 };
export function sampleDaily(o: { fields: FormField[]; answers: Answers; day: string; brand: string; L: Tx }): DailyReport {
  const { L, day } = o, slots: DailyReport["slots"] = {}, extra: DailyReport["extra"] = [], full = sampleAnswers(o.fields, o.answers, day, L);
  const words: Partial<Record<Slot, string>> = { traffic_reason: L("วันธรรมดา คนน้อยกว่าวันหยุด", "Weekday, quieter than the weekend", "工作日，客流少于周末"), missed_reason: L("ลูกค้าเข้าพร้อมกันหลายกลุ่ม", "Several groups came in at once", "多组顾客同时进店"), competitive: L("ร้านข้าง ๆ ลดราคา", "The store next door is on sale", "隔壁门店正在促销"), present: L("3 คน", "3 people", "3 人"), dayoff: L("1 คน", "1 person", "1 人"), absent: "-", absent_reason: "-", nonpurchase: L("กำลังเทียบหลายแบรนด์\nราคายังสูงไป", "Comparing brands\nPrice too high", "正在比较品牌\n价格偏高"), col_reason: L("ลูกค้าสะดวกสั่งออนไลน์", "Easier to order online", "顾客更方便线上下单") };
  for (const f of o.fields) {
    if (f.type === "auto" || !visible(f, full)) continue;
    const typed = o.answers[f.id]?.v, has = typed !== undefined && typed !== null && typed !== "";
    if (f.slot) slots[f.slot] = has ? typed! : SLOT_NUM[f.slot] ?? words[f.slot] ?? "-";
    else { const value = f.type === "check" ? ({ pass: L("ผ่าน", "Pass", "合格"), fail: L("ไม่ผ่าน", "Fail", "不合格"), na: L("ไม่เกี่ยว", "N/A", "不适用") } as Record<string, string>)[String(full[f.id]?.v)] ?? "" : valueText(f, full[f.id]).split("\n").join(" · "); if (value) extra.push({ label: f.label || "…", value }); }
  }
  const d = Number(day.slice(8, 10)), walkins = slots.walkins === undefined ? null : Number(slots.walkins), purchased = 5;
  return { key: "sample", branch_id: "", branch_name: L("ชื่อสาขา", "Branch name", "门店名称"), location: "LOCATION", brand: o.brand || "BRAND", brand_id: null, day, run_id: null, status: "sent", by: null, at: null,
    sales: dayMath({ day, target: 1_500_000, before: 34_000 * (d - 1), walkin: 45_900, col: 8_500 }), partial: false, purchased, walkins, walkins_auto: false, rate: convRate(walkins, purchased), slots, extra };
}
