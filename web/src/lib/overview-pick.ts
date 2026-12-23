// จุดที่กดได้ในภาพรวมยอดขาย → บิลที่ประกอบเป็นตัวเลขนั้น (ยอดรวมของบิลที่คืนมา = ตัวเลขบนกราฟพอดี)
import { bkkDay, bkkHour, bkkWeekday, isCountedSale, saleAt } from "@/lib/sales-basis";
import type { Order } from "@/lib/types";

export type MetricId = "gross" | "net" | "bills" | "avg" | "disc" | "gp" | "members";
export type OvPick = { title: string; /** รายละเอียดจากตัวเลขบนกราฟ (ใช้ในลิงก์แชร์ที่ไม่มีบิล) */ facts: [string, string][] } & (
  | { k: "metric"; id: MetricId } | { k: "slot"; i: number } | { k: "hour"; d: number; h: number } | { k: "weekday"; d: number } | { k: "basket"; min: number; max: number }
  /** v = ค่าที่เลือก · not = กลุ่ม "ที่เหลือ" (ทุกค่ายกเว้นรายการนี้) */
  | { k: "pay" | "ch" | "cat" | "brand" | "branch" | "product" | "staff"; v?: string; not?: string[] });
export type PickCtx = { from: Date; to: Date; hourly: boolean; monthly?: boolean; keys?: string[]; /** เลื่อนวันของช่วงก่อนหน้ามาทับช่วงนี้ (มิลลิวินาที) */ shift?: number;
  payLabel: (m: string) => string; chLabel: (c: string) => string; catLabel: (productId: string | null | undefined) => string; brandLabel: (id: string | null | undefined) => string };

/** เหลือเฉพาะสินค้าที่เลือก และให้ยอดบิล = ยอดของสินค้าเหล่านั้น */
const only = (o: Order, items: Order["items"]): Order | null => (items.length ? { ...o, items, grand_total: items.reduce((s, i) => s + i.line_total, 0) } : null);

export function pickOrders(p: OvPick, orders: Order[], c: PickCtx): Order[] {
  const sold = orders.filter(isCountedSale), hit = (p.k === "pay" || p.k === "ch" || p.k === "cat" || p.k === "brand" || p.k === "branch" || p.k === "product" || p.k === "staff") ? (v: string) => (p.not ? !p.not.includes(v) : v === p.v) : () => false;
  const day = (o: Order) => bkkDay(new Date(+new Date(saleAt(o)) + (c.shift ?? 0)).toISOString()), timed = (o: Order) => o.source !== "lark";
  const map = (f: (o: Order) => Order | null) => sold.map(f).filter((o): o is Order => !!o);
  switch (p.k) {
    case "metric": return p.id === "disc" ? sold.filter((o) => o.discount_total > 0) : p.id === "members" ? sold.filter((o) => o.customer_id) : sold;
    case "slot": return c.hourly ? sold.filter((o) => timed(o) && bkkHour(saleAt(o)) === p.i) : sold.filter((o) => (c.monthly ? day(o).slice(0, 7) : day(o)) === c.keys?.[p.i]);
    case "hour": return sold.filter((o) => timed(o) && bkkWeekday(saleAt(o)) === p.d && bkkHour(saleAt(o)) === p.h);
    case "weekday": return sold.filter((o) => bkkWeekday(saleAt(o)) === p.d);
    case "basket": return sold.filter((o) => o.grand_total >= p.min && o.grand_total < p.max);
    case "branch": return sold.filter((o) => hit(o.branch_id));
    case "ch": return sold.filter((o) => hit(c.chLabel(o.channel)));
    case "staff": return sold.filter((o) => hit(o.salesperson_id ?? o.cashier_id ?? ""));
    // บิลจ่ายหลายวิธี: นับเฉพาะเงินที่จ่ายด้วยวิธีนั้น
    case "pay": return map((o) => { const a = o.payments.filter((x) => hit(c.payLabel(x.method))); return a.length ? { ...o, grand_total: a.reduce((s, x) => s + x.amount, 0) } : null; });
    case "cat": return map((o) => only(o, o.items.filter((i) => !i.is_gift && hit(c.catLabel(i.product_id)))));
    case "brand": return map((o) => only(o, o.items.filter((i) => !i.is_gift && hit(c.brandLabel(i.brand_id)))));
    case "product": return map((o) => only(o, o.items.filter((i) => !i.is_gift && hit(i.sku))));
  }
}
