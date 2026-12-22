// ตัวช่วยหน้าขาย: คิดจากบิลของสาขาที่อยู่ในเครื่อง (ออฟไลน์ใช้ได้) — ขายบ่อย · มักซื้อคู่กัน
import type { Order } from "@/lib/types";

export type SellInsights = {
  /** จำนวนชิ้นที่ขายได้ต่อสินค้า (ไม่นับของแถม) */
  sold: Map<string, number>;
  /** สินค้า → สินค้าที่อยู่บิลเดียวกัน → จำนวนบิล */
  pairs: Map<string, Map<string, number>>;
};

const COUNTED = new Set(["completed", "partially_refunded"]);

export function buildSellInsights(orders: Pick<Order, "status" | "items">[]): SellInsights {
  const sold = new Map<string, number>(), pairs: SellInsights["pairs"] = new Map();
  for (const o of orders) {
    if (!COUNTED.has(o.status)) continue;
    const ids = new Set<string>();
    for (const it of o.items ?? []) {
      if (!it.product_id || it.is_gift) continue;
      sold.set(it.product_id, (sold.get(it.product_id) ?? 0) + it.qty);
      ids.add(it.product_id);
    }
    if (ids.size < 2 || ids.size > 12) continue; // บิลใหญ่มาก (ขายส่ง) ไม่บอกว่าอะไรซื้อคู่กัน
    for (const a of ids) for (const b of ids) {
      if (a === b) continue;
      const m = pairs.get(a) ?? new Map<string, number>();
      m.set(b, (m.get(b) ?? 0) + 1); pairs.set(a, m);
    }
  }
  return { sold, pairs };
}

/** สินค้าที่มักซื้อคู่กับของในตะกร้า — ต้องเคยอยู่บิลเดียวกันอย่างน้อย minBills บิล (กันเรื่องบังเอิญ) */
export function suggestPairs(ins: SellInsights, inCart: string[], minBills = 2): { id: string; bills: number }[] {
  const have = new Set(inCart), score = new Map<string, number>();
  for (const id of have) for (const [other, n] of ins.pairs.get(id) ?? []) if (!have.has(other)) score.set(other, Math.max(score.get(other) ?? 0, n));
  return [...score].filter(([, n]) => n >= minBills).sort((a, b) => b[1] - a[1]).map(([id, bills]) => ({ id, bills }));
}
