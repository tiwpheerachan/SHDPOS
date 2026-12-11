// =====================================================================
// ผลงานพนักงาน — ตัวรวมยอดรายคนจากบิล (ใช้ทั้งหน้า /admin/sales?tab=staff และการตรวจตัวเลข)
//   นับตามรายการสินค้า: คนขาย = item.salesperson_id ?? order.salesperson_id ?? order.cashier_id (ชุดเดียวกับ byEmployee)
//   ยอดรายการ = ปันยอดบิลจริงตามสัดส่วน line_total (lineNet) → ยอดทุกคน + "ไม่ระบุพนักงาน" = ยอดบิลรวมของหน้ายอดขายพอดี
//   คืน/ยกเลิก: บิลสถานะ refunded / partially_refunded = บิลที่มีการคืน · voided = ยกเลิก (นับให้คนที่มีรายการในบิลนั้น)
// =====================================================================
import type { Order, OrderItem } from "@/lib/types";
import { isCountedSale, saleAt, bkkDay } from "@/lib/sales-basis";

export const sellerOf = (o: Order, it?: OrderItem | null): string | null => (it?.salesperson_id ?? o.salesperson_id ?? o.cashier_id) || null;

export type StaffAgg = {
  id: string;
  sales: number; bills: number; units: number; gp: number; discount: number;
  /** บิลที่คนนี้ขาย ≥ 2 ชิ้น (ไม่นับของแถม) — ใช้วัดการขายพ่วง */
  multiBills: number;
  giftLines: number; lines: number;
  /** บิลที่มีการคืน (คืนบางส่วน/ทั้งบิล) · ชิ้นที่ถูกคืน · บิลยกเลิก */
  returnBills: number; returnedUnits: number; voids: number;
  lastSale: string | null; activeDays: number;
  days: Map<string, number>; branchSales: Map<string, number>; brandSales: Map<string, number>;
  lark: number; pos: number;
};
type Work = Omit<StaffAgg, "bills" | "activeDays" | "multiBills"> & { billSet: Set<string>; multi: Set<string>; daySet: Set<string>; retSet: Set<string>; voidSet: Set<string>; billUnits: Map<string, number> };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function staffAggregate(orders: Order[], branchBrand: (branchId: string) => string | null = () => null) {
  const m = new Map<string, Work>();
  const W = (id: string): Work => {
    let w = m.get(id);
    if (!w) { w = { id, sales: 0, units: 0, gp: 0, discount: 0, giftLines: 0, lines: 0, returnedUnits: 0, returnBills: 0, voids: 0, lastSale: null, days: new Map(), branchSales: new Map(), brandSales: new Map(), lark: 0, pos: 0, billSet: new Set(), multi: new Set(), daySet: new Set(), retSet: new Set(), voidSet: new Set(), billUnits: new Map() }; m.set(id, w); }
    return w;
  };
  let unSales = 0; const unBills = new Set<string>();
  let total = 0, totalBills = 0, totalUnits = 0;
  for (const o of orders) {
    if (o.status === "voided") { for (const id of new Set(o.items.map((it) => sellerOf(o, it)).filter(Boolean) as string[])) W(id).voidSet.add(o.id); continue; }
    if (o.status === "refunded" || o.status === "partially_refunded") {
      for (const it of o.items) { const id = sellerOf(o, it); if (!id) continue; const w = W(id); w.retSet.add(o.id); w.returnedUnits += Number(it.returned_qty) || 0; }
      if (o.status === "refunded") continue;
    }
    if (!isCountedSale(o)) continue;
    total += o.grand_total; totalBills++;
    const at = saleAt(o), day = bkkDay(at);
    let sumLine = 0, sumGp = 0;
    for (const x of o.items) { sumLine += x.line_total; sumGp += x.gross_profit; }
    const add = (id: string | null, net: number, gp: number, it: OrderItem | null) => {
      if (!id) { unSales += net; unBills.add(o.id); return; }
      const w = W(id);
      w.sales += net; w.gp += gp; w.billSet.add(o.id); w.daySet.add(day);
      w.days.set(day, (w.days.get(day) ?? 0) + net);
      w.branchSales.set(o.branch_id, (w.branchSales.get(o.branch_id) ?? 0) + net);
      const br = it?.brand_id ?? branchBrand(o.branch_id);
      if (br) w.brandSales.set(br, (w.brandSales.get(br) ?? 0) + net);
      if (o.source === "lark") w.lark += net; else w.pos += net;
      if (!w.lastSale || at > w.lastSale) w.lastSale = at;
      if (it) {
        w.units += it.qty; w.lines++; totalUnits += it.qty;
        if (it.is_gift) w.giftLines++;
        else w.billUnits.set(o.id, (w.billUnits.get(o.id) ?? 0) + it.qty);
        if ((w.billUnits.get(o.id) ?? 0) >= 2) w.multi.add(o.id);
        w.discount += sumLine > 0 ? o.discount_total * (it.line_total / sumLine) : 0;
      }
    };
    if (sumLine <= 0 || !o.items.length) {
      // ไม่มีรายการ/ยอดรายการเป็นศูนย์ → ยอดทั้งบิลเป็นของคนขายระดับบิล (ไม่ให้ยอดหายจากผลรวม)
      add(o.salesperson_id ?? o.items.find((i) => i.salesperson_id)?.salesperson_id ?? o.cashier_id ?? null, o.grand_total, o.gross_profit, null);
      for (const it of o.items) { const id = sellerOf(o, it); if (id) { const w = W(id); w.units += it.qty; w.lines++; totalUnits += it.qty; } }
      continue;
    }
    for (const it of o.items) {
      const wgt = it.line_total / sumLine;
      add(sellerOf(o, it), o.grand_total * wgt, it.gross_profit - (sumGp - o.gross_profit) * wgt, it);
    }
  }
  const rows: StaffAgg[] = [...m.values()].map((w) => ({
    id: w.id, sales: r2(w.sales), bills: w.billSet.size, units: r2(w.units), gp: r2(w.gp), discount: r2(w.discount), multiBills: w.multi.size,
    giftLines: w.giftLines, lines: w.lines, returnBills: w.retSet.size, returnedUnits: w.returnedUnits, voids: w.voidSet.size,
    lastSale: w.lastSale, activeDays: w.daySet.size, days: w.days, branchSales: w.branchSales, brandSales: w.brandSales, lark: r2(w.lark), pos: r2(w.pos),
  }));
  return { rows, unattributed: { sales: r2(unSales), bills: unBills.size }, total: { sales: r2(total), bills: totalBills, units: r2(totalUnits) } };
}

