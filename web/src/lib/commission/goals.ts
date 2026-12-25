// เป้ายอดขายของสาขา (pos_sales_targets · 0183) ในแผนค่าคอม — ฟังก์ชันล้วน
//   เป้าเป็นรายเดือน · แผนหลายเดือน = บวกทุกเดือน · แผนที่กินไม่เต็มเดือน = คิดตามจำนวนวัน
//   เดือนใดเดือนหนึ่งยังไม่ตั้งเป้า = ยังไม่มีเป้า (null) ไม่เดาเลขให้
export type GoalMonth = { month: string; days: number; of: number };
const DAY = 86400_000, BKK = 7 * 3600_000;

/** เดือนที่ช่วง [from, to) คลุม (เวลาไทย) · month = YYYY-MM-01 */
export function goalMonths(from: string, to: string): GoalMonth[] {
  const a = Math.floor((Date.parse(from) + BKK) / DAY), z = Math.ceil((Date.parse(to) + BKK) / DAY);
  if (!Number.isFinite(a) || !Number.isFinite(z) || z <= a || z - a > 3700) return [];
  const out: GoalMonth[] = [];
  for (let d = a; d < z;) {
    const x = new Date(d * DAY), y = x.getUTCFullYear(), m = x.getUTCMonth(), next = Date.UTC(y, m + 1, 1) / DAY, of = next - Date.UTC(y, m, 1) / DAY, end = Math.min(next, z);
    out.push({ month: `${y}-${String(m + 1).padStart(2, "0")}-01`, days: end - d, of }); d = end;
  }
  return out;
}
/** เป้ารวมของสาขาในช่วง · by = เดือน → เป้า */
export function goalSum(months: GoalMonth[], by: Record<string, number> | undefined): number | null {
  if (!months.length || months.some((m) => !((by?.[m.month] ?? 0) > 0))) return null;
  return Math.round(months.reduce((a, m) => a + (by![m.month] * m.days) / m.of, 0) * 100) / 100;
}
export const goalMissing = (months: GoalMonth[], by: Record<string, number> | undefined) => months.filter((m) => !((by?.[m.month] ?? 0) > 0)).map((m) => m.month);
