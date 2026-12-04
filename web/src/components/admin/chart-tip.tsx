"use client";
// =====================================================================
// กล่องสรุปเมื่อชี้/แตะกราฟ (ใช้ร่วมทุกกราฟในหน้าลูกค้า)
//   เมาส์: ชี้ = เห็นสรุป · คลิก = ทำงานปกติ (เจาะดู)
//   มือถือ/แท็บเล็ต: แตะครั้งแรก = เห็นสรุป (มีปุ่ม "ดูรายละเอียด") · แตะซ้ำที่เดิม = เจาะดู · แตะที่อื่น = ปิด
//   ใส่ <TipLayer /> ครั้งเดียวต่อหน้า แล้วกระจาย {...tip(id, content)} ใส่ element ที่ต้องการ
// =====================================================================
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Info } from "lucide-react";
import { tr } from "@/lib/i18n/tr";

export type TipContent = {
  title: string;
  color?: string;                                // สีของสิ่งที่ชี้ (แสดงเป็นจุดสี)
  rows?: { label: string; value: string; color?: string; strong?: boolean }[];
  note?: string;                                 // ความหมาย / วิธีอ่าน
  action?: string;                               // ข้อความปุ่ม (มือถือ) เช่น "ดูรายชื่อ"
};
type State = { id: string; c: TipContent; x: number; y: number; touch: boolean; run?: () => void } | null;

let state: State = null;
let lastPointer = "mouse";
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** กระจายใส่ element: {...tip("seg-vip", { title, rows, note }, () => drill())} */
export function tip(id: string, c: TipContent, run?: () => void) {
  return {
    onPointerDown: (e: React.PointerEvent) => { lastPointer = e.pointerType; },
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") set({ id, c, x: e.clientX, y: e.clientY, touch: false, run }); },
    onPointerMove: (e: React.PointerEvent) => { if (e.pointerType === "mouse" && state?.id === id) set({ ...state, x: e.clientX, y: e.clientY }); },
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse" && state?.id === id) set(null); },
    onClickCapture: (e: React.MouseEvent) => {
      if (lastPointer === "mouse") { set(null); return; }
      if (state?.id === id) { set(null); return; }        // แตะซ้ำ → ปล่อยให้คลิกทำงาน (เจาะดู)
      e.preventDefault(); e.stopPropagation();
      const r = (e.currentTarget as Element).getBoundingClientRect();
      set({ id, c, x: r.left + r.width / 2, y: r.top, touch: true, run });
    },
  };
}

export function TipLayer() {
  const s = useSyncExternalStore(subscribe, () => state, () => null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 260, h: 120 });
  useEffect(() => { if (box.current) { const r = box.current.getBoundingClientRect(); setSize({ w: r.width, h: r.height }); } }, [s?.id, s?.c]);
  useEffect(() => {
    if (!s?.touch) return;
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setTimeout(() => { if (state?.touch && state.id === s.id) set(null); }, 0); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") set(null); };
    document.addEventListener("pointerdown", close, true); document.addEventListener("keydown", k);
    window.addEventListener("scroll", () => set(null), { once: true, capture: true });
    return () => { document.removeEventListener("pointerdown", close, true); document.removeEventListener("keydown", k); };
  }, [s?.touch, s?.id]);
  useEffect(() => {
    if (!s || s.touch) return;
    const hide = () => set(null);
    window.addEventListener("scroll", hide, { capture: true, passive: true }); window.addEventListener("blur", hide);
    return () => { window.removeEventListener("scroll", hide, { capture: true }); window.removeEventListener("blur", hide); };
  }, [s?.id, s?.touch]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s || typeof document === "undefined") return null;
  const vw = window.innerWidth, vh = window.innerHeight, pad = 10;
  let left = s.touch ? s.x - size.w / 2 : s.x + 14, top = s.touch ? s.y - size.h - 10 : s.y + 16;
  if (left + size.w > vw - pad) left = s.touch ? vw - pad - size.w : s.x - size.w - 14;
  if (left < pad) left = pad;
  if (top + size.h > vh - pad) top = s.y - size.h - 12;
  if (top < pad) top = s.touch ? s.y + 34 : pad;
  const c = s.c;
  return createPortal(
    <div ref={box} role="tooltip" className={`fixed z-[120] w-max max-w-[300px] rounded-2xl border border-line bg-surface/95 backdrop-blur shadow-pop px-3.5 py-3 text-[12px] animate-pop ${s.touch ? "" : "pointer-events-none"}`} style={{ left, top }}>
      <p className="flex items-center gap-2 font-semibold text-[12.5px]">{c.color ? <i className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: c.color }} /> : null}{c.title}</p>
      {c.rows?.length ? (
        <dl className="mt-2 space-y-1">
          {c.rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-5">
              <dt className="text-muted flex items-center gap-1.5">{r.color ? <i className="h-2 w-2 rounded-sm" style={{ background: r.color }} /> : null}{r.label}</dt>
              <dd className={`tnum ${r.strong ? "font-semibold text-[13px]" : ""}`}>{r.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {c.note ? <p className="mt-2 pt-2 border-t border-line/70 text-[11.5px] text-muted leading-relaxed">{c.note}</p> : null}
      {s.run ? (
        s.touch
          ? <button onClick={() => { const run = s.run; set(null); run?.(); }} className="mt-2.5 w-full h-8 rounded-lg bg-ink text-surface text-[12px] inline-flex items-center justify-center gap-1">{c.action ?? tr("ดูรายละเอียด", "View details", "查看详情")}<ArrowRight size={12} /></button>
          : <p className="mt-2 text-[11px] text-muted flex items-center gap-1"><ArrowRight size={11} />{c.action ?? tr("คลิกเพื่อดูรายละเอียด", "Click for details", "点击查看详情")}</p>
      ) : null}
    </div>,
    document.body,
  );
}

/** ปุ่ม ⓘ วิธีอ่านกราฟ + ความหมายของสี (ชี้/แตะ) */
export function HowToRead({ id, title, note, legend }: { id: string; title: string; note?: string; legend?: { color: string; label: string; meaning?: string }[] }) {
  return (
    <span {...tip(`how-${id}`, { title, note, rows: legend?.map((l) => ({ label: l.label, value: l.meaning ?? "", color: l.color })) })}
      onClick={(e) => e.stopPropagation()} role="button" tabIndex={0} aria-label={title}
      className="inline-grid place-items-center h-5 w-5 rounded-full text-muted hover:text-ink hover:bg-surface2 cursor-help align-middle">
      <Info size={13} />
    </span>
  );
}

/** แถบอธิบายสีใต้กราฟ (เห็นตลอด ไม่ต้องชี้) */
export function Legend({ items }: { items: { color: string; label: ReactNode }[] }) {
  return <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-muted">{items.map((x, i) => <span key={i} className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: x.color }} />{x.label}</span>)}</div>;
}
