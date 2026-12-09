// ราคาที่ใช้ขายจริง (ราคาช่วงเวลาทับราคาหลัก) — ตัวคิดเดียวกับหน้าร้าน: SQL pos_effective_prices (0081)
//   ใช้ก่อนตรวจราคาในบิล (checkout / ขายก่อนรอปิดบิล) เพื่อให้ราคาที่หน้าร้านเห็น = ราคาที่เซิร์ฟเวอร์ยอมรับ
import type { SupabaseClient } from "@supabase/supabase-js";

export type EffectivePrice = { product_id: string; list_price: number; price: number; rule_id: string | null; rule_name: string | null; price_type: string | null; ends_at: string | null };

// PostgREST คืนผลได้สูงสุด 1,000 แถวต่อครั้ง (max-rows) → ดึงทีละหน้า/ทีละชุดจนครบ (เดิมสินค้าเกิน 1,000 ตัวไม่ได้ราคาโปร)
const PAGE = 1000;
/** opts.onlyRules = คืนเฉพาะสินค้าที่มีกฎราคาช่วงเวลามีผล (rule_id ไม่ว่าง) — กรองในฐานข้อมูล ไม่ต้องไล่ทุกหน้าของสินค้าทั้งหมด */
export async function effectivePrices(sb: SupabaseClient, branchId: string, ids: string[] | null, at?: string, opts: { onlyRules?: boolean } = {}): Promise<Map<string, EffectivePrice>> {
  const out = new Map<string, EffectivePrice>();
  const t = at ?? new Date().toISOString();
  const put = (rows: EffectivePrice[] | null) => { for (const r of rows ?? []) out.set(r.product_id, { ...r, price: Number(r.price), list_price: Number(r.list_price) }); };
  if (ids === null) {
    for (let from = 0; from < 200_000; from += PAGE) {
      let q = sb.rpc("pos_effective_prices", { p_branch: branchId, p_ids: null, p_at: t });
      if (opts.onlyRules) q = q.not("rule_id", "is", null);
      const { data, error } = await q.order("product_id").range(from, from + PAGE - 1);
      if (error) throw new Error("อ่านราคาขายไม่สำเร็จ");
      put(data as EffectivePrice[]);
      if (!data || data.length < PAGE) break;
    }
    return out;
  }
  for (let i = 0; i < ids.length; i += PAGE) {
    const { data, error } = await sb.rpc("pos_effective_prices", { p_branch: branchId, p_ids: ids.slice(i, i + PAGE), p_at: t });
    if (error) throw new Error("อ่านราคาขายไม่สำเร็จ");
    put(data as EffectivePrice[]);
  }
  return out;
}

/** คืนสินค้าชุดเดิม แต่ price = ราคาที่ใช้ขาย ณ เวลา/สาขา (คง list_price ไว้ดูราคาหลัก) */
export async function withEffectivePrices<T extends { id: string; price: unknown }>(sb: SupabaseClient, branchId: string, products: T[], at?: string): Promise<(T & { list_price: number })[]> {
  if (!products.length) return [];
  const m = await effectivePrices(sb, branchId, products.map((p) => p.id), at);
  return products.map((p) => ({ ...p, list_price: Number(p.price), price: m.get(p.id)?.price ?? Number(p.price) }));
}
