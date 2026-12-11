"use client";
// =====================================================================
// "เปิดใน Excel ของแอป" / นำเข้าไฟล์ — ข้อมูลเกินเพดานช่องของชีต (lib/sheets/limits) → ถามก่อน (ไม่ตัดเงียบ ๆ)
//   ไฟล์ทั่วไป (200,000 ช่อง): "ชีตนี้เกิน 200,000 ช่อง — แจ้งทิว (ผู้ดูแลระบบ) เพื่อขยายเพดานให้" · รายงานระบบ: เพดานสูงสุดของชีตในแอป
//   const choice = await askSheetLimit({ total, max, cols, canDownload, limit, kind })  →  "first" | "download" | "cancel"
//     first    = เปิด <max> แถวแรกในแอป · download = ดาวน์โหลดทั้งหมดเป็นไฟล์ Excel (ไฟล์เดียวกับปุ่มดาวน์โหลด) · cancel = ไม่ทำอะไร
//   <SheetLimitHost /> ติดตั้งครั้งเดียวใน providers (ข้าง ToastHost)
// =====================================================================
import { create } from "zustand";
import { Download, Sheet as SheetIcon } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { LIMITS } from "@/lib/sheets/model";
import { limitText, type LimitKind } from "@/lib/sheets/limits";

export type SheetLimitChoice = "first" | "download" | "cancel";
/** total/max = แถว (ไม่รวมหัวตาราง) · limit/kind = เพดานช่องที่ใช้ (ไม่ส่ง = เกินแถวสูงสุดของ Excel) */
type Ask = { total: number; max: number; cols: number; canDownload: boolean; limit?: number; kind?: LimitKind; /** จำนวนช่องจริง (ไม่ส่ง = ประมาณจากแถว × คอลัมน์) */ cells?: number };
const useAsk = create<{ ask: Ask | null; resolve: ((c: SheetLimitChoice) => void) | null }>(() => ({ ask: null, resolve: null }));

export function askSheetLimit(a: Ask): Promise<SheetLimitChoice> {
  const prev = useAsk.getState().resolve;
  prev?.("cancel");
  return new Promise((resolve) => useAsk.setState({ ask: a, resolve }));
}

export function SheetLimitHost() {
  const { L } = useI18n();
  const { ask, resolve } = useAsk();
  const done = (c: SheetLimitChoice) => { resolve?.(c); useAsk.setState({ ask: null, resolve: null }); };
  if (!ask) return null;
  const cells = ask.cells ?? (ask.total + 1) * ask.cols;
  return (
    <Modal open onClose={() => done("cancel")} size="sm" title={L("ข้อมูลมากกว่าที่ชีตในแอปรับได้", "More data than the in-app sheet can hold", "数据超出应用表格容量")}
      footer={<div className="flex flex-wrap justify-end gap-2" data-guide="sheet-limit-actions">
        <Button variant="ghost" onClick={() => done("cancel")}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        {ask.canDownload ? <Button variant="soft" onClick={() => done("download")}><Download size={15} />{L("ดาวน์โหลดไฟล์ Excel ทั้งหมด", "Download all as Excel file", "全部下载为 Excel 文件")}</Button> : null}
        <Button variant="primary" onClick={() => done("first")}><SheetIcon size={15} />{L(`เปิดเฉพาะ ${formatInt(ask.max)} แถวแรก`, `Open first ${formatInt(ask.max)} rows only`, `仅打开前 ${formatInt(ask.max)} 行`)}</Button>
      </div>}>
      <div className="space-y-2 text-[13.5px]" data-guide="sheet-limit-dialog">
        <p>{L(`ข้อมูลนี้มี ${formatInt(ask.total)} แถว × ${ask.cols} คอลัมน์ (≈ ${formatInt(cells)} ช่อง)`, `This data has ${formatInt(ask.total)} rows × ${ask.cols} columns (≈ ${formatInt(cells)} cells)`, `该数据有 ${formatInt(ask.total)} 行 × ${ask.cols} 列（约 ${formatInt(cells)} 个单元格）`)}</p>
        <p className="font-medium">{ask.limit && ask.kind && cells > ask.limit ? (() => { const m = limitText(ask.limit, ask.kind); return L(m.th, m.en, m.zh); })()
          : L(`เกินแถวสูงสุดของ Excel (${formatInt(LIMITS.rows)} แถว)`, `More than Excel's row limit (${formatInt(LIMITS.rows)} rows)`, `超过 Excel 行数上限（${formatInt(LIMITS.rows)} 行）`)}</p>
        <p>{L(`เปิดในแอปได้ ${formatInt(ask.max)} แถวแรก`, `The first ${formatInt(ask.max)} rows fit in the app`, `应用内可打开前 ${formatInt(ask.max)} 行`)}</p>
        <p className="text-muted">{ask.canDownload ? L("ต้องการข้อมูลครบทุกแถว: ดาวน์โหลดเป็นไฟล์ Excel (ไฟล์เดียวกับปุ่มดาวน์โหลด ค่าเดียวกันทุกช่อง) หรือกรองให้แคบลงแล้วเปิดใหม่", "Need every row? Download the Excel file (same file as the download button) or narrow the filter and open again", "需要全部行：下载 Excel 文件（与下载按钮相同），或缩小筛选后重新打开")
          : L("ต้องการข้อมูลครบทุกแถว: แบ่งไฟล์เป็นหลายไฟล์ หรือแจ้งผู้ดูแลระบบเพื่อขยายเพดาน", "Need every row? Split the file, or ask the system admin to raise the limit", "需要全部行：拆分文件，或联系系统管理员提高上限")}</p>
      </div>
    </Modal>
  );
}
