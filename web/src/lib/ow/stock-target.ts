/**
 * ยอดคงเหลือที่ POS ควรถือ เมื่อเทียบกับยอดจาก OneWarehouse/JST
 *   onHand = ของจริงในคลัง · sellable = onHand − ที่ JST ล็อก (บิล + ใบโอน + ช่องทางอื่น)
 *   pending = บิลที่ POS ตัดแล้วแต่ JST ยังไม่ตัด · reserved = ใบโอนออกที่ POS หักตอนขายอยู่แล้ว
 *   → ใช้ของจริง หักบิลค้าง · ล็อกจากช่องทางอื่นที่ POS ไม่รู้จัก หักเพิ่ม · ไม่หักบิล/ใบโอนเดียวกันซ้ำสองครั้ง
 */
export function owStockTarget(x: { onHand?: number | null; sellable: number; pending: number; reserved: number }): number {
  const t = x.onHand == null || !Number.isFinite(x.onHand) ? x.sellable - x.pending : Math.min(x.onHand - x.pending, x.sellable + x.reserved);
  return Math.max(0, t);
}
