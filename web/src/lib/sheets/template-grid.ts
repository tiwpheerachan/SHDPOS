// =====================================================================
// ชีตแม่แบบ "ตั้งราคาสินค้า" → ตารางนำเข้าราคา (หัวตารางมาตรฐาน MAP_HEAD + แถว)
//   ใช้ร่วม: พรีวิวที่เซิร์ฟเวอร์ (/api/admin/sheets/preview) และปุ่ม "นำไปใช้" (ApplyDialog → ImportPricesModal)
//   → พรีวิวกับการนำเข้าจริงได้ตารางเดียวกันทุกตัวอักษร แล้วผ่านตัวตรวจเดียวกัน (lib/pricing/import-rows)
// =====================================================================
import { MAP_HEAD, type ColKey } from "@/lib/pricing/import-parse";
import { dateFromSerial } from "./model";
import type { SheetTemplate, TplRecord } from "./templates";

const PRICE_KEYS: ColKey[] = ["sku", "new_list", "special", "start", "end", "branches", "type", "promo", "rounding"];

export function priceTemplateGrid(t: SheetTemplate, recs: TplRecord[]): { grid: unknown[][]; rows: number[] } {
  const keys = PRICE_KEYS.filter((k) => t.columns.some((c) => c.key === k));
  const head = keys.map((k) => MAP_HEAD[k]);
  const body = recs.map((x) => keys.map((k) => {
    const c = x.raw[k]; if (!c) return null;
    const col = t.columns.find((y) => y.key === k)!;
    if (col.opts) return x.errors[k] ? c.v : x.rec[k]; // dropdown → ค่าระบบ (monthly/baht …)
    if (typeof c.v === "number" && (c.fmt === "date" || c.fmt === "datetime")) return dateFromSerial(c.v).toISOString().slice(0, 10);
    return c.v;
  }));
  return { grid: [head, ...body], rows: recs.map((x) => x.r) };
}
