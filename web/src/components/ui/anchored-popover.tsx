"use client";
// กล่องเล็กใต้ปุ่ม (แจ้งเตือน ฯลฯ) — แสดงผ่าน portal ที่ body จึงไม่ติดกรอบแก้วของแถบหัว (backdrop-filter ทำให้ fixed เพี้ยน)
//   กดที่ว่าง / Esc / เลื่อนหน้าจอ / ย่อขยายจอ = ปิด · จัดตำแหน่งชิดขวาใต้ปุ่ม (ที่ว่างด้านล่างน้อย = ขึ้นเหนือปุ่ม) ไม่ล้นจอ · มือถือกว้างเกือบเต็มจอ
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

export function AnchoredPopover({ open, anchor, onClose, width = 360, children, label, guide }: {
  open: boolean; anchor: RefObject<HTMLElement>; onClose: () => void; width?: number; children: ReactNode; label?: string; /** data-guide ของกล่อง (คู่มือชี้ได้) */ guide?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; max: number; left: number; w: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const a = anchor.current?.getBoundingClientRect(); if (!a) return;
      const vw = window.innerWidth, w = Math.min(width, vw - 16);
      const left = Math.max(8, Math.min(a.right - w, vw - w - 8));
      const below = window.innerHeight - a.bottom - 16, above = a.top - 16, up = below < 320 && above > below;
      setPos({ ...(up ? { bottom: window.innerHeight - a.top + 8 } : { top: a.bottom + 8 }), max: Math.max(160, up ? above : below), left, w });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, anchor, width]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("touchstart", down); document.removeEventListener("keydown", key); };
  }, [open, onClose, anchor]);

  if (!open || !pos || typeof document === "undefined") return null;
  return createPortal(
    <div ref={box} role="dialog" aria-label={label} data-guide={guide} style={{ position: "fixed", top: pos.top, bottom: pos.bottom, maxHeight: `min(72vh, 560px, ${pos.max}px)`, left: pos.left, width: pos.w, zIndex: 80 }}
      className="flex flex-col rounded-2xl border border-line bg-surface shadow-xl overflow-hidden origin-top-right animate-[popIn_.14s_ease-out]">
      <style>{`@keyframes popIn{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}`}</style>
      {children}
    </div>,
    document.body,
  );
}
