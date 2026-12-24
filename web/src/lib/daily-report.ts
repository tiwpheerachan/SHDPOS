// รายงานขายประจำวัน (0183) — สูตรและรูปแบบข้อมูลกลาง ใช้ร่วมเซิร์ฟเวอร์ · ใบรายงาน · Excel
//   สูตรตามใบ DAILY SALES REPORT เดิมของร้าน (ตรวจกับใบจริง 22 ธ.ค.):
//     เฉลี่ยต่อวัน = MTD ÷ วันที่ผ่านมา · คาดการณ์สิ้นเดือน = เฉลี่ย × จำนวนวันในเดือน
//     เป้าวันนี้    = (เป้าเดือน − ยอดก่อนวันนี้) ÷ วันที่เหลือหลังวันนี้ (วันสุดท้ายหาร 1) · ถึงเป้าเดือนแล้ว = 0
export const SLOTS = ["walkins", "traffic_reason", "assisted", "unassisted", "missed_reason", "presented", "demoed", "browsing", "competitive", "present", "dayoff", "absent", "absent_reason", "nonpurchase", "col_reason"] as const;
export type Slot = (typeof SLOTS)[number];
/** ช่องที่ต้องเป็นจำนวนเต็มไม่ติดลบ */
export const COUNT_SLOTS: readonly Slot[] = ["walkins", "assisted", "unassisted", "presented", "demoed", "browsing"];
export const LIST_SLOTS: readonly Slot[] = ["nonpurchase", "col_reason"];
/** ช่องยอดขายในใบ: ปกติระบบเติม หัวหน้าเปลี่ยนที่มาได้ (0186) */
export const CELLS = ["target", "mtd", "ach", "gap", "avg", "today_target", "today", "walkin", "col", "today_ach", "today_gap", "forecast", "forecast_ach", "purchased", "rate"] as const;
export type SheetCell = (typeof CELLS)[number];
export const CELL_METRIC: Record<SheetCell, string> = { target: "target", mtd: "mtd", ach: "mtd_ach", gap: "mtd_gap", avg: "avg", today_target: "today_target", today: "sales", walkin: "walkin_sales", col: "col_sales", today_ach: "today_ach", today_gap: "today_gap", forecast: "forecast", forecast_ach: "forecast_ach", purchased: "bills", rate: "rate" };
export const PCT_CELLS: readonly SheetCell[] = ["ach", "today_ach", "forecast_ach", "rate"];

export type DayMath = {
  target: number | null; mtd: number; ach: number | null; gap: number | null; avg: number; forecast: number; forecastAch: number | null;
  todayTarget: number | null; today: number; walkin: number; col: number; todayAch: number | null; todayGap: number | null;
};
export const daysInMonth = (day: string) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)).getUTCDate();
export const monthOf = (day: string) => `${day.slice(0, 7)}-01`;
const r2 = (n: number) => Math.round(n * 100) / 100;
export function dayMath(o: { day: string; target: number | null; before: number; walkin: number; col: number }): DayMath {
  const d = Number(o.day.slice(8, 10)), dim = daysInMonth(o.day), today = r2(o.walkin + o.col), mtd = r2(o.before + today), avg = mtd / d, forecast = avg * dim, t = o.target;
  const todayTarget = t === null ? null : Math.max(0, r2((t - o.before) / Math.max(1, dim - d)));
  return { target: t, mtd, ach: t ? mtd / t : null, gap: t === null ? null : r2(t - mtd), avg: r2(avg), forecast: r2(forecast), forecastAch: t ? forecast / t : null,
    todayTarget, today, walkin: r2(o.walkin), col: r2(o.col), todayAch: todayTarget ? today / todayTarget : null, todayGap: todayTarget === null ? null : r2(todayTarget - today) };
}
export type DailyReport = {
  key: string; branch_id: string; branch_name: string; location: string; brand: string; brand_id: string | null; day: string;
  run_id: string | null; status: "sent" | "reviewed" | "waiting" | "none"; by: string | null; at: string | null;
  /** null = ผู้ดูไม่มีสิทธิ์ยอดขาย */ sales: DayMath | null; /** เห็นยอดเฉพาะบางแบรนด์ของสาขา */ partial: boolean;
  purchased: number | null; walkins: number | null; /** คนเข้ามาจากการแตะหน้าร้าน ไม่ใช่จากฟอร์ม */ walkins_auto: boolean; rate: number | null;
  slots: Partial<Record<Slot, string | number>>; extra: { label: string; value: string; /** ข้อในฟอร์ม */ id?: string }[];
};
/** อัตราซื้อของใบ: ผู้ซื้อ ÷ คนเข้า (คนเข้าน้อยกว่าผู้ซื้อ = ลืมนับ ใช้ผู้ซื้อเป็นฐาน ไม่เกิน 100%) */
export const convRate = (walkins: number | null, purchased: number | null) => (walkins === null || purchased === null ? null : Math.max(walkins, purchased) ? purchased / Math.max(walkins, purchased) : null);
const pc = (v: number | null) => (v === null ? null : Math.round(v * 10000) / 100);
/** ค่าของชนิดคำถาม "ระบบเติมให้" ชุดเป้า/สะสม */
export const metricsOf = (m: DayMath | null): Record<string, number | null> => ({ target: m?.target ?? null, mtd: m?.mtd ?? null, mtd_ach: pc(m?.ach ?? null), mtd_gap: m?.gap ?? null, avg: m?.avg ?? null, forecast: m?.forecast ?? null, forecast_ach: pc(m?.forecastAch ?? null), today_target: m?.todayTarget ?? null, today_ach: pc(m?.todayAch ?? null), today_gap: m?.todayGap ?? null, walkin_sales: m?.walkin ?? null, col_sales: m?.col ?? null });
export const linesOf = (v: unknown) => String(v ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
export const reportFile = (r: Pick<DailyReport, "branch_name" | "day">) => `daily-sales-${r.day}-${r.branch_name.replace(/[\\/:*?"<>|\s]+/g, "-")}`;
