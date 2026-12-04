// ข้อสอบท้ายบท (คู่มือ) — คลังในโค้ด (ข้อสอบมาตรฐาน) + ข้อสอบที่หัวหน้า/ผู้ดูแลเพิ่มเอง (ฐานข้อมูล guide_questions)
//   ชนิดข้อสอบ:
//     ตัวเลือกเดียว (ค่าเริ่มต้น) — q · choices 2–5 · answer · explain   ← ใช้แบบ "สถานการณ์" ได้: q เล่าเหตุการณ์จริงหน้าร้าน แล้วถามว่าควรทำอะไร
//     เรียงลำดับ (type:"order") — q · items = ขั้นตอนตามลำดับที่ถูก (3–6 ขั้น) · explain   ← ระบบสลับให้ผู้สอบเรียงเอง ตรวจว่าเรียงตรงทั้งหมด
import type { T3 } from "../types";

export type SingleQuestion = {
  type?: "single";
  /** คำถาม (หรือสถานการณ์ + คำถาม) */
  q: T3;
  /** ตัวเลือก 2–5 ข้อ */
  choices: T3[];
  /** ลำดับตัวเลือกที่ถูก (เริ่ม 0) */
  answer: number;
  /** เฉลย/เหตุผล แสดงหลังส่งคำตอบ */
  explain: T3;
};
export type OrderQuestion = {
  type: "order";
  q: T3;
  /** ขั้นตอนเรียงตามลำดับที่ถูกต้อง 3–6 ขั้น */
  items: T3[];
  explain: T3;
};
export type QuizQuestion = SingleQuestion | OrderQuestion;

/** topicId → ข้อสอบของบทนั้น (แนะนำ 5–8 ข้อ: ผสมสถานการณ์ + เรียงลำดับ อิงเนื้อหาในขั้นตอนของบท) */
export type QuizBank = Record<string, QuizQuestion[]>;
