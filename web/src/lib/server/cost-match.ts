// =====================================================================
// จับคู่แถวต้นทุน (SKU + ต้นทุนใหม่) กับสินค้า — ตัวตรวจเดียวกันของ
//   • /api/admin/costs {action:"preview"} (หน้านำเข้าต้นทุน / ปุ่มนำไปใช้ในชีต) และ
//   • พรีวิวชีตแม่แบบ "ต้นทุนสินค้า" (/api/admin/sheets/preview)
//   กติกา: SKU ไม่สนตัวพิมพ์/ช่องว่างหัวท้าย · สินค้านอกแบรนด์ที่ดูต้นทุนได้ = เหมือนไม่พบ (ไม่เปิดเผยต้นทุนเดิม)
//          ค่า 0 – 100,000,000 · ซ้ำ = ใช้แถวแรก · เท่าเดิม (±0.00005) = ไม่เปลี่ยน · เก็บทศนิยม 4 ตำแหน่ง
// =====================================================================
export type CostProduct = { id: string; sku: string; name_th: string; cost: number | null; brand_id: string | null; price?: number; is_active?: boolean };
export type CostResult<P extends CostProduct> = { i: number; sku: string; raw: string; status: "changed" | "unchanged" | "unknown" | "invalid" | "dup"; product?: P; old?: number; cost?: number };

export function matchCostRows<P extends CostProduct>(products: P[], okBrand: (b: string | null) => boolean, rows: { sku?: unknown; cost?: unknown }[]) {
  const bySku = new Map(products.filter((p) => okBrand(p.brand_id)).map((p) => [p.sku.toUpperCase(), p]));
  const seen = new Set<string>();
  const results: CostResult<P>[] = [];
  rows.forEach((r, i) => {
    const sku = String(r.sku ?? "").trim(); const rawS = String(r.cost ?? "");
    if (!sku) return;
    const p = bySku.get(sku.toUpperCase()); if (!p) { results.push({ i, sku, raw: rawS, status: "unknown" }); return; }
    const raw = rawS.replace(/[,\s฿]/g, ""); const v = Number(raw);
    if (raw === "" || !Number.isFinite(v) || v < 0 || v > 1e8) { results.push({ i, sku, raw: rawS, status: "invalid", product: p }); return; }
    if (seen.has(p.id)) { results.push({ i, sku, raw: rawS, status: "dup", product: p }); return; }
    seen.add(p.id);
    const old = Number(p.cost ?? 0);
    if (Math.abs(old - v) < 0.00005) { results.push({ i, sku, raw: rawS, status: "unchanged", product: p, old, cost: old }); return; }
    results.push({ i, sku, raw: rawS, status: "changed", product: p, old, cost: Math.round(v * 10000) / 10000 });
  });
  return {
    results,
    matched: results.filter((x) => x.status === "changed").map((x) => ({ product_id: x.product!.id, sku: x.product!.sku, name: x.product!.name_th, old: x.old!, cost: x.cost! })),
    unknown: [...new Set(results.filter((x) => x.status === "unknown").map((x) => x.sku))],
    invalid: results.filter((x) => x.status === "invalid").map((x) => ({ sku: x.sku, raw: x.raw })),
    unchanged: results.filter((x) => x.status === "unchanged").length,
  };
}
