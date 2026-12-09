// =====================================================================
// จำลองตัวคิดราคากลาง pos_effective_prices (0081 · 0126 · 0132 ช่วงเวลาในวัน) แบบไม่แตะฐานข้อมูล — ใช้พรีวิว "หลังแก้"
//   ราคาหลัก = ราคาตั้งล่วงหน้าที่ถึงเวลาแล้วล่าสุด (price_list_schedules pending) ไม่งั้น products.price
//   กฎที่มีผล: status=active · starts_at ≤ at < ends_at · ช่วงวัน/เวลา (เวลาไทย) · สาขา (ว่าง = ทุกสาขา) · ขอบเขต sku/หมวด/แบรนด์
//              · ราคาหลัก > 0 · ราคาจากกฎ (pos_price_rule_value) ไม่เป็น null
//   ลำดับ: sku ก่อน หมวด ก่อน แบรนด์ → เริ่มทีหลังก่อน → สร้างทีหลังก่อน (ตรงกับ ORDER BY ใน SQL)
//   ต้องตรงกับ SQL ทุกกรณี — scripts/test-sheet-template-preview.ts เทียบกับ pos_effective_prices จริง (ในธุรกรรมที่ย้อนกลับ)
// =====================================================================
import { ruleValue, type PriceMode, type Rounding } from "./rules";

export type SimRule = {
  id: string; name: string; price_type: string; scope: "sku" | "category" | "brand"; brand_id: string | null; category_id: string | null; product_ids: string[];
  mode: PriceMode; value: number; rounding: Rounding; branch_ids: string[]; starts_at: string; ends_at: string; status: string; created_at: string;
  days_of_week?: number[] | null; time_from?: string | null; time_to?: string | null;
};
export type SimProduct = { id: string; brand_id: string | null; category_id: string | null; price: number };
export type SimSchedule = { product_id: string; price: number; effective_at: string; status: string };
export type SimResult = { list_price: number; price: number; rule_id: string | null; rule_name: string | null; price_type: string | null; ends_at: string | null };

const t = (s: string) => Date.parse(s);
/** pos_in_time_window — วัน (0=อาทิตย์) และเวลา ตามเวลาไทย · ข้ามคืนได้ (22:00–02:00) */
export function inTimeWindow(days: number[] | null | undefined, from: string | null | undefined, to: string | null | undefined, atIso: string): boolean {
  const bkk = new Date(t(atIso) + 7 * 3600_000);
  if (days && days.length && !days.includes(bkk.getUTCDay())) return false;
  const sec = bkk.getUTCHours() * 3600 + bkk.getUTCMinutes() * 60 + bkk.getUTCSeconds() + bkk.getUTCMilliseconds() / 1000;
  const ts = (x: string) => { const [h, m, s] = x.split(":").map(Number); return h * 3600 + (m || 0) * 60 + (s || 0); };
  const f = from ? ts(from) : null, e = to ? ts(to) : null;
  if (f != null && e != null && f > e) return sec >= f || sec < e;
  return (f == null || sec >= f) && (e == null || sec < e);
}
const RANK = { sku: 0, category: 1, brand: 2 } as const;
export const ruleCovers = (r: SimRule, p: SimProduct) =>
  (r.scope === "sku" && r.product_ids.includes(p.id)) || (r.scope === "category" && r.category_id === p.category_id && (!r.brand_id || r.brand_id === p.brand_id)) || (r.scope === "brand" && r.brand_id === p.brand_id);

export function simulateEffective(p: SimProduct, rules: SimRule[], schedules: SimSchedule[], branch: string, atIso: string): SimResult & { candidates: SimRule[] } {
  const at = t(atIso);
  const due = schedules.filter((s) => s.product_id === p.id && s.status === "pending" && t(s.effective_at) <= at).sort((a, b) => t(b.effective_at) - t(a.effective_at))[0];
  const lp = due ? Number(due.price) : Number(p.price);
  const cands = lp > 0 ? rules.filter((r) => r.status === "active" && t(r.starts_at) <= at && t(r.ends_at) > at && inTimeWindow(r.days_of_week, r.time_from, r.time_to, atIso)
    && (!r.branch_ids.length || r.branch_ids.includes(branch)) && ruleCovers(r, p) && ruleValue(r.mode, Number(r.value), lp, r.rounding) != null) : [];
  cands.sort((a, b) => RANK[a.scope] - RANK[b.scope] || t(b.starts_at) - t(a.starts_at) || t(b.created_at) - t(a.created_at));
  const w = cands[0];
  return { list_price: lp, price: w ? ruleValue(w.mode, Number(w.value), lp, w.rounding)! : lp, rule_id: w?.id ?? null, rule_name: w?.name ?? null, price_type: w?.price_type ?? null, ends_at: w?.ends_at ?? null, candidates: cands };
}
