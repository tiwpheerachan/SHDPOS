// =====================================================================
// Promo — ประเมินของแถมอัตโนมัติจากแคมเปญ (pure function)
//   ของแถมแบ่งเป็น "ช่อง": แถวที่ไม่มีกลุ่ม = ช่องละตัว (แถมแน่นอน) · แถวกลุ่มเดียวกัน = เลือก 1 ตัว (ลำดับสำรองตาม priority)
//   ตัวที่ถูกเลือก: ตัวที่พนักงานกดเปลี่ยน (ถ้ายังขายได้) → ไม่งั้นตัวแรกตามลำดับที่ของพอ
//   ทุกตัวในช่องขายไม่ได้ (หมด/ระงับ/ปิด): แคมเปญอนุญาต = ข้ามของแถม (เซิร์ฟเวอร์ตรวจซ้ำ) · ไม่อนุญาต = ใส่ตัวแรกไว้ (ชำระไม่ผ่าน ต้องให้ผู้ดูแลแก้)
// =====================================================================
import type { CartLine, Product } from "../types";
import type { GiftCampaign } from "../data/repo";
import { tr } from "@/lib/i18n/tr";

export interface GiftOption { product: Product; qty: number; available: number; ok: boolean; blocked: boolean }
export interface GiftSlot { key: string; campaignId: string; campaignName: string; options: GiftOption[]; chosen: string | null; skipped: boolean; /** สิทธิ์เต็ม · จำนวนที่ให้จริง (พนักงานลด/เอาออกได้) */ entitled: number; taken: number }
export interface GiftResult {
  gifts: CartLine[];
  warnings: string[];
  /** ช่องของแถมทั้งหมด — ใช้แสดงปุ่ม "เปลี่ยนของแถม" */
  slots: GiftSlot[];
}

