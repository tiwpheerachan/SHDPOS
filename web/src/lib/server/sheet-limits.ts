// =====================================================================
// เพดานจำนวนช่องของชีตงาน — ฝั่งเซิร์ฟเวอร์ (บังคับใช้ lib/sheets/limits · ไม่ไว้ใจหน้าเว็บ)
//   assertCellLimit(row, cells, before?) → เกิน = SheetLimitError (HTTP 413 + {code:"cell_limit", cells, limit, kind, contact, msg})
//   before = จำนวนช่องก่อนแก้ (ไฟล์ที่เกินเพดานอยู่แล้วแก้ต่อได้ ถ้าไม่เพิ่มช่อง)
// =====================================================================
import { NextResponse } from "next/server";
import { PosError } from "@/lib/server/pos-context";
import { cellLimitInfo, sheetCellLimit, withinLimit, type CellLimitInfo, type LimitRow } from "@/lib/sheets/limits";

export class SheetLimitError extends PosError {
  constructor(public info: CellLimitInfo) { super(info.msg.th, 413); }
}
export function assertCellLimit(row: LimitRow, cells: number, before?: number | null): void {
  const { limit, kind } = sheetCellLimit(row);
  if (!withinLimit(cells, limit, before)) throw new SheetLimitError(cellLimitInfo(cells, limit, kind));
}
/** คำตอบ 413 ของ API ชีต (ข้อความไทยใน error + ข้อมูลให้หน้าเว็บแปลภาษา) */
export const limitReply = (e: SheetLimitError) => NextResponse.json({ error: e.message, ...e.info }, { status: 413, headers: { "Cache-Control": "no-store" } });
