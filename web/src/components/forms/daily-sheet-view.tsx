"use client";
// ใบ DAILY SALES REPORT บนจอ (โครงเดียวกับ Excel — lib/daily-sheet.ts) + ปุ่มโหลด รูป / PDF / Excel
import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, FileText, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui";
import { exportElement } from "@/components/admin/report-actions";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { reportFile, type DailyReport } from "@/lib/daily-report";
import { COLS, FILL, INK, fmtCell, reportsXlsx, sheetRows } from "@/lib/daily-sheet";
import { errText } from "./form-text";

export async function saveXlsx(list: DailyReport[]) {
  const x = await reportsXlsx(list), a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([x.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const W = COLS.reduce((a, b) => a + b, 0);
/** ใบรายงานเป็นเอกสาร จึงเป็นพื้นขาวเสมอ ไม่ตามธีมมืด */
export function DailySheet({ r }: { r: DailyReport }) {
  return (
    <table style={{ width: W, tableLayout: "fixed", borderCollapse: "collapse", background: "#fff", color: "#111", fontFamily: "Tahoma, 'Noto Sans Thai', sans-serif", fontSize: 13, lineHeight: 1.35 }}>
      <colgroup>{COLS.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <tbody>{sheetRows(r).map((row, i) => <tr key={i} style={{ height: row.h }}>{row.cells.map((x) => (
        <td key={x.c} colSpan={x.cs} rowSpan={x.rs} style={{ border: "1.5px solid #111", padding: "2px 6px", background: x.fill ? `#${FILL[x.fill]}` : "#fff", fontWeight: x.b ? 700 : 400, fontSize: x.size, textAlign: x.al === "c" ? "center" : x.al === "r" ? "right" : "left", color: x.ink ? `#${INK[x.ink]}` : undefined, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums" }}>{fmtCell(x)}</td>))}</tr>)}</tbody>
    </table>
  );
}
export function DailySheetCard({ r, actions }: { r: DailyReport; actions?: React.ReactNode }) {
  const L = useL(), toast = useToast(), box = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(""), [fit, setFit] = useState(1);
  // ย่อใบให้พอดีจอ (จอเล็กไม่ย่อต่ำกว่า 55% แล้วเลื่อนแทน) · ตอนโหลดรูป/PDF ใช้ขนาดจริงเสมอ
  useEffect(() => { const el = frame.current; if (!el) return; const o = new ResizeObserver(() => setFit(Math.max(0.55, Math.min(1, el.clientWidth / (W + 24))))); o.observe(el); return () => o.disconnect(); }, []);
  const run = async (k: "png" | "pdf" | "xlsx") => { setBusy(k); try { if (k === "xlsx") await saveXlsx([r]); else if (box.current) { box.current.style.setProperty("zoom", "1"); await exportElement(box.current, reportFile(r), k, true); } } catch (e) { toast.push({ tone: "danger", title: L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"), body: errText(e) }); } finally { box.current?.style.setProperty("zoom", String(fit)); setBusy(""); } };
  return (
    <section className="space-y-3 min-w-0">
      <div data-guide="daily-download" className="flex flex-wrap items-center gap-2">
        <Button size="sm" loading={busy === "png"} disabled={!!busy} onClick={() => void run("png")}><ImageIcon size={14} />{L("รูปภาพ", "Image", "图片")}</Button>
        <Button size="sm" loading={busy === "pdf"} disabled={!!busy} onClick={() => void run("pdf")}><FileText size={14} />PDF</Button>
        <Button size="sm" loading={busy === "xlsx"} disabled={!!busy} onClick={() => void run("xlsx")}><FileSpreadsheet size={14} />Excel</Button>
        {actions}
      </div>
      {!r.sales ? <p className="text-[12.5px] text-warn">{L("คุณไม่มีสิทธิ์ดูยอดขายของสาขานี้ ช่องยอดขายจึงเป็นขีด", "You can't see this branch's sales, so those cells show a dash", "您无权查看该门店销售额，相关单元格显示为横线")}</p>
        : r.partial ? <p className="text-[12.5px] text-warn">{L("ยอดในใบนี้นับเฉพาะแบรนด์ที่คุณดูแล แต่เป้าเป็นของทั้งสาขา", "Sales here cover only your brands, but the target is for the whole branch", "此处销售仅含您负责的品牌，目标为整家门店")}</p>
          : r.sales.target === null ? <p className="text-[12.5px] text-muted">{L("สาขานี้ยังไม่ได้ตั้งเป้าเดือนนี้ ช่องที่เทียบกับเป้าจึงเป็นขีด", "No target is set for this month, so target cells show a dash", "本月尚未设置目标，相关单元格显示为横线")}</p> : null}
      {r.walkins_auto ? <p className="text-[12.5px] text-muted">{L("จำนวนลูกค้ามาจากที่พนักงานแตะบันทึกหน้าร้าน", "Visitor numbers come from the store's traffic log", "客流来自门店登记")}</p> : null}
      <div ref={frame} className="overflow-x-auto rounded-xl border border-line bg-white"><div ref={box} style={{ zoom: fit, width: W + 24, padding: 12, background: "#fff" }}><DailySheet r={r} /></div></div>
    </section>
  );
}
