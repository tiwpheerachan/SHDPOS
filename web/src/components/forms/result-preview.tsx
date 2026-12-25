"use client";
// ตัวอย่างผลลัพธ์ในหน้าสร้างฟอร์ม — เปลี่ยนตามคำถามและคำตอบที่ลองทันที ไม่มีอะไรถูกบันทึก
import { useDeferredValue, useMemo } from "react";
import { useL } from "@/lib/i18n/provider";
import { bkkToday } from "@/lib/count-schedule";
import { scoreOf, wantsPhoto, type Answers, type FormFile } from "@/lib/forms";
import { resultRows, sampleAnswers, sampleAuto, sampleDaily, sampleFields, type FormResult } from "@/lib/form-result";
import { A4Frame } from "./a4-frame";
import { DAILY_W, DailySheet, saveXlsx } from "./daily-sheet-view";
import { lookAnswers, lookAuto, lookFields, type BranchLook, type LookForm } from "@/lib/form-look";
import { fillDaily } from "@/lib/daily-fill";
import { answerText } from "./form-text";
import { A4_W, ResultSheet } from "./result-sheet";

export function ResultPreview({ d: live, answers: a0, files, brand, look = null }: { d: Omit<LookForm, "id" | "brand_id">; answers: Answers; files: FormFile[]; brand: string; /** ข้อมูลของสาขาจริง (ไม่มี = ข้อมูลสมมติ) */ look?: BranchLook | null }) {
  const L = useL(), d = useDeferredValue(live), a = useDeferredValue(a0), day = look?.day ?? bkkToday(), daily = d.layout === "daily_sales";
  const r = useMemo(() => {
    if (!daily) return null; if (!look) return sampleDaily({ fields: d.fields, answers: a, day, brand, L }); if (!look.report) return null;
    const fields = sampleFields(lookFields(d.fields, look)); return fillDaily({ ...look.report, brand: brand || look.report.brand }, fields, lookAnswers(fields, look, a), (f, x) => answerText(f, x, L));
  }, [daily, d.fields, a, day, brand, L, look]);
  const x = useMemo<FormResult | null>(() => {
    if (daily) return null;
    const fields = sampleFields(look ? lookFields(d.fields, look) : d.fields), full = look ? lookAnswers(fields, look, a) : sampleAnswers(fields, a, day, L), s = scoreOf(d.fields, full, d.pass_pct), photos: Record<string, string[]> = {};
    for (const f of d.fields) { const got = files.filter((p) => p.field_id === f.id && p.url).map((p) => p.url!); if (got.length) photos[f.id] = got; else if (f.type === "photo" || wantsPhoto(f)) photos[f.id] = Array.from({ length: f.photo_min ?? 1 }, () => ""); }
    const pub = d.visibility === "public";
    return { form: d.name || L("ชื่อแบบฟอร์ม", "Form name", "表单名称"), branch: pub ? null : look?.branch.name ?? L("ชื่อสาขา", "Branch name", "门店名称"), brand: brand || null, day, by: pub ? null : L("ชื่อพนักงาน", "Staff name", "员工姓名"), at: null, reviewed_by: null,
      score: s.pct === null ? null : { pct: s.pct, score: s.score, max: s.max, passed: s.passed, pass_pct: d.pass_pct }, style: d.style, rows: resultRows({ fields, answers: full, auto: look ? lookAuto(fields, look, full) : sampleAuto(fields, full, day), failed: s.failed, photos }) };
  }, [daily, d, a, files, day, brand, L, look]);
  const file = `${L("ตัวอย่าง", "sample", "示例")}-${(d.name || "form").replace(/[\\/:*?"<>|\s]+/g, "-")}`;
  const notes = <p className="text-[12.5px] text-muted">{look ? L("ยอดขาย เป้า และค่าที่ตั้งไว้เป็นของสาขานี้จริง ช่องที่พนักงานต้องกรอกเว้นว่างไว้", "Sales, targets and set values are this branch's real ones. Cells staff fill in are left blank.", "销售额、目标与设定值为该门店真实数据，员工填写的单元格留空") : L("ตัวเลขและคำตอบเป็นค่าสมมติ กด “ลองตอบ” เพื่อใส่คำตอบเอง", "Numbers and answers are made up. Press Try it to put in your own.", "数字与答案均为虚构，点击「试答」可填入自己的答案")}{d.visibility === "public" ? "" : L(" ลิงก์แชร์สร้างได้จากใบจริงหลังสาขาส่งแล้ว", " You can create a share link from the real result once a branch submits.", " 门店提交后，可在真实结果中创建分享链接。")}</p>;
  return r ? <A4Frame margin={7} min={0.28} width={DAILY_W + 24} file={file} notes={notes} excel={() => saveXlsx([r])}><div style={{ padding: 12 }}><p style={{ fontSize: 15, color: "#66666f", padding: "2px 0 8px" }}>{look ? L("ตัวอย่างก่อนส่ง ยังไม่ใช่รายงานจริง", "Preview only, not a submitted report", "仅为预览，非正式报告") : L("ตัวอย่าง ข้อมูลสมมติ", "Sample with made-up data", "示例，数据为虚构")}</p><DailySheet r={r} /></div></A4Frame>
    : x ? <A4Frame min={0.28} width={A4_W} file={file} notes={notes}><ResultSheet r={x} sample /></A4Frame> : null;
}
