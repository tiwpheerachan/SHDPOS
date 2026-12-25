"use client";
// ความกว้างของแผงขวา — ลากขอบซ้ายเพื่อกาง/หุบ · ปุ่มเต็มจอ · ดับเบิลคลิกขอบ = กลับขนาดปกติ · เครื่องนี้จำขนาดไว้ให้
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";

/** px = ขนาดที่ลากเอง · "full" = เต็มจอ · null = ขนาดปกติของแผงนั้น */
type Size = number | "full" | null;
const MIN = 380, FULL = 100_000, STORE = "shdpos.drawer.";
export const clampWidth = (px: number, room: number): Size => (px >= room - 24 ? "full" : Math.round(Math.max(Math.min(MIN, room), px)));

const read = (key: string): Size => { try { const v = localStorage.getItem(STORE + key); return v === "full" ? "full" : Number(v) > 0 ? Number(v) : null; } catch { return null; } };
const write = (key: string, v: Size) => { try { if (v === null) localStorage.removeItem(STORE + key); else localStorage.setItem(STORE + key, String(v)); } catch { /* โหมดส่วนตัว: ไม่จำก็ใช้ได้ */ } };

export function useDrawerSize(open: boolean, normal: number, id: string) {
  const [size, setSize] = useState<Size>(null), [drag, setDrag] = useState(false), panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (open) setSize(read(id)); }, [open, id]);
  const set = (v: Size) => { setSize(v); write(id, v); };
  return { panel, size, drag, setDrag, setSize, set, normal, style: { maxWidth: size === "full" ? FULL : size ?? normal, transition: drag ? "none" : undefined } as React.CSSProperties };
}
type Sizer = ReturnType<typeof useDrawerSize>;

/** ขอบซ้ายที่ลากได้ (จอเล็กแผงเต็มจออยู่แล้ว จึงไม่แสดง) */
export function DrawerGrip({ s }: { s: Sizer }) {
  const { L } = useI18n(), start = useRef<{ x: number; w: number; now: Size } | null>(null), [now, setNow] = useState(0);
  const room = () => s.panel.current?.parentElement ? s.panel.current.parentElement.clientWidth - 24 : window.innerWidth;
  const wide = () => s.panel.current?.offsetWidth ?? s.normal;
  useEffect(() => { setNow(wide()); }, [s.size]); // eslint-disable-line react-hooks/exhaustive-deps
  const end = () => { if (!start.current) return; const v = start.current.now; start.current = null; s.setDrag(false); s.set(v); };
  return (
    <div role="separator" aria-orientation="vertical" tabIndex={0} data-guide="drawer-resize" aria-valuenow={now} aria-valuemin={MIN}
      aria-label={L("ลากเพื่อปรับความกว้าง", "Drag to resize", "拖动调整宽度")} title={L("ลากเพื่อกางหรือหุบ · ดับเบิลคลิกเพื่อกลับขนาดปกติ", "Drag to resize · double-click to reset", "拖动调整宽度 · 双击恢复默认")}
      onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); start.current = { x: e.clientX, w: wide(), now: s.size }; s.setDrag(true); }}
      onPointerMove={(e) => { const st = start.current; if (!st || e.clientX === st.x) return; st.now = clampWidth(st.w + st.x - e.clientX, room()); s.setSize(st.now); }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onDoubleClick={() => s.set(null)}
      onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? 48 : e.key === "ArrowRight" ? -48 : 0; if (!d) return; e.preventDefault(); s.set(clampWidth(wide() + d, room())); }}
      className="group hidden sm:grid absolute inset-y-6 -left-2 w-4 z-10 place-items-center cursor-ew-resize touch-none select-none outline-none">
      <span className={`h-14 w-1.5 rounded-full transition-colors ${s.drag ? "bg-brand" : "bg-muted/45 group-hover:bg-brand group-focus-visible:bg-brand"}`} />
    </div>
  );
}

/** ปุ่มกางเต็มจอ / ย่อกลับ */
export function DrawerExpand({ s }: { s: Sizer }) {
  const { L } = useI18n(), full = s.size === "full", text = full ? L("ย่อกลับ", "Restore size", "恢复大小") : L("กางเต็มจอ", "Expand", "展开全屏");
  return <button type="button" data-guide="drawer-expand" aria-pressed={full} aria-label={text} title={text} onClick={() => s.set(full ? null : "full")} className="hidden sm:grid h-[30px] w-[30px] place-items-center rounded-lg hover:bg-surface2 text-muted">{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>;
}
