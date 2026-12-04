// ข้อมูลการเรียนของฉันจากเซิร์ฟเวอร์ (ความคืบหน้า · คะแนนดีสุด · งานที่ต้องเรียน) + ส่งความคืบหน้า
//   ไม่ได้ล็อกอิน/โหมดสาธิต (API 401) = ใช้คู่มือได้ตามปกติ แค่ไม่บันทึกประวัติฝั่งเซิร์ฟเวอร์
import { create } from "zustand";

export type Required = { id: string; title: string; topics: string[]; pass_pct: number; require_quiz: boolean; due_date: string | null };
export type Best = { pct: number; passed: boolean; at: string; attempts: number; attempt_id: string };
export type Progress = { topic_id: string; status: "started" | "completed"; last_step: number; steps: number; completed_at: string | null };
type S = {
  loaded: boolean; online: boolean; manage: boolean;
  progress: Record<string, Progress>; best: Record<string, Best>; required: Required[]; qcount: Record<string, number>;
  quizTopic: string | null;
  load: () => Promise<void>;
  openQuiz: (topic: string | null) => void;
};
export const useLearning = create<S>((set) => ({
  loaded: false, online: false, manage: false, progress: {}, best: {}, required: [], qcount: {}, quizTopic: null,
  load: async () => {
    try {
      const r = await fetch("/api/guide?kind=me", { cache: "no-store" });
      if (!r.ok) { set({ loaded: true, online: false }); return; }
      const j = await r.json();
      set({ loaded: true, online: true, manage: !!j.manage, required: j.required ?? [], best: j.best ?? {}, qcount: j.qcount ?? {},
        progress: Object.fromEntries((j.progress ?? []).map((p: Progress) => [p.topic_id, p])) });
    } catch { set({ loaded: true, online: false }); }
  },
  openQuiz: (topic) => set({ quizTopic: topic }),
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
export function topicStatus(id: string, s: Pick<S, "required" | "progress" | "best">) {
  const req = s.required.filter((r) => r.topics.includes(id));
  const pass = req.length ? Math.max(...req.map((r) => r.pass_pct)) : null;
  const needQuiz = req.some((r) => r.require_quiz);
  const due = req.map((r) => r.due_date).filter(Boolean).sort()[0] ?? null;
  const learned = s.progress[id]?.status === "completed";
  const b = s.best[id];
  const passed = !!b && (pass == null ? b.passed : b.pct >= pass);
  const done = learned && (!needQuiz || passed);
  return { required: req.length > 0, pass, needQuiz, due, learned, best: b, passed, done };
}