/** บิลเฉพาะส่วนของคนนี้ (รายการของเขา · ยอดบิล = ยอดที่ปันให้เขา) — ส่งให้ตัวเจาะที่มา ตัวเลขตรงกับแถวของคนนั้น */
export function ordersOfPerson(orders: Order[], id: string): Order[] {
  const out: Order[] = [];
  for (const o of orders) {
    if (!isCountedSale(o)) continue;
    let sumLine = 0; for (const x of o.items) sumLine += x.line_total;
    if (sumLine <= 0 || !o.items.length) { if ((o.salesperson_id ?? o.items.find((i) => i.salesperson_id)?.salesperson_id ?? o.cashier_id) === id) out.push(o); continue; }
    const mine = o.items.filter((it) => sellerOf(o, it) === id);
    if (!mine.length) continue;
    if (mine.length === o.items.length) { out.push(o); continue; }
    const w = mine.reduce((s, it) => s + it.line_total, 0) / sumLine;
    out.push({ ...o, items: mine, grand_total: o.grand_total * w, discount_total: o.discount_total * w, gross_profit: o.gross_profit * w, cost_total: o.cost_total * w, salesperson_id: id });
  }
  return out;
}

/** ยอดรายวันเป็นชุดจุดสำหรับเส้นเล็ก — ช่วงยาวรวมเป็นรายสัปดาห์ (ไม่เกิน ~31 จุด) */
export function sparkSeries(days: Map<string, number>, from: Date, to: Date): number[] {
  const n = Math.max(1, Math.round((+to - +from) / 86400_000));
  const step = n > 45 ? 7 : 1;
  const out: number[] = [];
  for (let i = 0; i < n; i += step) {
    let v = 0;
    for (let k = i; k < Math.min(n, i + step); k++) v += days.get(bkkDay(new Date(+from + k * 86400_000).toISOString())) ?? 0;
    out.push(v);
  }
  return out;
}

export const pctChange = (cur: number, prev: number | null | undefined): number | null => (prev && prev > 0 ? ((cur - prev) / prev) * 100 : null);
