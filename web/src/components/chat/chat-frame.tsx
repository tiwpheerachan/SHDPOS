"use client";
// กรอบแผงแชทลอย: ลากขอบ/มุมเพื่อขยาย ลากแถบหัวเพื่อย้าย ลากเส้นกลางเพื่อแบ่งรายการห้องกับบทสนทนา — จำขนาดไว้ในเครื่องนี้
//   ระหว่างลากเขียน style ตรงที่กรอบ (ไม่วาดแชทใหม่ทุกพิกเซล) แล้วค่อยเก็บค่าตอนปล่อย
import { useEffect, useRef, useState, type PointerEvent as PE, type RefObject } from "react";
import { tr } from "@/lib/i18n/tr";

/** r,b = ระยะจากขอบขวา/ล่างของจอ · list = ความกว้างรายการห้อง */
export type Frame = { r: number; b: number; w: number; h: number; list: number };
export const TWO_PANE = 720;
const KEY = "chat-frame", GAP = 8, MIN_W = 340, MIN_H = 380, LIST = [240, 480] as const;
const mid = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const base = (): Frame => ({ r: 16, b: 16, w: 410, h: Math.min(720, innerHeight - 90), list: 320 });
/** ให้อยู่ในจอเสมอ (จอเล็กลง/หมุนจอ) */
export function fit(f: Frame, vw: number, vh: number): Frame {
  const w = mid(f.w, Math.min(MIN_W, vw - GAP * 2), vw - GAP * 2), h = mid(f.h, Math.min(MIN_H, vh - GAP * 2), vh - GAP * 2);
  return { w, h, r: mid(f.r, GAP, vw - w - GAP), b: mid(f.b, GAP, vh - h - GAP), list: mid(f.list, LIST[0], LIST[1]) };
}
/** ลากไป dx,dy ที่ขอบ dir (n s e w หรือ "move") — ขอบฝั่งตรงข้ามอยู่กับที่ */
export function pull(f: Frame, dir: string, dx: number, dy: number, vw: number, vh: number): Frame {
  if (dir === "move") return fit({ ...f, r: f.r - dx, b: f.b - dy }, vw, vh);
  const o = { ...f }, minW = Math.min(MIN_W, f.w), minH = Math.min(MIN_H, f.h);
  if (dir.includes("w")) o.w = f.w - mid(dx, -(vw - GAP - f.r - f.w), f.w - minW);
  if (dir.includes("e")) { const d = mid(dx, minW - f.w, f.r - GAP); o.w = f.w + d; o.r = f.r - d; }
  if (dir.includes("n")) o.h = f.h - mid(dy, -(vh - GAP - f.b - f.h), f.h - minH);
  if (dir.includes("s")) { const d = mid(dy, minH - f.h, f.b - GAP); o.h = f.h + d; o.b = f.b - d; }
  return o;
}
const read = (): Frame => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (v && ["r", "b", "w", "h", "list"].every((k) => Number.isFinite(v[k]))) return v; } catch { /* ไม่มีที่เก็บ */ } return base(); };

