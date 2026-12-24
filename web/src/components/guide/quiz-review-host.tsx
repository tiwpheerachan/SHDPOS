"use client";
// เปิดเฉลยย้อนหลังได้จากทุกที่: useAttemptReview.getState().open(id, person?) · ติดตั้งใน GuideHost — ตัวเฉลยโหลดเมื่อเปิด
import dynamic from "next/dynamic";
import { create } from "zustand";

const AttemptReviewModal = dynamic(() => import("./quiz").then((m) => m.AttemptReviewModal), { ssr: false });
export const useAttemptReview = create<{ id: string | null; person: string; open: (id: string, person?: string) => void; close: () => void }>((set) => ({
  id: null, person: "me", open: (id, person = "me") => set({ id, person }), close: () => set({ id: null }),
}));
export function AttemptReviewHost() {
  const { id, person, close } = useAttemptReview();
  return id ? <AttemptReviewModal key={id} attemptId={id} person={person} onClose={close} /> : null;
}
