// =====================================================================
// ตารางตั้งราคา (ร่าง) → ข้อมูลสำหรับแชร์/ดาวน์โหลด — ไม่มีต้นทุน · เห็นเฉพาะแบรนด์ที่ผู้แชร์เห็น
//   ใช้ทั้งลิงก์สด (คำนวณใหม่ทุกครั้งที่เปิด) และภาพนิ่ง (คำนวณครั้งเดียวตอนสร้างลิงก์ เก็บใน share_links.snapshot)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { ruleValue } from "@/lib/pricing/rules";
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
  let q = sb.from("products").select("id,sku,name_th,brand_id,category_id,price,is_active,dv_sku_id").order("sku").limit(5000);
  if (scope) q = q.in("id", scope.length ? scope.slice(0, 5000) : ["00000000-0000-0000-0000-000000000000"]);
  const prods = ((await q).data ?? []).filter((p) => brands === null || (p.brand_id && brands.includes(p.brand_id as string)));
  const ids = prods.map((p) => p.id as string);
  const dvIds = prods.map((p) => p.dv_sku_id).filter(Boolean) as string[];
  const [eff, stats, brandRows, catRows, owner] = await Promise.all([
    ids.length ? sb.rpc("pos_effective_prices", { p_branch: null, p_ids: ids }) : Promise.resolve({ data: [] }),
    dvIds.length ? sb.from("dv_sku_stats").select("sku_id,ref_price,avg_price_90d").in("sku_id", dvIds) : Promise.resolve({ data: [] }),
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
