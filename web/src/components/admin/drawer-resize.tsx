"use client";
// แผงด้านขวาที่ลากขอบซ้ายเพื่อขยาย/หดได้ตามใจ — จำความกว้างต่อแผงไว้ในเครื่อง (ดับเบิลคลิกขอบ = คืนค่าเริ่มต้น)
import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";

export function useDrawerWidth(key: string, def: number, min = 420) {
  const [w, setW] = useState(def);
  useEffect(() => { try { const v = Number(localStorage.getItem(`drawer.w.${key}`)); if (v >= min) setW(v); } catch { /* ไม่มีที่เก็บ */ } }, [key, min]);
  const drag = useRef<{ x: number; w: number } | null>(null);
  const save = useCallback((v: number) => { try { localStorage.setItem(`drawer.w.${key}`, String(v)); } catch { /* ไม่มีที่เก็บ */ } }, [key]);
  useEffect(() => {
    const mv = (e: MouseEvent) => { const d = drag.current; if (!d) return; setW(Math.max(min, Math.min(window.innerWidth - 24, d.w + (d.x - e.clientX)))); };
    const up = () => { if (!drag.current) return; drag.current = null; document.body.style.cursor = ""; document.body.style.userSelect = ""; setW((v) => { save(v); return v; }); };
    window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
  }, [min, save]);
  const handle = (
    <div onMouseDown={(e) => { e.preventDefault(); drag.current = { x: e.clientX, w }; document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none"; }}
      onDoubleClick={() => { setW(def); save(def); }} title={tr("ลากเพื่อปรับความกว้าง · ดับเบิลคลิก = ขนาดเดิม", "Drag to resize · double-click to reset", "拖动调整宽度 · 双击重置")}
      className="hidden sm:block absolute left-0 top-0 h-full w-2 -ml-1 z-20 cursor-col-resize group">
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-12 w-1 rounded-full bg-line group-hover:bg-coral group-hover:h-20 transition-all" />
    </div>
  );
  // ขยายเต็มจอ / กลับขนาดเดิม (จำต่อแผง)
  const [max, setMax] = useState(false);
  useEffect(() => { try { setMax(localStorage.getItem(`drawer.max.${key}`) === "1"); } catch { /* ไม่มีที่เก็บ */ } }, [key]);
  const toggleMax = useCallback(() => setMax((m) => { try { localStorage.setItem(`drawer.max.${key}`, m ? "0" : "1"); } catch { /* ไม่มีที่เก็บ */ } return !m; }), [key]);
  const maxButton = (
    <button type="button" onClick={toggleMax} title={max ? tr("ย่อกลับขนาดเดิม", "Restore size", "还原") : tr("ขยายเต็มจอ", "Full screen", "全屏")}
      className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15 hover:bg-black/5 shrink-0">{max ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
  );
  return { width: max ? 0 : w, max, toggleMax, maxButton, style: { width: max ? "100vw" : `min(${w}px, 100vw)` } as React.CSSProperties, handle: max ? null : handle };
}
