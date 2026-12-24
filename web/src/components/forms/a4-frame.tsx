"use client";
// กรอบเอกสาร A4 บนจอ: ย่อให้พอดีช่อง + โหลดเป็นรูป / PDF (ขนาดจริงเสมอ) — ใช้กับใบรายงานขายและใบผลลัพธ์ทุกแบบฟอร์ม
import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, FileText, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui";
import { exportElement } from "@/components/admin/report-actions";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { errText } from "./form-text";

export function A4Frame({ width, file, excel, actions, notes, min = 0.55, margin = 0, children }: { /** ความกว้างจริงของใบ (พิกเซล) */ width: number; file: string; excel?: () => Promise<void>; actions?: React.ReactNode; notes?: React.ReactNode; /** ย่อได้ไม่ต่ำกว่านี้ แล้วเลื่อนแทน */ min?: number; /** ขอบกระดาษตอนออก PDF (มม.) · 0 = ใบเว้นขอบเองแล้ว */ margin?: number; children: React.ReactNode }) {
  const L = useL(), toast = useToast(), box = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(""), [fit, setFit] = useState(min);
  useEffect(() => { const el = frame.current; if (!el) return; const o = new ResizeObserver(() => setFit(Math.max(min, Math.min(1, el.clientWidth / width)))); o.observe(el); return () => o.disconnect(); }, [width, min]);
  const run = async (k: "png" | "pdf" | "xlsx") => {
    setBusy(k);
    try { if (k === "xlsx") await excel!(); else if (box.current) { box.current.style.setProperty("zoom", "1"); await exportElement(box.current, file, k, true, { margin }); } }
    catch (e) { toast.push({ tone: "danger", title: L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"), body: errText(e) }); }
    finally { box.current?.style.setProperty("zoom", String(fit)); setBusy(""); }
  };
  return (
    <section className="space-y-3 min-w-0">
      <div data-guide="daily-download" className="flex flex-wrap items-center gap-2">
        <Button size="sm" loading={busy === "png"} disabled={!!busy} onClick={() => void run("png")}><ImageIcon size={14} />{L("รูปภาพ", "Image", "图片")}</Button>
        <Button size="sm" loading={busy === "pdf"} disabled={!!busy} onClick={() => void run("pdf")}><FileText size={14} />PDF</Button>
        {excel ? <Button size="sm" loading={busy === "xlsx"} disabled={!!busy} onClick={() => void run("xlsx")}><FileSpreadsheet size={14} />Excel</Button> : null}
        {actions}
      </div>
      {notes}
      <div ref={frame} className="overflow-x-auto rounded-xl border border-line bg-white"><div ref={box} style={{ zoom: fit, width, background: "#fff" }}>{children}</div></div>
    </section>
  );
}