export function computeCampaignGifts(
  saleLines: CartLine[],
  campaigns: GiftCampaign[],
  productBySku: (sku: string) => Product | undefined,
  stockQty: (productId: string) => number,
  choice: Record<string, string> = {},
  /** ช่อง → จำนวนที่ลูกค้ารับจริง (0 = ไม่รับ) · ไม่ระบุ = เต็มสิทธิ์ */
  take: Record<string, number> = {},
): GiftResult {
  const gifts: CartLine[] = [];
  const warnings: string[] = [];
  const slots: GiftSlot[] = [];

  for (const c of campaigns) {
    // บรรทัดที่ "ร่วมรายการ" กับแคมเปญนี้ (ไม่รวมของแถม)
    const eligibleLines = saleLines.filter((l) => {
      if (l.is_gift) return false;
      if (c.eligible_scope === "selected" && !c.eligible_skus.includes(l.sku)) return false;
      if (c.brand_ids.length) {
        const p = l.product_id ? productBySku(l.sku) : undefined;
        if (!p || !p.brand_id || !c.brand_ids.includes(p.brand_id)) return false;
      }
      return true;
    });
    if (eligibleLines.length === 0) continue;

    const totalQty = eligibleLines.reduce((s, l) => s + l.qty, 0);
    const maxSkuQty = Math.max(...eligibleLines.map((l) => l.qty));
    const baseQty = c.eligible_across_sku ? totalQty : maxSkuQty;
    const eligibleSpend = eligibleLines.reduce((s, l) => s + l.unit_price * l.qty, 0);

    const minQty = c.eligible_min_qty ?? 1;
    if (baseQty < minQty) continue;
    if (eligibleSpend < (c.min_spend ?? 0)) continue;

    // จำนวนชุดของแถม
    let sets = c.gift_mode === "per_item" ? Math.floor(baseQty / Math.max(c.gift_per_qty || 1, 1)) : 1;
    if (c.gift_cap != null) sets = Math.min(sets, c.gift_cap);
    if (sets <= 0) continue;

    // จัดเป็นช่อง
    const groups = new Map<string, typeof c.gift_skus>();
    for (const g of [...c.gift_skus].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0) || a.sku.localeCompare(b.sku))) {
      const k = g.group ? `g:${g.group}` : `#${g.sku}`;
      groups.set(k, [...(groups.get(k) ?? []), g]);
    }
    for (const [gk, rows] of groups) {
      const key = `${c.id}:${gk}`;
      const options: GiftOption[] = [];
      for (const g of rows) {
        const p = productBySku(g.sku);
        if (!p) { warnings.push(tr(`ของแถม ${g.sku} ไม่พบในระบบ (${c.name})`, `Gift ${g.sku} not found in system (${c.name})`, `系统中未找到赠品 ${g.sku}（${c.name}）`)); continue; }
        const qty = sets * (g.gift_qty || 1);
        const local = p.is_stocked ? stockQty(p.id) : Infinity;
        const available = g.sellable != null ? Math.min(Number(g.sellable), local) : local;
        const need = Math.min(qty, Math.max(0, take[key] ?? qty));
        const ok = !!p.is_active && !g.blocked && available >= Math.max(1, need);
        options.push({ product: p, qty, available, ok, blocked: !!g.blocked });
      }
      if (!options.length) continue;
      const picked = options.find((o) => o.product.id === choice[key] && o.ok) ?? options.find((o) => o.ok) ?? null;
      const none = take[key] === 0; // พนักงานเอาของแถมช่องนี้ออกแล้ว
      const allOut = !picked && !none;
      const skip = allOut && !!c.gift_allow_skip;
      const use = picked ?? (skip ? null : options[0]);
      const taken = use ? Math.min(use.qty, Math.max(0, take[key] ?? use.qty)) : 0;
      if (allOut) warnings.push(skip
        ? tr(`ของแถม (${c.name}) หมดทุกตัว — ขายต่อได้โดยไม่มีของแถม`, `All gift options for ${c.name} are out — sale continues without a gift`, `${c.name} 赠品已全部缺货 — 可无赠品继续销售`)
        : tr(`ของแถม ${options[0].product.name_th} ขายไม่ได้/คงเหลือไม่พอ (${c.name}) — ให้ผู้ดูแลเพิ่มของแถมสำรองในแคมเปญ`, `Gift ${options[0].product.name_th} unavailable (${c.name}) — ask an admin to add an alternative gift`, `赠品 ${options[0].product.name_th} 不可用（${c.name}）`));
      else if (choice[key] && picked && picked.product.id !== choice[key]) warnings.push(tr(`ของแถมที่เลือกไว้หมด — เปลี่ยนเป็น ${picked.product.name_th} ให้แล้ว (${c.name})`, `Chosen gift is out — switched to ${picked.product.name_th} (${c.name})`, `所选赠品缺货 — 已改为 ${picked.product.name_th}`));
      slots.push({ key, campaignId: c.id, campaignName: c.name, options, chosen: use?.product.id ?? null, skipped: skip, entitled: use?.qty ?? 0, taken });
      if (!use || taken <= 0) continue;
      const p = use.product;
      gifts.push({
        lineId: `gift:${key}`,
        product_id: p.id,
        sku: p.sku,
        name: p.name_th,
        kind: "goods",
        qty: taken,
        gift_declined: use.qty - taken || undefined,
        unit_price: 0,
        list_price: p.price,
        discount_amount: 0,
        discount_percent: 0,
        unit_cost: p.cost,
        track_serial: p.track_serial,
        serials: [],
        salesperson_id: null,
        is_gift: true,
        gift_source: "campaign",
        gift_campaign_id: c.id,
        gift_slot: key,
      });
    }
  }
  return { gifts, warnings, slots };
}

/** ลายเซ็นเทียบว่าเซ็ตของแถมเปลี่ยนไหม (กันลูปใน effect) */
export function giftSig(lines: CartLine[]): string {
  return lines
    .filter((l) => l.gift_source === "campaign")
    .map((l) => `${l.gift_campaign_id}:${l.sku}:${l.qty}:${l.gift_declined ?? 0}`)
    .sort()
    .join("|");
}
