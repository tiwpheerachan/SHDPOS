// แบบฟอร์มในมุมของสาขาหนึ่ง (ก่อนส่ง) — ค่าที่หัวหน้าตั้ง ยอดขาย เป้า และจำนวนลูกค้าเป็นของสาขานั้นจริง ช่องที่พนักงานกรอกเว้นว่าง
import type { DailyReport } from "./daily-report";
import { reportBase } from "./daily-fill";
import { compute, forBranch, type CalcBase } from "./form-calc";
import type { Answers, FormField, FormLayout, FormStyle, Visibility } from "./forms";

export type LookForm = { id: string | null; name: string; description: string; fields: FormField[]; pass_pct: number; layout: FormLayout; style: FormStyle; cover: string | null; visibility: Visibility; brand_id: string | null };
export type BranchLook = {
  branch: { id: string; name: string }; day: string; metrics: Record<string, number | null>; /** ใบที่มีแต่ยอดจากระบบ (Daily Sales Report) */ report: DailyReport | null;
  /** จำนวนลูกค้าที่แตะบันทึกไว้ (ตามชนิดการเติม) */ prefill: Record<string, string | number>; /** คนเปิดเห็นยอดขายได้ */ money: boolean;
  people: { id: string; name: string }[]; to: { names: string[]; assigner: boolean } | null; form: LookForm | null;
};
/** คำถามฉบับของสาขานี้ */
export const lookFields = (fields: FormField[], k: BranchLook) => forBranch(fields, k.branch.id);
/** คำตอบที่ระบบเติมให้ตั้งแต่เปิดฟอร์ม + ที่ลองกรอก */
export function lookAnswers(fields: FormField[], k: BranchLook, typed: Answers): Answers {
  const out: Answers = {};
  for (const f of fields) { const v = f.prefill === "today" ? k.day : f.prefill ? k.prefill[f.prefill] : undefined; if (v !== undefined && v !== "") out[f.id] = { v }; }
  return { ...out, ...typed };
}
export const lookBase = (k: BranchLook): CalcBase => (k.report ? { day: k.day, metrics: { ...k.metrics, ...reportBase(k.report).metrics } } : { day: k.day, metrics: k.metrics });
export const lookAuto = (fields: FormField[], k: BranchLook, a: Answers) => compute(fields, a, lookBase(k)).out;
