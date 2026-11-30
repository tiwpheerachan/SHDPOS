// โหลดค่าตั้งงานติดฟิล์มจากฐานข้อมูล → FilmConfigData (ใช้คำนวณราคา/ตัดสต๊อกฝั่งเซิร์ฟเวอร์)
import type { SupabaseClient } from "@supabase/supabase-js";
import { priceKey, type FilmConfigData } from "@/lib/film/quote";

/** branchId = กรองรุ่น/ความเข้มที่ปิดในสาขานั้น (film_branch_off) — ใช้ทั้งหน้าร้านและตอนตรวจบิล */
export async function loadFilmConfig(sb: SupabaseClient, branchId?: string | null): Promise<FilmConfigData & { brand_id: string | null }> {
  const [cfg, sizes, positions, areas, series, shades, prices] = await Promise.all([
    sb.from("film_config").select("*").eq("id", 1).maybeSingle(),
    sb.from("film_sizes").select("*").order("sort"),
    sb.from("film_positions").select("*").order("sort"),
    sb.from("film_size_areas").select("*"),
    sb.from("film_series").select("*").order("sort"),
    sb.from("film_shades").select("series_code,shade,model_code,stock_product_id,feet_per_unit,active,products:stock_product_id(sku,name_th)").order("shade"),
    sb.from("film_prices").select("*"),
  ]);
  const rollRows = await sb.from("film_shade_rolls").select("series_code,shade,product_id,roll_sqft,sort,products:product_id(sku,name_th,is_active)");
  if (rollRows.error) throw Error(rollRows.error.message);
  // ยอดพร้อมขายของทุกม้วนในสาขา (คงเหลือ − จองไว้) — ใช้เลือกม้วนเต็ม/small pack ที่สาขามีจริง
  const rollPids = [...new Set((rollRows.data ?? []).map((r) => r.product_id as string))];
  const stockMap = new Map<string, number>();
  if (branchId && rollPids.length) {
    const st = await sb.from("stock_levels").select("product_id,qty_on_hand,qty_reserved,qty_reserved_order,qty_quarantine").eq("branch_id", branchId).in("product_id", rollPids);
    if (st.error) throw Error(st.error.message);
    for (const r of st.data ?? []) stockMap.set(r.product_id as string, Number(r.qty_on_hand ?? 0) - Number(r.qty_reserved ?? 0) - Number(r.qty_reserved_order ?? 0) - Number(r.qty_quarantine ?? 0));
  }
  const rollsOf = (se: string, shade: number) => (rollRows.data ?? []).filter((r) => r.series_code === se && Number(r.shade) === shade).flatMap((r) => {
    const pr = (Array.isArray(r.products) ? r.products[0] : r.products) as { sku?: string; name_th?: string; is_active?: boolean } | null | undefined;
    if (!pr || pr.is_active === false) return [];
    return [{ product_id: r.product_id as string, sku: pr.sku ?? "", name: pr.name_th ?? null, roll_sqft: r.roll_sqft == null ? null : Number(r.roll_sqft), sort: Number(r.sort ?? 1),
      stock: branchId ? (stockMap.get(r.product_id as string) ?? 0) : null }];
  }).sort((a, b) => a.sort - b.sort);
  const off = branchId ? await sb.from("film_branch_off").select("series_code,shade").eq("branch_id", branchId) : { data: [], error: null };
  const err = [cfg, sizes, positions, areas, series, shades, prices, off].find((r) => r.error);
  if (err?.error) throw Error(err.error.message);
  const c = cfg.data ?? {};
  const areaMap: Record<string, Record<string, number>> = {};
  for (const a of areas.data ?? []) (areaMap[a.size_code] ??= {})[a.position_code] = Number(a.sqft);
  const priceMap: Record<string, number> = {};
  for (const p of prices.data ?? []) priceMap[priceKey(p.series_code, p.size_code, p.position_code)] = Number(p.price);
  return {
    brand_id: c.brand_id ?? null,
    rules: { one_series_per_car: c.one_series_per_car ?? true, full_car_only: c.full_car_only ?? true, mixed_shades: c.mixed_shades ?? true, roll_width_ft: Number(c.roll_width_ft ?? 5), round_up_feet: c.round_up_feet ?? true, stock_unit: c.stock_unit === "ft" ? "ft" : "sqft" },
    sizes: sizes.data ?? [], positions: positions.data ?? [], areas: areaMap,
    series: (series.data ?? []).map((s) => ({ ...s, active: !!s.active && !(off.data ?? []).some((o) => o.series_code === s.code && Number(o.shade) === 0) })),
    shades: (shades.data ?? []).map((s) => {
      const pr = (Array.isArray(s.products) ? s.products[0] : s.products) as { sku?: string; name_th?: string } | null | undefined;
      return { series_code: String(s.series_code), shade: Number(s.shade), model_code: String(s.model_code), stock_product_id: (s.stock_product_id as string | null) ?? null,
        sku: pr?.sku ?? null, product_name: pr?.name_th ?? null, feet_per_unit: Number(s.feet_per_unit), rolls: rollsOf(String(s.series_code), Number(s.shade)),
        active: !!s.active && !(off.data ?? []).some((o) => o.series_code === s.series_code && (Number(o.shade) === 0 || Number(o.shade) === Number(s.shade))) };
    }),
    prices: priceMap,
  };
}
