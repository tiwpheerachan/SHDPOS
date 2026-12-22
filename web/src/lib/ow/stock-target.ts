/**
 * ยอดที่ POS ควรถือเทียบกับ OneWarehouse/JST = ยอดขายได้ของ OW − บิลที่ POS ตัดแล้วแต่ JST ยังไม่ตัด
 *   ทีม OW ยืนยัน 2026-12-22: ยอดขายได้ (qty/sellable) = ของจริง − ล็อกของออเดอร์ใน JST เท่านั้น
 *   บิล POS ที่ยังไม่ยืนยัน และใบโอนออกที่ยังไม่ส่ง "ไม่อยู่" ในล็อก → หักบิลค้างที่นี่ ส่วนใบโอน POS หักตอนขายผ่านยอดจอง
 */
export const owStockTarget = (sellable: number, pending: number): number => Math.max(0, sellable - pending);
