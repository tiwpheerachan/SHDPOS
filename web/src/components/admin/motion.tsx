"use client";
// animation เล็ก ๆ ที่ใช้ร่วมกันในแดชบอร์ด (ตัวเลขนับขึ้น / กราฟค่อย ๆ วาด) — เคารพการตั้งค่าลดการเคลื่อนไหว
import { useEffect, useState } from "react";

export const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** ตัวเลขนับขึ้นจาก 0 → target (ease-out) */
export function useCountUp(target: number, delay = 0, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reducedMotion()) { setV(target); return; }
    let raf = 0; const t0 = performance.now() + delay;
    const tick = (t: number) => { const p = Math.min(1, Math.max(0, (t - t0) / ms)); setV(target * (1 - Math.pow(1 - p, 4))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target, delay, ms]);
  return v;
}

/** false → true หลังเฟรมแรก ใช้สั่ง CSS transition (ความกว้าง/วงกลม) ให้เริ่มวาด */
export function useArmed(delay = 0) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), reducedMotion() ? 0 : 60 + delay); return () => clearTimeout(t); }, [delay]);
  return on;
}

export function CountUp({ value, delay = 0, format = (n: number) => Math.round(n).toLocaleString("th-TH") }: { value: number; delay?: number; format?: (n: number) => string }) {
  const v = useCountUp(value, delay);
  return <>{format(v)}</>;
}

export const EASE = "cubic-bezier(.22,1,.36,1)";
