"use client";

import { usePathname } from "next/navigation";
import { create } from "zustand";
import { nanoid } from "nanoid";
import { Toast, type ToastTone } from "./ui";

interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  body?: string;
  /** แจ้งเตือนเรื่องเดียวกันมาใหม่ = แทนที่อันเดิม ไม่ซ้อนกัน */
  key?: string;
  /** กดที่แถบแล้วทำอะไร */
  onOpen?: () => void;
}

interface ToastState {
  items: ToastItem[];
  push: (t: Omit<ToastItem, "id">, ttl?: number) => void;
  remove: (id: string) => void;
  /** ปิดแถบที่ key ขึ้นต้นด้วยคำนี้ (เรื่องนั้นเปิดดูแล้ว) */
  clear: (prefix: string) => void;
}

export const useToast = create<ToastState>((set, get) => ({
  items: [],
  push: (t, ttl = 3800) => {
    const id = nanoid();
    set((s) => ({ items: [...s.items.filter((i) => !t.key || i.key !== t.key), { ...t, id }] }));
    if (ttl > 0) setTimeout(() => get().remove(id), ttl);
  },
  clear: (prefix) => set((s) => (s.items.some((i) => i.key?.startsWith(prefix)) ? { items: s.items.filter((i) => !i.key?.startsWith(prefix)) } : s)),
  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

export function ToastHost() {
  const { items, remove } = useToast();
  // หน้าขาย: มุมขวาล่างเป็นปุ่มชำระเงิน → แจ้งเตือนย้ายไปฝั่งสินค้า (มือถือ = ด้านบน)
  const selling = usePathname() === "/pos/sell";
  return (
    <div className={`fixed z-[60] flex flex-col gap-2 no-print ${selling ? "top-16 inset-x-3 items-center md:top-auto md:inset-x-auto md:bottom-4 md:left-4 md:items-start" : "bottom-4 right-4 items-end"}`}>
      {items.map((t) => (
        <Toast key={t.id} tone={t.tone} title={t.title} body={t.body} onOpen={t.onOpen ? () => { t.onOpen!(); remove(t.id); } : undefined} onClose={() => remove(t.id)} />
      ))}
    </div>
  );
}
