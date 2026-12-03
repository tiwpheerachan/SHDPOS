// =====================================================================
// ตารางตั้งราคา (ร่าง) → ข้อมูลสำหรับแชร์/ดาวน์โหลด — ไม่มีต้นทุน · เห็นเฉพาะแบรนด์ที่ผู้แชร์เห็น
//   ใช้ทั้งลิงก์สด (คำนวณใหม่ทุกครั้งที่เปิด) และภาพนิ่ง (คำนวณครั้งเดียวตอนสร้างลิงก์ เก็บใน share_links.snapshot)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { ruleValue } from "@/lib/pricing/rules";
import { effectivePrices } from "@/lib/server/effective-prices";
import { parsePriceValue, parseRounding } from "@/lib/pricing/import-parse";

export const SHEET_EDIT_KEYS = ["new_list", "special", "start", "end", "branches", "type", "promo", "rounding"] as const;
export type SheetEditKey = (typeof SHEET_EDIT_KEYS)[number];
export type SheetDraft = { id: string; name: string; edits: Record<string, Partial<Record<SheetEditKey, string>>>; product_ids: string[]; updated_at: string; version: number; owner_id: string };
export type SharedSheet = {
  name: string; updated_at: string; version: number; owner: string;
  rows: { sku: string; name: string; brand: string; category: string; active: boolean; list: number; now: number; ref: number | null; avg: number | null; edits: Partial<Record<SheetEditKey, string>>; final: number | null }[];
};

/** brands: null = ไม่จำกัด · onlyEdited: แชร์เฉพาะแถวที่กรอก */
export async function buildSharedSheet(sb: SupabaseClient, draft: SheetDraft, brands: string[] | null, onlyEdited = false, hide: string[] = []): Promise<SharedSheet> {
  const editedIds = Object.keys(draft.edits ?? {});
  const scope = onlyEdited ? editedIds : draft.product_ids?.length ? [...new Set([...draft.product_ids, ...editedIds])] : null;
  // PostgREST คืนได้ 1,000 แถว/ครั้ง → ดึงทีละหน้า (ขอบเขตเฉพาะสินค้า: ทีละ 500 id)
  type P = { id: string; sku: string; name_th: string; brand_id: string | null; category_id: string | null; price: number; is_active: boolean; dv_sku_id: string | null };
  const rows: P[] = [];
  const cols = "id,sku,name_th,brand_id,category_id,price,is_active,dv_sku_id";
  if (scope) { for (let i = 0; i < Math.min(scope.length, 20000); i += 500) rows.push(...(((await sb.from("products").select(cols).in("id", scope.slice(i, i + 500))).data ?? []) as P[])); rows.sort((a, b) => a.sku.localeCompare(b.sku)); }
  else for (let f = 0; f < 100_000; f += 1000) { const d = ((await sb.from("products").select(cols).order("sku").order("id").range(f, f + 999)).data ?? []) as P[]; rows.push(...d); if (d.length < 1000) break; }
  const prods = rows.filter((p) => brands === null || (p.brand_id && brands.includes(p.brand_id as string)));
  const ids = prods.map((p) => p.id as string);
  const dvIds = prods.map((p) => p.dv_sku_id).filter(Boolean) as string[];
  const [eff, stats, brandRows, catRows, owner] = await Promise.all([
    effectivePrices(sb, "00000000-0000-0000-0000-000000000000", ids).then((m) => ({ data: [...m.values()].map((x) => ({ product_id: x.product_id, price: x.price })) })),
    (async () => { const out: { sku_id: string; ref_price: number | null; avg_price_90d: number | null }[] = []; for (let k = 0; k < dvIds.length; k += 500) out.push(...(((await sb.from("dv_sku_stats").select("sku_id,ref_price,avg_price_90d").in("sku_id", dvIds.slice(k, k + 500))).data ?? []) as typeof out)); return { data: out }; })(),
    sb.from("brands").select("id,name"), sb.from("categories").select("id,name_th,name_en"),
    sb.from("employees").select("first_name,last_name,nickname").eq("id", draft.owner_id).maybeSingle(),
  ]);
  const em = new Map(((eff.data ?? []) as { product_id: string; price: number }[]).map((x) => [x.product_id, Number(x.price)]));
  const sm = new Map(((stats.data ?? []) as { sku_id: string; ref_price: number | null; avg_price_90d: number | null }[]).map((x) => [x.sku_id, x]));
  const bn = new Map((brandRows.data ?? []).map((b) => [b.id, b.name as string]));
  const cn = new Map((catRows.data ?? []).map((c) => [c.id, (c.name_th || c.name_en) as string]));
  const o = owner.data as { first_name?: string; last_name?: string; nickname?: string } | null;
  return {
    name: draft.name, updated_at: draft.updated_at, version: draft.version, owner: o ? o.nickname || [o.first_name, o.last_name].filter(Boolean).join(" ") : "",
    rows: prods.map((p) => {
      const e = draft.edits?.[p.id as string] ?? {};
      const st = p.dv_sku_id ? sm.get(p.dv_sku_id as string) : undefined;
      const nl = Number(String(e.new_list ?? "").replace(/[,\s฿]|บาท/g, "")), list = nl > 0 ? nl : Number(p.price) || 0;
      const sp = (e.special ?? "").trim() ? parsePriceValue(e.special) : null;
      const final = sp && !("error" in sp) ? ruleValue(sp.mode, sp.value, list, parseRounding(e.rounding) ?? "baht") : nl > 0 ? nl : null;
      return { sku: p.sku as string, name: p.name_th as string, brand: bn.get(p.brand_id as string) ?? "", category: cn.get(p.category_id as string) ?? "", active: !!p.is_active,
        list: Number(p.price) || 0, now: em.get(p.id as string) ?? (Number(p.price) || 0), ref: hide.includes("ref_price") ? null : st?.ref_price ?? null, avg: hide.includes("actual_price") || st?.avg_price_90d == null ? null : Math.round(Number(st.avg_price_90d)), edits: e, final };
    }),
  };
}
