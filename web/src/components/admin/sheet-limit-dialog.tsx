"use client";
// =====================================================================
// "เปิดใน Excel ของแอป" — ข้อมูลเกินที่ชีตรับได้ (50,000 ช่อง) → ถามก่อน (ไม่ตัดเงียบ ๆ)
//   const choice = await askSheetLimit({ total, max, cols })  →  "first" | "download" | "cancel"
//     first    = เปิด <max> แถวแรกในแอป · download = ดาวน์โหลดทั้งหมดเป็นไฟล์ Excel (ไฟล์เดียวกับปุ่มดาวน์โหลด) · cancel = ไม่ทำอะไร
//   <SheetLimitHost /> ติดตั้งครั้งเดียวใน providers (ข้าง ToastHost)
// =====================================================================
import { create } from "zustand";
import { Download, Sheet as SheetIcon } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";

export type SheetLimitChoice = "first" | "download" | "cancel";
type Ask = { total: number; max: number; cols: number; canDownload: boolean };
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
  return (
    <Modal open onClose={() => done("cancel")} size="sm" title={L("ข้อมูลมากกว่าที่ชีตในแอปรับได้", "More data than the in-app sheet can hold", "数据超出应用表格容量")}
      footer={<div className="flex flex-wrap justify-end gap-2" data-guide="sheet-limit-actions">
        <Button variant="ghost" onClick={() => done("cancel")}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        {ask.canDownload ? <Button variant="soft" onClick={() => done("download")}><Download size={15} />{L("ทั้งหมดในไฟล์ Excel", "All rows as Excel file", "全部导出为 Excel")}</Button> : null}
        <Button variant="primary" onClick={() => done("first")}><SheetIcon size={15} />{L(`เปิด ${formatInt(ask.max)} แถวแรก`, `Open first ${formatInt(ask.max)} rows`, `打开前 ${formatInt(ask.max)} 行`)}</Button>
      </div>}>
      <div className="space-y-2 text-[13.5px]" data-guide="sheet-limit-dialog">
        <p>{L(`รายงานนี้มี ${formatInt(ask.total)} แถว × ${ask.cols} คอลัมน์ — ชีตในแอปเปิดได้สูงสุด 50,000 ช่อง (${formatInt(ask.max)} แถวแรก)`, `This report has ${formatInt(ask.total)} rows × ${ask.cols} columns — the in-app sheet holds up to 50,000 cells (first ${formatInt(ask.max)} rows)`, `该报表有 ${formatInt(ask.total)} 行 × ${ask.cols} 列 — 应用表格最多 50,000 个单元格（前 ${formatInt(ask.max)} 行）`)}</p>
        <p className="text-muted">{L("ต้องการข้อมูลครบทุกแถว: ดาวน์โหลดเป็นไฟล์ Excel (ค่าเดียวกันทุกช่อง) หรือกรองให้แคบลงแล้วเปิดใหม่", "Need every row? Download the Excel file (same values) or narrow the filter and open again", "需要全部行：下载 Excel 文件（数值相同），或缩小筛选后重新打开")}</p>
      </div>
    </Modal>
  );
}