export function useFrame(box: RefObject<HTMLElement>, floating: boolean) {
  const [raw, setRaw] = useState(read), [, redraw] = useState(0), off = useRef<(() => void) | null>(null);
  useEffect(() => { const f = () => redraw((n) => n + 1); window.addEventListener("resize", f); return () => { window.removeEventListener("resize", f); off.current?.(); }; }, []);
  const f = fit(raw, innerWidth, innerHeight), css = (x: Frame) => ({ right: x.r, bottom: x.b, width: x.w, height: x.h });
  const paint = (x: Frame) => { const el = box.current; if (!el) return; el.style.setProperty("--chat-list", `${x.list}px`); if (floating) for (const [k, v] of Object.entries(css(x))) el.style.setProperty(k, `${v}px`); };
  const keep = (x: Frame) => { setRaw(x); try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* ไม่มีที่เก็บ */ } };
  const start = (e: PE, dir: string) => {
    if (e.button || off.current) return; e.preventDefault();
    const from = f, x0 = e.clientX, y0 = e.clientY, id = e.pointerId, room = box.current?.clientWidth ?? from.w; let now = from, two = from.w >= TWO_PANE;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return; const dx = m.clientX - x0, dy = m.clientY - y0;
      now = dir === "list" ? { ...from, list: mid(from.list + dx, LIST[0], Math.max(LIST[0], Math.min(LIST[1], room - 340))) } : pull(from, dir, dx, dy, innerWidth, innerHeight);
      paint(now); if (floating && now.w >= TWO_PANE !== two) { two = !two; setRaw(now); }
    };
    const end = (m?: PointerEvent) => { if (m && m.pointerId !== id) return; off.current?.(); if (now !== from) keep(now); };
    off.current = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); document.body.style.cursor = document.body.style.userSelect = ""; off.current = null; };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
    document.body.style.userSelect = "none"; document.body.style.cursor = dir === "move" ? "grabbing" : dir === "list" ? "col-resize" : `${dir}-resize`;
  };
  return {
    f, two: f.w >= TWO_PANE, start, style: { "--chat-list": `${f.list}px`, ...(floating ? css(f) : {}) } as React.CSSProperties,
    /** ปุ่มขยาย/ย่อ */ toggle: () => keep(fit({ ...f, w: f.w >= TWO_PANE ? 410 : 980 }, innerWidth, innerHeight)),
    reset: () => keep({ ...base(), list: f.list }), step: (dw: number, dh: number) => keep(pull(f, "nw", -dw, -dh, innerWidth, innerHeight)), setList: (n: number) => keep({ ...f, list: mid(n, LIST[0], LIST[1]) }),
    /** ลากที่ว่างบนแถบหัว = ย้าย */
    grab: (e: PE<HTMLElement>) => { const t = e.target as HTMLElement; if (floating && box.current?.contains(t) && t.closest("header") && !t.closest("button,a,input,select,textarea,label,[contenteditable]")) start(e, "move"); },
  };
}
type Api = ReturnType<typeof useFrame>;

const EDGE: [string, string][] = [["n", "top-0 inset-x-3 h-1.5"], ["s", "bottom-0 inset-x-3 h-1.5"], ["w", "left-0 inset-y-3 w-1.5"], ["e", "right-0 inset-y-3 w-1.5"], ["ne", "top-0 right-0 h-3 w-3"], ["sw", "bottom-0 left-0 h-3 w-3"], ["se", "bottom-0 right-0 h-3 w-3"]];
export function FrameHandles({ api }: { api: Api }) {
  const tip = tr("ลากเพื่อปรับขนาด ดับเบิลคลิกเพื่อกลับขนาดเดิม", "Drag to resize, double-click to reset", "拖动调整大小，双击恢复默认");
  return <div className="hidden sm:block">
    {EDGE.map(([d, c]) => <span key={d} data-edge={d} aria-hidden onPointerDown={(e) => api.start(e, d)} onDoubleClick={api.reset} className={`absolute z-50 touch-none ${c}`} style={{ cursor: `${d}-resize` }} />)}
    <button type="button" data-edge="nw" data-guide="chat-resize" aria-label={tr("ปรับขนาดหน้าต่างแชท ใช้ปุ่มลูกศรได้", "Resize chat window, arrow keys work", "调整聊天窗口大小，可用方向键")} title={tip} onPointerDown={(e) => api.start(e, "nw")} onDoubleClick={api.reset}
      onKeyDown={(e) => { const d = ({ ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); api.step(...d); } }}
      className="group/grip absolute z-50 left-0 top-0 h-4 w-4 touch-none cursor-nw-resize rounded-tl-2xl outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><span className="absolute left-[5px] top-[5px] h-2 w-2 rounded-tl-[5px] border-l-2 border-t-2 border-muted/40 group-hover/grip:border-ink" /></button>
  </div>;
}
export function ListDivider({ api }: { api: Api }) {
  return <div role="separator" aria-orientation="vertical" tabIndex={0} aria-valuenow={Math.round(api.f.list)} aria-valuemin={LIST[0]} aria-valuemax={LIST[1]} aria-label={tr("ปรับความกว้างรายการห้อง", "Resize the chat list", "调整聊天列表宽度")} title={tr("ลากเพื่อปรับความกว้าง", "Drag to resize", "拖动调整宽度")}
    onPointerDown={(e) => api.start(e, "list")} onDoubleClick={() => api.setList(320)} onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? -16 : e.key === "ArrowRight" ? 16 : 0; if (d) { e.preventDefault(); api.setList(api.f.list + d); } }}
    className="hidden sm:block absolute z-30 inset-y-0 -right-1 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 hover:after:bg-violet-500/50 focus-visible:after:bg-violet-500" />;
}
