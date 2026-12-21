// ข้อมูลการเรียนของฉันจากเซิร์ฟเวอร์ (ความคืบหน้า · คะแนนดีสุด · งานที่ต้องเรียน) + ส่งความคืบหน้า
//   ไม่ได้ล็อกอิน/โหมดสาธิต (API 401) = ใช้คู่มือได้ตามปกติ แค่ไม่บันทึกประวัติฝั่งเซิร์ฟเวอร์
import { create } from "zustand";
import { exercisesForTopic, pxKey } from "./practice/registry";

export type Required = { id: string; title: string; group: string | null; topics: string[]; pass_pct: number; require_quiz: boolean; require_practice?: boolean; start_date: string | null; due_date: string | null; time_limit_min: number | null; max_attempts: number | null; relearn_on_fail: boolean; question_count: number };
export type Best = { pct: number; passed: boolean; at: string; attempts: number; attempt_id: string; last_pct: number; last_at: string };
export type Progress = { topic_id: string; status: "started" | "completed"; last_step: number; steps: number; completed_at: string | null };
type S = {
  loaded: boolean; online: boolean; manage: boolean; canAdmin: boolean;
  /** เป็นผู้ประเมินของใครบางคน (0172) */
  evaluator: boolean;
  groups: { id: string; name: string; role: "leader" | "member" }[]; upcoming: { id: string; title: string; start_date: string | null; topics: number }[];
  progress: Record<string, Progress>; best: Record<string, Best>; required: Required[]; qcount: Record<string, number>;
  rules: Record<string, { pass_pct: number; min_correct: number | null; question_count: number | null }>;
  pending: Record<string, number>;
  reviewed: { attempt_id: string; topic_id: string; pct: number; points: number; max_points: number; passed: boolean; grader: string | null; graded_at: string; items: { q: [string, string, string]; answer: string; points: number | null; max: number; comment: string | null }[] }[];
  quizTopic: string | null; practiceId: string | null; practiceExam: boolean;
  /** exam = โหมดสอบภาคปฏิบัติ (ไม่มีตัวช่วย ไม่ผ่านต้องเริ่มใหม่) */
  openPractice: (id: string | null, exam?: boolean) => void;
  load: () => Promise<void>;
  openQuiz: (topic: string | null) => void;
};
export const useLearning = create<S>((set) => ({
  loaded: false, online: false, manage: false, canAdmin: false, evaluator: false, groups: [], upcoming: [], rules: {}, pending: {}, reviewed: [], progress: {}, best: {}, required: [], qcount: {}, quizTopic: null, practiceExam: false, practiceId: null,
  load: async () => {
    try {
      const r = await fetch("/api/guide?kind=me", { cache: "no-store" });
      if (!r.ok) { set({ loaded: true, online: false }); return; }
      const j = await r.json();
      set({ loaded: true, online: true, manage: !!j.manage, canAdmin: !!j.canAdmin, evaluator: !!j.evaluator, groups: j.groups ?? [], upcoming: j.upcoming ?? [], required: j.required ?? [], best: j.best ?? {}, qcount: j.qcount ?? {}, rules: j.rules ?? {}, pending: j.pending ?? {}, reviewed: j.reviewed ?? [],
        progress: Object.fromEntries((j.progress ?? []).map((p: Progress) => [p.topic_id, p])) });
    } catch { set({ loaded: true, online: false }); }
  },
  openQuiz: (topic) => set({ quizTopic: topic }),
  openPractice: (id, exam = false) => set({ practiceId: id, practiceExam: !!id && exam }),
}));

let timer: ReturnType<typeof setTimeout> | null = null;
/** ส่งความคืบหน้า (หน่วง 0.8 วิ ยกเว้นตอนเริ่ม/จบ) */
export function reportProgress(topic_id: string, step: number, opts: { start?: boolean; completed?: boolean } = {}) {
  if (!useLearning.getState().online) return;
  const send = () => void fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "progress", topic_id, step, ...opts }) })
    .then(() => (opts.completed ? useLearning.getState().load() : undefined)).catch(() => {});
  if (timer) clearTimeout(timer);
  if (opts.start || opts.completed) send(); else timer = setTimeout(send, 800);
}

/** สถานะของบทสำหรับฉัน: งานที่กำหนด (เกณฑ์สูงสุด) · เรียนแล้ว · สอบผ่าน */
export function topicStatus(id: string, s: Pick<S, "required" | "progress" | "best"> & { rules?: S["rules"] }) {
  const req = s.required.filter((r) => r.topics.includes(id));
  const rule = s.rules?.[id];
  const pass = req.length ? rule?.pass_pct ?? Math.max(...req.map((r) => r.pass_pct)) : null;
  const minCorrect = req.length ? rule?.min_correct ?? null : null;
  const pr = s.progress[id];
  const stepPct = pr ? (pr.status === "completed" ? 100 : Math.round(((pr.last_step + 1) / Math.max(1, pr.steps)) * 100)) : 0;
  const needQuiz = req.some((r) => r.require_quiz);
  const due = req.map((r) => r.due_date).filter(Boolean).sort()[0] ?? null;
  const learned = s.progress[id]?.status === "completed";
  const b = s.best[id];
  const passed = !!b && b.passed; // เซิร์ฟเวอร์ตัดสินตามเกณฑ์ปัจจุบัน (รายบท/ภาพรวม/ข้อถูกขั้นต่ำ)
  const done = learned && (!needQuiz || passed);
  // ไม่ผ่านครั้งล่าสุด + งานตั้ง "ต้องเรียนใหม่" + ยังไม่ได้เรียนจบหลังสอบครั้งนั้น
  const relearn = !!b && !passed && req.some((r) => r.relearn_on_fail) && (!s.progress[id]?.completed_at || s.progress[id]!.completed_at! < b.last_at);
  // แบบฝึกจำลอง (ถ้างานกำหนดให้ต้องผ่าน)
  const exs = exercisesForTopic(id); const needPractice = exs.length > 0 && req.some((r) => r.require_practice);
  const practiceBest = exs.map((e) => s.best[pxKey(e.id)]?.pct).filter((x): x is number => x != null);
  const practice = practiceBest.length ? Math.max(...practiceBest) : null;
  const practiced = !needPractice || (practice != null && practice >= Math.max(pass ?? 0, ...exs.map((e) => e.pass_pct)));
  const doneAll = done && practiced;
  const overdue = !doneAll && !!due && due < new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  return { required: req.length > 0, pass, needQuiz, due, learned, best: b, passed, done: doneAll, relearn, overdue, needPractice, practice, practiced, exercises: exs, minCorrect, stepPct, started: !!pr };
}
