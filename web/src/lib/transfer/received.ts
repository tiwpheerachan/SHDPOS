// จำนวนรับของใบโอน: OW รับของเองแต่ไม่ได้บอกจำนวน (สินค้าไม่มี SN) = "ยังไม่ทราบ" — ห้ามแสดงเป็น 0 หรือ "ขาด"
import type { TransferItem } from "@/lib/types";
type L = (th: string, en: string, zh: string) => string;
type It = Pick<TransferItem, "qty_requested" | "qty_shipped" | "qty_received" | "received_unknown">;
export const unknownText = (L: L) => L("ยังไม่ทราบ", "Unknown", "未知");
export const isShort = (it: It) => !it.received_unknown && (it.qty_received || 0) < (it.qty_shipped || it.qty_requested || 0);
/** รวมทั้งใบ: รู้ครบ = ตัวเลข · มีบางรายการไม่ทราบ = "ยังไม่ทราบ" */
export const receivedText = (items: It[], L: L) => (items.some((i) => i.received_unknown) ? unknownText(L) : String(items.reduce((s, i) => s + (i.qty_received || 0), 0)));
