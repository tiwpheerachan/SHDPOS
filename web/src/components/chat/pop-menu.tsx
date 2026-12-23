"use client";
// เมนูลอยที่ไม่มีวันเลยกรอบ — วาดนอกแผง (portal) แล้วขยับให้อยู่ในจอเสมอ · ปิดด้วย Esc / กดที่อื่น / เลื่อน
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";

export type PopAt = { left: number; right: number; top: number; bottom: number };
export const atOf = (el: Element): PopAt => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
export const atPoint = (x: number, y: number): PopAt => ({ left: x, right: x, top: y, bottom: y });

export function PopMenu({ at, end = false, up = false, width = 208, role = "menu", label, onClose, children, className, "data-guide": guide }: { at: PopAt; /** ชิดขวาของปุ่ม */ end?: boolean; /** เปิดขึ้นบนก่อน */ up?: boolean; width?: number; role?: "menu" | "dialog"; label?: string; onClose: () => void; children: ReactNode; className?: string; "data-guide"?: string }) {
  const box = useRef<HTMLDivElement>(null), [pos, setPos] = useState<{ x: number; y: number } | null>(null), close = useRef(onClose); close.current = onClose;
  useLayoutEffect(() => {
    const el = box.current!, back = document.activeElement as HTMLElement | null;
    const place = () => {
      const w = el.offsetWidth, h = el.offsetHeight, m = 8, vw = window.innerWidth, vh = window.innerHeight;
      const x = Math.min(vw - w - m, Math.max(m, end ? at.right - w : at.left)), over = at.top - h - 4, under = at.bottom + 4;
      const y = up ? (over >= m ? over : under) : under + h <= vh - m ? under : over;
      setPos({ x, y: Math.min(Math.max(m, vh - h - m), Math.max(m, y)) });
    };
    place(); const ro = new ResizeObserver(place); ro.observe(el);
    el.querySelector<HTMLElement>("button:not(:disabled),input")?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); back?.focus?.({ preventScroll: true }); }
      else if (role === "menu" && (e.key === "ArrowDown" || e.key === "ArrowUp")) { const b = [...el.querySelectorAll<HTMLElement>("button:not(:disabled)")], i = b.indexOf(document.activeElement as HTMLElement); e.preventDefault(); b[(i + (e.key === "ArrowDown" ? 1 : -1) + b.length) % b.length]?.focus(); }
    };
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!el.contains(t) && !(back?.tagName === "BUTTON" && back.contains(t))) close.current(); }, wheel = (e: Event) => { if (!el.contains(e.target as Node)) close.current(); }, size = () => close.current();
    window.addEventListener("keydown", key, true); window.addEventListener("pointerdown", down, true); window.addEventListener("wheel", wheel, { capture: true, passive: true }); window.addEventListener("resize", size);
    return () => { ro.disconnect(); window.removeEventListener("keydown", key, true); window.removeEventListener("pointerdown", down, true); window.removeEventListener("wheel", wheel, true); window.removeEventListener("resize", size); };
  }, [at, end, up, role]);
  return createPortal(<div ref={box} role={role} aria-label={label} data-guide={guide} style={{ width: `min(${width}px, calc(100vw - 16px))`, left: pos?.x ?? 0, top: pos?.y ?? 0, visibility: pos ? "visible" : "hidden" }} className={clsx("fixed z-[80] max-h-[calc(100dvh-16px)] overflow-y-auto rounded-xl border border-line bg-surface shadow-xl p-1 text-[12.5px] no-print", className)}>{children}</div>, document.body);
}
