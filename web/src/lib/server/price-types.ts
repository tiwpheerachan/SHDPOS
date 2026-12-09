// =====================================================================
// ประเภทราคา (pos_price_types · 0150) — ฝั่งเซิร์ฟเวอร์: โหลด (แคช 60 วิ) + ลงทะเบียนให้ตัวอ่าน/ตัวตรวจทุกตัวรู้จัก
//   price_type เป็นป้ายล้วน (ตัวคิดราคาไม่ใช้) → เพิ่มเองได้ · ยังไม่รัน 0150 = ใช้ 6 ค่าเดิม (เพิ่มไม่ได้ · ไม่พัง)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { BUILTIN_PRICE_TYPES, registerPriceTypes, type CustomPriceType } from "@/lib/pricing/rules";

export type PriceTypeRow = { code: string; label_th: string; label_en: string | null; label_zh: string | null; color: string | null; builtin: boolean; active: boolean; sort: number };
let cache: { at: number; rows: PriceTypeRow[] | null } | null = null;

/** null = ยังไม่มีตาราง (ยังไม่รัน 0150) */
export async function loadPriceTypes(sb: SupabaseClient, fresh = false): Promise<PriceTypeRow[] | null> {
  if (!fresh && cache && Date.now() - cache.at < 60_000) return cache.rows;
  const r = await sb.from("pos_price_types").select("code,label_th,label_en,label_zh,color,builtin,active,sort").order("sort").order("code");
  const rows = r.error ? null : ((r.data ?? []) as PriceTypeRow[]);
  cache = { at: Date.now(), rows };
  registerPriceTypes((rows ?? []).filter((x) => !x.builtin).map((x): CustomPriceType => ({ code: x.code, th: x.label_th, en: x.label_en, zh: x.label_zh, color: x.color, active: x.active })));
  return rows;
}
/** รหัสที่ใช้ได้ตอนนี้ (ตรวจก่อนเขียนกฎราคา) */
export async function priceTypeCodes(sb: SupabaseClient): Promise<Set<string>> {
  const rows = await loadPriceTypes(sb);
  return new Set(rows ? rows.filter((x) => x.active).map((x) => x.code) : BUILTIN_PRICE_TYPES);
}
export const invalidatePriceTypes = () => { cache = null; };
