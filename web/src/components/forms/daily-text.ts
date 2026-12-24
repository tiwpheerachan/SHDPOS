// ข้อความ 3 ภาษาและแบบตั้งต้นของรายงานขายประจำวัน (0183)
import type { FormField, Metric } from "@/lib/forms";
import { PCT_METRICS } from "@/lib/forms";
import type { Slot } from "@/lib/daily-report";
type Lx = (th: string, en: string, zh: string) => string;
export const reportMetricText = (L: Lx) => ({
  target: L("เป้าเดือนนี้ (บาท)", "Monthly target (฿)", "本月目标（฿）"),
  mtd: L("ยอดสะสมเดือนนี้ (บาท)", "Month-to-date sales (฿)", "本月累计（฿）"),
  mtd_ach: L("สำเร็จจากเป้าเดือน (%)", "Monthly target reached (%)", "月目标达成率（%）"),
  mtd_gap: L("ขาดจากเป้าเดือน (บาท)", "Gap to monthly target (฿)", "距月目标差额（฿）"),
  avg: L("ยอดเฉลี่ยต่อวัน (บาท)", "Daily average (฿)", "日均销售额（฿）"),
  forecast: L("คาดการณ์สิ้นเดือน (บาท)", "Month-end forecast (฿)", "月末预测（฿）"),
  forecast_ach: L("คาดการณ์เทียบเป้า (%)", "Forecast vs target (%)", "预测达成率（%）"),
  today_target: L("เป้าวันนี้ (บาท)", "Today's target (฿)", "今日目标（฿）"),
  today_ach: L("สำเร็จจากเป้าวันนี้ (%)", "Today's target reached (%)", "今日达成率（%）"),
  today_gap: L("ขาดจากเป้าวันนี้ (บาท)", "Gap to today's target (฿)", "距今日目标差额（฿）"),
  walkin_sales: L("ยอดหน้าร้าน Walk-in (บาท)", "Walk-in sales (฿)", "到店销售额（฿）"),
  col_sales: L("ยอดออนไลน์ COL (บาท)", "Online (COL) sales (฿)", "线上 COL 销售额（฿）"),
});
export const slotText = (s: Slot, L: Lx) => ({
  walkins: L("ลูกค้าเข้าร้าน", "Store traffic", "进店客流"),
  traffic_reason: L("เหตุผลที่คนเข้ามากหรือน้อย", "Reasons for high or low traffic", "客流高低的原因"),
  assisted: L("ลูกค้าที่ได้ดูแล", "Assisted customers", "已接待顾客"),
  unassisted: L("ลูกค้าที่ไม่ได้ดูแล", "Unassisted customers", "未接待顾客"),
  missed_reason: L("เหตุผลที่ดูแลไม่ทัน", "Reasons for missed engagements", "未能接待的原因"),
  presented: L("ได้แนะนำสินค้า", "Product presentations", "产品介绍"),
  demoed: L("ได้สาธิตสินค้า", "Product demonstrations", "产品演示"),
  browsing: L("เดินดูอย่างเดียว", "Browsing only", "仅浏览"),
  competitive: L("ผลกระทบจากคู่แข่ง", "Competitive impact", "竞品影响"),
  present: L("พนักงานที่มาทำงาน", "Staff present", "到岗人员"),
  dayoff: L("พนักงานวันหยุด", "Staff on day off", "休息人员"),
  absent: L("พนักงานที่ขาดหรือลา", "Staff absent", "缺勤人员"),
  absent_reason: L("เหตุผลที่ขาดหรือลา", "Why absent", "缺勤原因"),
  nonpurchase: L("เหตุผลที่ลูกค้าไม่ซื้อ", "Reasons for not buying", "未购买原因"),
  col_reason: L("เหตุผลของออเดอร์ COL", "Reasons for COL orders", "COL 订单原因"),
})[s];
/** ตัวเลขที่ระบบเติม → ข้อความ (เปอร์เซ็นต์/จำนวน) */
export const autoText = (m: Metric | undefined, v: number) => (m && PCT_METRICS.includes(m) ? `${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}%` : v.toLocaleString("en-US", { maximumFractionDigits: 0 }));

export function dailyFields(L: Lx, make: (t: FormField["type"]) => FormField, metric: (m: Metric) => string): FormField[] {
  const S = (label: string): FormField => ({ ...make("section"), label }), A = (m: Metric): FormField => ({ ...make("auto"), label: metric(m), metric: m });
  const N = (slot: Slot, o: Partial<FormField> = {}): FormField => ({ ...make("number"), label: slotText(slot, L), slot, unit: L("กลุ่ม", "groups", "组"), ...o });
  const W = (type: "text" | "list", slot: Slot, o: Partial<FormField> = {}): FormField => ({ ...make(type), label: slotText(slot, L), slot, required: false, ...o });
  const sales: Metric[] = ["target", "mtd", "mtd_ach", "forecast", "today_target", "sales", "walkin_sales", "col_sales", "today_ach", "bills"];
  return [
    S(L("ยอดขาย (ระบบเติมให้)", "Sales (filled by system)", "销售（系统填写）")), ...sales.map(A),
    S(L("ลูกค้าเข้าร้าน", "Customer traffic", "进店客流")),
    N("walkins", { prefill: "visits", help: L("นับทุกกลุ่มที่เข้าร้าน รวมคนที่ซื้อ", "Every group that came in, including buyers", "所有进店组数，含已购买") }),
    W("text", "traffic_reason", { required: true }), N("assisted"), N("unassisted"), W("text", "missed_reason"),
    S(L("การขาย", "Selling", "销售过程")), N("presented"), N("demoed"), N("browsing", { prefill: "looking" }),
    W("list", "nonpurchase", { prefill: "lost", help: L("1 บรรทัดต่อลูกค้า 1 กลุ่ม เช่น กำลังเทียบหลายแบรนด์ ราคายังสูงไป", "One line per group, e.g. comparing brands, price too high", "每组顾客一行，如：正在比较品牌，价格偏高") }),
    W("list", "col_reason"),
    S(L("คู่แข่งและกำลังคน", "Competitors and staffing", "竞品与人员")), W("text", "competitive"),
    W("text", "present", { required: true, help: L("ใส่ชื่อหรือจำนวนคน", "Names or head count", "姓名或人数") }), W("text", "dayoff"), W("text", "absent"), W("text", "absent_reason"),
  ];
}
