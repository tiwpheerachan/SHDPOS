"use client";
// =====================================================================
// Lightbox — ดูรูป/ไฟล์แบบเต็มจอ (ใช้ร่วมได้ทุกที่)
//   เลื่อนซ้าย/ขวา (ปุ่ม · ←/→ · ปัดบนมือถือ) · แถบรูปย่อด้านล่างเลื่อนได้ · ซูม (กดรูป/ปุ่ม/ล้อเมาส์) · ลากดูเมื่อซูม
//   ดาวน์โหลด · คัดลอกรูป (คลิปบอร์ด) · เปิดแท็บใหม่ · ลบ/เพิ่ม (ถ้าส่ง onDelete/onAdd มา) · PDF แสดงในกรอบ
// =====================================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ChevronLeft, ChevronRight, Download, Copy, ExternalLink, Trash2, Plus, ZoomIn, ZoomOut, Check, Loader2, FileText } from "lucide-react";
import { tr } from "@/lib/i18n/tr";

export type LightboxItem = { url: string | null; thumbUrl?: string | null; name: string; type?: string; size?: number;
  /** ชื่อไฟล์ตอนดาวน์โหลด (ไม่ใส่ = name) */ fileName?: string;
  /** ดึงไฟล์ผ่านเซิร์ฟเวอร์แทนลิงก์ตรง (ตรวจสิทธิ์/บันทึกได้ · เลี่ยง CORS) */ downloadUrl?: string; copyUrl?: string;
  /** ดูได้อย่างเดียว — ซ่อนดาวน์โหลด/คัดลอก */ noExport?: boolean };

