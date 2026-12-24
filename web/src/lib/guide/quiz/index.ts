// รวมคลังข้อสอบมาตรฐานทุกไฟล์ (ใช้ทั้งฝั่งเว็บและเซิร์ฟเวอร์ — เซิร์ฟเวอร์ตรวจคำตอบ ไม่ส่งเฉลยไปเบราว์เซอร์ก่อนส่ง)
import type { QuizBank, QuizQuestion } from "./types";
import { BANK as CORE } from "./core";
import { BANK as COMMERCE } from "./commerce";
import { BANK as OPS } from "./ops";
import { BANK as POS_MORE } from "./pos-more";
import { BANK as SYSTEM } from "./system";
import { BANK as LEARNING } from "./learning";
import { BANK as AIQ } from "./ai";
import { BANK as TABSQ } from "./tabs";
import { BANK as TAXQ } from "./taxinv";
import { BANK as CHATQ } from "./chat";
import { BANK as JOBSQ } from "./jobs";

const merged: QuizBank = {};
for (const b of [CORE, COMMERCE, OPS, POS_MORE, SYSTEM, LEARNING, AIQ, TABSQ, TAXQ, CHATQ, JOBSQ]) for (const [k, v] of Object.entries(b)) merged[k] = [...(merged[k] ?? []), ...v];
export const QUIZ_BANK = merged;
export const builtinQuestions = (topicId: string): (QuizQuestion & { id: string })[] => (merged[topicId] ?? []).map((q, i) => ({ ...q, id: `b:${topicId}:${i}` }));
