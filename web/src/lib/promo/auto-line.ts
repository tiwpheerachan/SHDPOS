// =====================================================================
// โปรที่ผูกกับสินค้า → ใส่ให้อัตโนมัติ (ค่าเริ่มต้น) · พนักงานกดเอาออก/ใส่กลับ/เปลี่ยนโปรเองได้ (pure function)
//   ไม่ใส่เอง: พนักงานเอาออกแล้ว (promo_off) · มีส่วนลดกดเองอยู่ (กันลดซ้ำชั้น) · โปรเฉพาะกลุ่มลูกค้า (เครื่องไม่รู้กลุ่ม)
//             · จำกัดสิทธิ์ต่อคนแต่ยังไม่เลือกลูกค้า · โปรเดียวกันใช้เป็นคูปองทั้งบิลแล้ว · โหมดขายก่อน
//   โปรที่พนักงานเลือกเอง (ไม่มีธง auto) จะไม่ถูกแตะ
// =====================================================================
import type { CartLine, LineCampaign } from "../types";
import type { PromoCampaign } from "../data/repo";
import { lineCampaignDiscount, lineManualDiscount } from "../money";

export const toLineCampaign = (p: PromoCampaign, auto = false): LineCampaign => ({
  id: p.id, code: p.code, name: p.name, type: p.type, value: p.value, max_discount: p.max_discount ?? null, ...(auto ? { auto: true } : {}),
});

/** ยอดที่โปรนี้ลดให้บรรทัดนี้ได้ (0 = ไม่เข้าเงื่อนไข) — เงื่อนไขเดียวกับ pos_apply_line_campaigns */
export function linePromoAmount(l: CartLine, p: PromoCampaign): number {
  if (l.is_gift || l.film_job_id || l.kind !== "goods" || !p.target_skus.includes(l.sku)) return 0;
  if (l.unit_price * l.qty < p.min_spend || l.qty < (p.min_qty ?? 1)) return 0;
  return lineCampaignDiscount({ ...l, campaign: toLineCampaign(p) });
}

export interface AutoPromoChange { lineId: string; name: string; campaign: LineCampaign | null; amount: number }

export function autoLinePromos(lines: CartLine[], promos: PromoCampaign[], ctx: { hasCustomer: boolean; couponCode: string | null; off: boolean }): AutoPromoChange[] {
  const usable = ctx.off ? [] : promos.filter((p) => p.target_skus.length && !p.segment && (!p.per_customer || ctx.hasCustomer) && p.code !== ctx.couponCode);
  const out: AutoPromoChange[] = [];
  for (const l of lines) {
    if (l.is_gift || l.film_job_id || (l.campaign && !l.campaign.auto)) continue;
    if (!l.campaign && (l.promo_off || lineManualDiscount(l) > 0)) continue;
    const best = usable.map((p) => ({ p, amt: linePromoAmount(l, p) })).filter((x) => x.amt > 0)
      .sort((a, b) => b.amt - a.amt || a.p.code.localeCompare(b.p.code))[0];
    const next = best ? toLineCampaign(best.p, true) : null, cur = l.campaign ?? null;
    if (next?.id === cur?.id && next?.value === cur?.value && next?.type === cur?.type && next?.max_discount === cur?.max_discount) continue;
    out.push({ lineId: l.lineId, name: l.name, campaign: next, amount: best?.amt ?? 0 });
  }
  return out;
}
