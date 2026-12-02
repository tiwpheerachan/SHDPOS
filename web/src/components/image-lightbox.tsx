"use client";
// ดูรูปเต็มจอ: เลื่อนซ้าย/ขวา (ปุ่ม/ลูกศรคีย์บอร์ด) · ปิด Esc/คลิกพื้นหลัง · ซูมดูใกล้ (คลิกที่รูป) · แถบรูปย่อด้านล่าง
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";

export type LightboxImage = { url: string; caption?: string };

export function ImageLightbox({ images, start = 0, title, onClose }: { images: LightboxImage[]; start?: number; title?: string; onClose: () => void }) {
  const [i, setI] = useState(Math.min(start, Math.max(0, images.length - 1)));
  const [zoom, setZoom] = useState(false);
  const n = images.length;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") { setI((x) => (x + 1) % n); setZoom(false); }
      else if (e.key === "ArrowLeft") { setI((x) => (x - 1 + n) % n); setZoom(false); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [n, onClose]);
  if (!n || typeof document === "undefined") return null;
  const cur = images[i];
  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/85 flex flex-col" onClick={onClose}>
      <div className="flex items-center gap-3 px-4 py-3 text-white/90 text-sm" onClick={(e) => e.stopPropagation()}>
        <span className="truncate mr-auto" translate="no">{title}</span>
        <span className="tnum text-white/60">{i + 1} / {n}</span>
        <button onClick={() => setZoom((z) => !z)} className="h-9 w-9 grid place-items-center rounded-full hover:bg-white/10">{zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}</button>
        <button onClick={onClose} className="h-9 w-9 grid place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
      </div>
      <div className={`relative flex-1 min-h-0 ${zoom ? "overflow-auto" : "grid place-items-center"}`} onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur.url} alt={cur.caption ?? ""} onClick={() => setZoom((z) => !z)}
          className={zoom ? "max-w-none w-[180%] cursor-zoom-out" : "max-h-full max-w-full object-contain cursor-zoom-in select-none"} draggable={false} />
        {n > 1 ? <>
          <button onClick={() => { setI((i - 1 + n) % n); setZoom(false); }} className="absolute left-3 top-1/2 -translate-y-1/2 h-11 w-11 grid place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronLeft size={22} /></button>
          <button onClick={() => { setI((i + 1) % n); setZoom(false); }} className="absolute right-3 top-1/2 -translate-y-1/2 h-11 w-11 grid place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronRight size={22} /></button>
        </> : null}
      </div>
      {cur.caption ? <p className="text-center text-white/60 text-xs py-1" onClick={(e) => e.stopPropagation()}>{cur.caption}</p> : null}
      {n > 1 ? (
        <div className="flex justify-center gap-2 px-4 pb-4 pt-2 overflow-x-auto" onClick={(e) => e.stopPropagation()}>
          {images.map((im, k) => (
            <button key={k} onClick={() => { setI(k); setZoom(false); }} className={`h-14 w-14 shrink-0 rounded-lg overflow-hidden border-2 ${k === i ? "border-white" : "border-transparent opacity-60 hover:opacity-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
