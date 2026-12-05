// สถานะคู่มือ: หัวข้อที่กำลังสอน + ขั้นปัจจุบัน + แผงเลือกเรื่อง + เรื่องที่เรียนจบแล้ว (จำในเครื่อง)
import { create } from "zustand";
import { persist } from "zustand/middleware";

type GuideState = {
  topicId: string | null;
  step: number;
  pickerOpen: boolean;
  done: Record<string, string>; // topicId → วันที่เรียนจบ (ISO)
  seenPages: Record<string, true>; // หน้าที่เคยเห็นจุดแนะนำ "มีคู่มือ" แล้ว
  mode: "explain" | "practice"; setMode: (m: "explain" | "practice") => void; // อธิบาย / พาทำ (ไม่บันทึกจริง)
  voice: boolean; rate: number; // โหมดลำโพง (อ่านออกเสียงทุกขั้น) · ความเร็วเสียง
  setVoice: (v: boolean) => void; setRate: (r: number) => void;
  start: (id: string, step?: number) => void;
  go: (step: number) => void;
  stop: (finished?: boolean) => void;
  setPicker: (v: boolean) => void;
  markSeen: (page: string) => void;
  reset: () => void;
};

export const useGuide = create<GuideState>()(persist((set, get) => ({
  topicId: null, step: 0, pickerOpen: false, done: {}, seenPages: {}, voice: false, rate: 1, mode: "explain",
  setMode: (m) => set({ mode: m }),
  setVoice: (v) => set({ voice: v }), setRate: (r) => set({ rate: r }),
  start: (id, step = 0) => set({ topicId: id, step, pickerOpen: false }),
  go: (step) => set({ step }),
  stop: (finished) => { const id = get().topicId; set({ topicId: null, step: 0, ...(finished && id ? { done: { ...get().done, [id]: new Date().toISOString() } } : {}) }); },
  setPicker: (v) => set({ pickerOpen: v }),
  markSeen: (page) => set({ seenPages: { ...get().seenPages, [page]: true } }),
  reset: () => set({ done: {}, seenPages: {} }),
}), {
  name: "shdpos.guide",
  // จำเฉพาะความคืบหน้า + หัวข้อที่สอนค้างอยู่ (เปลี่ยนหน้า/รีเฟรชแล้วสอนต่อได้)
  partialize: (s) => ({ done: s.done, seenPages: s.seenPages, topicId: s.topicId, step: s.step, voice: s.voice, rate: s.rate, mode: s.mode }),
}));