const isImg = (it: LightboxItem) => !it.type || it.type.startsWith("image/");
const fmtSize = (n?: number) => (!n ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

async function toBlob(url: string) { const r = await fetch(url); if (!r.ok) throw Error(`HTTP ${r.status}`); return r.blob(); }

export function Lightbox({ items, index, onClose, onIndex, onDelete, onAdd, note }: {
  items: LightboxItem[]; index: number; onClose: () => void; onIndex?: (i: number) => void;
  onDelete?: (i: number) => void | Promise<void>; onAdd?: () => void; /** ข้อความเตือนใต้ชื่อไฟล์ */ note?: string;
}) {
  const [i, setI] = useState(Math.min(index, Math.max(0, items.length - 1)));
  const [zoom, setZoom] = useState(1), [pan, setPan] = useState({ x: 0, y: 0 });
  const [toast, setToast] = useState<{ m: string; ok: boolean } | null>(null), [busy, setBusy] = useState<string | null>(null), [confirmDel, setConfirmDel] = useState(false);
  const strip = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null), touch = useRef<number | null>(null);
  const it = items[i];
  const go = useCallback((n: number) => {
    if (!items.length) return;
    const k = (n + items.length) % items.length;
    setI(k); setZoom(1); setPan({ x: 0, y: 0 }); setConfirmDel(false); onIndex?.(k);
  }, [items.length, onIndex]);
  useEffect(() => { if (i > items.length - 1) setI(Math.max(0, items.length - 1)); }, [items.length, i]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } // ปิดเฉพาะหน้าต่างรูป ไม่ปิดแผงข้างหลังด้วย
      else if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(5, z * 1.5));
      else if (e.key === "-") setZoom((z) => Math.max(1, z / 1.5));
    };
    window.addEventListener("keydown", k, true);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k, true); document.body.style.overflow = prev; };
  }, [i, go, onClose]);
  useEffect(() => { strip.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }, [i]);
  useEffect(() => { if (zoom === 1) setPan({ x: 0, y: 0 }); }, [zoom]);
  const flash = (m: string, ok = true) => { setToast({ m, ok }); setTimeout(() => setToast(null), 1800); };

  const download = async () => {
    if (!it?.url) return;
    setBusy("dl");
    try {
      const b = await toBlob(it.downloadUrl ?? it.url), u = URL.createObjectURL(b), a = document.createElement("a");
      a.href = u; a.download = it.fileName || it.name || "file"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch { if (it.downloadUrl) flash(tr("ดาวน์โหลดไม่สำเร็จ — ลองใหม่อีกครั้ง", "Download failed — try again", "下载失败 — 请重试"), false); else window.open(it.url, "_blank", "noopener"); } finally { setBusy(null); }
  };
  const copy = async () => {
    if (!it?.url) return;
    setBusy("cp");
    try {
      const src = it.copyUrl ?? it.url;
      const png = async () => {
        const b = await toBlob(src);
        if (b.type === "image/png") return b;
        const bmp = await createImageBitmap(b), c = document.createElement("canvas"); // คลิปบอร์ดรับเฉพาะ PNG → แปลงผ่าน canvas
        c.width = bmp.width; c.height = bmp.height; c.getContext("2d")!.drawImage(bmp, 0, 0);
        return new Promise<Blob>((res, rej) => c.toBlob((x) => (x ? res(x) : rej(Error("png"))), "image/png"));
      };
      // ส่งเป็น Promise = เบราว์เซอร์ยังนับว่าเป็นการกดของผู้ใช้ แม้ไฟล์โหลดช้า
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
      flash(tr("คัดลอกรูปแล้ว — วางในแชต/เอกสารได้เลย", "Image copied — paste it anywhere", "已复制图片 — 可直接粘贴"));
    } catch { flash(tr("เบราว์เซอร์นี้คัดลอกรูปไม่ได้ — ใช้ดาวน์โหลดแทน", "This browser can't copy images — use Download", "此浏览器无法复制图片 — 请下载"), false); }
    finally { setBusy(null); }
  };
  const del = async () => { if (!onDelete) return; if (!confirmDel) { setConfirmDel(true); return; } setBusy("del"); try { await onDelete(i); setConfirmDel(false); } finally { setBusy(null); } };

  if (!it) return null;
  const btn = "h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40 transition";
  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-md flex flex-col select-none" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onContextMenu={(e) => { e.stopPropagation(); if (it.noExport) e.preventDefault(); }}>
      {/* แถบบน */}
      <div className="flex items-center gap-2 px-3 sm:px-4 h-14 shrink-0 text-white">
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium truncate">{it.name}</p>
          <p className="text-[11px] text-white/60">{i + 1} / {items.length}{it.size ? ` · ${fmtSize(it.size)}` : ""}{note ? <span className="hidden sm:inline"> · {note}</span> : null}</p>
        </div>
        {isImg(it) ? <>
          <button className={`${btn} hidden sm:inline-flex`} onClick={() => setZoom((z) => Math.max(1, z / 1.5))} disabled={zoom <= 1} title={tr("ย่อ", "Zoom out", "缩小")}><ZoomOut size={15} /></button>
          <button className={`${btn} hidden sm:inline-flex`} onClick={() => setZoom((z) => Math.min(5, z * 1.5))} title={tr("ขยาย", "Zoom in", "放大")}><ZoomIn size={15} /></button>
          {it.noExport ? null : <button className={btn} onClick={() => void copy()} disabled={!it.url || !!busy} title={tr("คัดลอกรูป", "Copy image", "复制图片")}>{busy === "cp" ? <Loader2 size={15} className="animate-spin" /> : <Copy size={15} />}<span className="hidden md:inline">{tr("คัดลอก", "Copy", "复制")}</span></button>}
        </> : null}
        {it.noExport ? null : <button className={btn} onClick={() => void download()} disabled={!it.url || !!busy} title={tr("ดาวน์โหลด", "Download", "下载")}>{busy === "dl" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}<span className="hidden md:inline">{tr("ดาวน์โหลด", "Download", "下载")}</span></button>}
        {it.noExport && isImg(it) ? null : <a className={`${btn} hidden sm:inline-flex`} href={it.url ?? undefined} target="_blank" rel="noopener noreferrer" title={tr("เปิดแท็บใหม่", "Open in new tab", "新标签打开")}><ExternalLink size={15} /></a>}
        {onDelete ? <button className={`${btn} ${confirmDel ? "!bg-red-500/80" : ""}`} onClick={() => void del()} disabled={!!busy} title={tr("ลบไฟล์นี้", "Delete this file", "删除此文件")}>{busy === "del" ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}{confirmDel ? <span>{tr("กดอีกครั้งเพื่อลบ", "Tap again to delete", "再点一次删除")}</span> : null}</button> : null}
        <button className={btn} onClick={onClose} title={tr("ปิด (Esc)", "Close (Esc)", "关闭 (Esc)")}><X size={17} /></button>
      </div>

      {/* รูปหลัก */}
      <div className="relative flex-1 min-h-0 overflow-hidden"
        onWheel={(e) => { if (!isImg(it)) return; setZoom((z) => Math.min(5, Math.max(1, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)))); }}
        onTouchStart={(e) => { touch.current = e.touches.length === 1 ? e.touches[0].clientX : null; }}
        onTouchEnd={(e) => { if (touch.current == null || zoom > 1) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); touch.current = null; }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        {isImg(it) ? (
          it.url ? <img src={it.url} alt={it.name} referrerPolicy="no-referrer" draggable={false}
            onClick={() => setZoom((z) => (z > 1 ? 1 : 2.2))}
            onMouseDown={(e) => { if (zoom > 1) drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; }}
            onMouseMove={(e) => { const d = drag.current; if (d) setPan({ x: d.px + (e.clientX - d.x) / zoom, y: d.py + (e.clientY - d.y) / zoom }); }}
            onMouseUp={() => { drag.current = null; }} onMouseLeave={() => { drag.current = null; }}
            style={{ transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`, cursor: zoom > 1 ? "grab" : "zoom-in" }}
            className="absolute inset-0 m-auto max-w-[calc(100%-32px)] max-h-[calc(100%-16px)] object-contain transition-transform duration-150" />
            : <p className="absolute inset-0 grid place-items-center text-white/60 text-sm">{tr("ไม่มีสิทธิ์ดูไฟล์นี้", "No permission to view this file", "无权查看此文件")}</p>
        ) : it.type === "application/pdf" && it.url ? (
          <iframe src={it.url} title={it.name} className="absolute inset-4 sm:inset-x-16 w-auto h-auto rounded-xl bg-white" style={{ width: "calc(100% - 2rem)", height: "calc(100% - 2rem)" }} />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-white/80"><div className="text-center"><FileText size={56} className="mx-auto mb-3 opacity-70" /><p className="text-sm">{it.name}</p></div></div>
        )}
        {items.length > 1 ? <>
          <button onClick={() => go(i - 1)} className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/10 hover:bg-white/25 text-white grid place-items-center" aria-label={tr("ก่อนหน้า", "Previous", "上一张")}><ChevronLeft size={24} /></button>
          <button onClick={() => go(i + 1)} className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/10 hover:bg-white/25 text-white grid place-items-center" aria-label={tr("ถัดไป", "Next", "下一张")}><ChevronRight size={24} /></button>
        </> : null}
        {toast ? <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white text-ink text-[12.5px] px-4 py-2 shadow-lg inline-flex items-center gap-1.5">{toast.ok ? <Check size={14} className="text-ok" /> : null}{toast.m}</div> : null}
      </div>

      {/* แถบรูปย่อ */}
      {items.length > 1 || onAdd ? (
        <div ref={strip} className="shrink-0 h-[84px] px-3 pb-3 pt-2 flex gap-2 overflow-x-auto justify-start sm:justify-center">
          {items.map((x, k) => (
            <button key={k} data-i={k} onClick={() => go(k)} className={`relative h-16 w-16 shrink-0 rounded-lg overflow-hidden border-2 transition ${k === i ? "border-white" : "border-transparent opacity-55 hover:opacity-90"}`}>
              {isImg(x) && (x.thumbUrl || x.url) ? <img src={x.thumbUrl || x.url!} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" draggable={false} /> : <span className="h-full w-full grid place-items-center bg-white/10 text-white"><FileText size={22} /></span>}
            </button>
          ))}
          {onAdd ? <button onClick={onAdd} className="h-16 w-16 shrink-0 rounded-lg border-2 border-dashed border-white/30 text-white/70 hover:text-white hover:border-white/60 grid place-items-center" title={tr("เพิ่มไฟล์", "Add files", "添加文件")}><Plus size={22} /></button> : null}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
