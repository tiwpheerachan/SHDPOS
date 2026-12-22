// ใบรับเงินชั่วคราวของ "รายการขายก่อน" (รวมสินค้าที่ยังไม่มี SKU ในระบบ · 0161)
//   ลูกค้าได้หลักฐานการจ่ายเงินทันที · ใบกำกับภาษี (เลขที่บิลจริง) ออกเมื่อปิดบิล
import { buildReceipt } from "./receipt";
import { printEscPos, type PrinterConfig, type PrintResult } from "./bridge";
import { round2 } from "../money";
import type { DeferredSale } from "../deferred-sales";
import type { Branch, Employee, Order } from "../types";

// เหมือนหน้าบิลขาย (sell/orders/recovery ใช้ค่าชุดเดียวกัน)
export const RECEIPT_COMPANY = { name_th: "บริษัท เอส เอช ดี เทคโนโลยี จำกัด", tax_id: "0000000000000", address: "กรุงเทพมหานคร", phone: "02-000-0000" };

export function deferredAsOrder(d: DeferredSale): Order {
  const items = (d.draft.items ?? []) as any[];
  const grand = Number(d.agreed_total);
  return {
    id: d.id, order_no: `PEND-${d.id.slice(0, 8).toUpperCase()}`, client_uuid: d.id, branch_id: d.branch_id,
    customer_name: d.draft.customer_name ?? null, status: "completed", channel: d.draft.channel ?? "offline",
    subtotal: Number(d.draft.subtotal ?? grand), discount_total: Number(d.draft.discount_total ?? 0),
    vat_amount: round2((grand * 7) / 107), grand_total: grand, paid_total: d.payments.reduce((n, p) => n + Number(p.amount), 0),
    change_amount: 0, cashier_id: d.created_by, salesperson_id: d.draft.salesperson_id ?? null, cost_total: 0, gross_profit: 0, payments: d.payments, is_offline_origin: false, created_at: d.occurred_at,
    items: items.map((i, n) => ({
      id: String(n), product_id: i.product_id ?? null, sku: i.sku, name: i.pending_sku?.name ?? i.name, kind: i.kind ?? "goods",
      qty: Number(i.qty), unit_price: Number(i.unit_price), discount_amount: Number(i.discount_amount || 0),
      line_total: round2(Number(i.qty) * Number(i.unit_price) - Number(i.discount_amount || 0)),
      unit_cost: 0, cost_total: 0, gross_profit: 0, returned_qty: 0,
      serials: (i.serials?.length ? i.serials : i.pending_sku?.serials) ?? [],
    })),
  } as Order;
}

export const DEFERRED_FOOTER = "ขอบคุณที่ใช้บริการ · ใบกำกับภาษีออกเมื่อปิดบิล";
export const deferredLineNote = (d: DeferredSale) => (n: number) => { const i = d.draft.items?.[n]; return i?.pending_sku && !i.product_id ? "รหัสสินค้ารอยืนยัน" : null; };

export async function printDeferredReceipt(d: DeferredSale, opt: { printer: PrinterConfig; branch?: Branch; cashier?: Employee; company?: { name_th: string; tax_id: string; address?: string; phone?: string } }): Promise<PrintResult> {
  const builder = buildReceipt({
    order: deferredAsOrder(d), branch: opt.branch, cashier: opt.cashier, company: opt.company ?? RECEIPT_COMPANY, width: opt.printer.width, temporary: true,
    lineNote: deferredLineNote(d),
    footerNote: DEFERRED_FOOTER,
  });
  return printEscPos(opt.printer, builder);
}
