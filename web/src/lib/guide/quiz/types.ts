// ข้อสอบท้ายบท (คู่มือ) — คลังในโค้ด (ข้อสอบมาตรฐาน) + ข้อสอบที่ผู้ดูแลเพิ่มเอง (ฐานข้อมูล guide_questions)
import type { T3 } from "../types";

export type QuizQuestion = {
  /** คำถาม */
  q: T3;
  /** ตัวเลือก 2–5 ข้อ */
  choices: T3[];
  /** ลำดับตัวเลือกที่ถูก (เริ่ม 0) */
  answer: number;
  /** เฉลย/เหตุผล แสดงหลังส่งคำตอบ */
  explain: T3;
};

/** topicId → ข้อสอบของบทนั้น (แนะนำ 4–6 ข้อ อิงเนื้อหาในขั้นตอนของบท) */
export type QuizBank = Record<string, QuizQuestion[]>;
