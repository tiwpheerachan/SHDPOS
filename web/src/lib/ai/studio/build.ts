// =====================================================================
// AI Studio — ประกอบชุดข้อมูลจากข้อมูลที่โหลดมา (ใช้ร่วม: หน้า Studio และลิงก์แดชบอร์ดสาธารณะ)
//   มุมมองตาราง: กรองแหล่ง POS/Lark + ตัวกรองหน้า + ตัวกรองคอลัมน์ (สูตรเดียวกับตาราง)
// =====================================================================
import { applySheetView } from "@/components/admin/sales-sheet";
import { applyOrderFilters } from "@/lib/analytics";
import { EMPTY_FILTER, type AdminFilter } from "@/components/admin/filters";
import type { Order, StockLevel } from "@/lib/types";
import { salesBills, salesLines, stockDataset, customersDataset, type CustomerRow, type Ref } from "./datasets";
import type { Dataset } from "./types";

export type SrcKey = "sales_bills" | "sales_lines" | "stock" | "customers";
export type SheetViewLite = { id: string; name: string; state: { page?: { filter?: Partial<AdminFilter> & { from?: string; to?: string }; src?: "all" | "pos" | "lark" } } & Record<string, unknown> };

export function buildDatasets(o: {
  keys: SrcKey[]; orders: Order[]; ref: Ref; view: SheetViewLite | null;
  loadRange: { from: Date; to: Date }; cur: { from: Date; to: Date }; prev: { from: Date; to: Date } | null;
  stock: StockLevel[] | null; customers: CustomerRow[] | null; showCost: boolean; salesReady: boolean;
}): Dataset[] {
  const out: Dataset[] = [];
  let orders = o.orders;
  if (o.view) {
    const page = o.view.state.page ?? {};
    if (page.src === "lark") orders = orders.filter((x) => x.source === "lark"); else if (page.src === "pos") orders = orders.filter((x) => x.source !== "lark");
    orders = applyOrderFilters(orders, { ...EMPTY_FILTER, ...(page.filter ?? {}), range: "custom", from: o.loadRange.from, to: o.loadRange.to } as AdminFilter, { branches: o.ref.branches, products: [] });
    orders = applySheetView(orders, o.view.state, { branches: o.ref.branches, brands: o.ref.brands, employees: o.ref.employees });
  }
  const lbl = o.view ? ` · มุมมอง “${o.view.name}”` : "";
  if (o.keys.includes("sales_bills") && o.salesReady) out.push(salesBills(orders, o.ref, o.cur, o.prev, { cost: o.showCost, label: `ยอดขายรายบิล${lbl}` }));
  if (o.keys.includes("sales_lines") && o.salesReady) out.push(salesLines(orders, o.ref, o.cur, o.prev, { cost: o.showCost }));
  if (o.keys.includes("stock") && o.stock) out.push(stockDataset(o.stock, o.ref, o.orders, { cost: o.showCost }));
  if (o.keys.includes("customers") && o.customers) out.push(customersDataset(o.customers));
  return out;
}

/** ช่วงก่อนหน้ายาวเท่ากัน (ทั้งหมด = ไม่มี) */
export const prevRangeOf = (cur: { from: Date; to: Date }, isAll: boolean) => (isAll ? null : { from: new Date(+cur.from - (+cur.to - +cur.from) - 1), to: new Date(+cur.from - 1) });
