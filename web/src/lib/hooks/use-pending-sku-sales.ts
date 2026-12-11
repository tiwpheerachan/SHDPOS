"use client";
// ยอดขาย "รอผูก SKU" (0161) สำหรับหน้ายอดขาย — แปลงเป็นแถวบิลสถานะ pending_sku (ไม่ปนในยอดรวมบิลจริง)
//   ใบที่ปิดบิลแล้ว → ชุดเลขบิลไว้ติดป้าย "เคยรอผูก SKU" บนบิลจริง (นับยอดที่บิลจริงครั้งเดียว ไม่ซ้ำ)
import { useEffect, useState } from "react";
import { isLiveMode } from "@/lib/supabase/client";
import type { Order, OrderStatus, SaleChannel } from "@/lib/types";
import type { PendingSkuSale } from "@/lib/server/pending-sku-sales";

export type PendingSkuOrder = Order & { pending_sale_id: string; pending_lines: number; mapped_lines: number };
type State = { pending: PendingSkuSale[]; posted: Set<string>; loading: boolean; error: string };

export function usePendingSkuSales(from: Date, to: Date, enabled = true): State {
  const [st, setSt] = useState<State>({ pending: [], posted: new Set(), loading: false, error: "" });
  const key = `${+from}|${+to}`;
  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !isLiveMode()) return;
    let alive = true;
    setSt((s) => ({ ...s, loading: true, error: "" }));
    void (async () => {
      try {
        const r = await fetch(`/api/admin/sales-pending-sku?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`, { cache: "no-store" });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
        if (alive) setSt({ pending: j.pending ?? [], posted: new Set(((j.posted ?? []) as { order_no: string; client_uuid: string | null }[]).flatMap((p) => [p.order_no, p.client_uuid ?? ""]).filter(Boolean)), loading: false, error: "" });
      } catch (e) { if (alive) setSt((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : "load failed" })); }
    })();
    return () => { alive = false; };
  }, [key, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
}

/** รายการขายก่อนที่รอผูก SKU → แถวบิล (สถานะ pending_sku · เลขอ้างอิง "รอปิด-xxxxxxxx") */
export function pendingToOrders(list: PendingSkuSale[], noSkuLabel: string): PendingSkuOrder[] {
  return list.map((d) => ({
    id: `pending:${d.sale_id}`, pending_sale_id: d.sale_id, pending_lines: d.pending_lines, mapped_lines: d.mapped_lines,
    order_no: `รอปิด-${d.sale_id.slice(0, 8).toUpperCase()}`, client_uuid: null, branch_id: d.branch_id,
    cashier_id: d.created_by, salesperson_id: d.salesperson_id, customer_id: null, customer_name: d.customer_name, customer_phone: d.customer_phone,
    status: "pending_sku" as OrderStatus, channel: d.channel as SaleChannel,
    subtotal: d.subtotal, discount_total: d.discount_total, vat_amount: 0, grand_total: d.grand_total, paid_total: d.paid, change_amount: 0, cost_total: 0, gross_profit: 0,
    payments: [], is_offline_origin: false, created_at: d.occurred_at, source: "pos", synced: true,
    items: d.items.map((i) => ({
      id: `${d.sale_id}:${i.line}`, product_id: i.product_id ?? "", sku: i.pending && !i.mapped ? noSkuLabel : i.sku,
      name: i.name, kind: "goods" as const, qty: i.qty, unit_price: i.unit_price, discount_amount: i.discount_amount, line_total: i.line_total,
      unit_cost: 0, cost_total: 0, gross_profit: 0, serials: [], salesperson_id: d.salesperson_id, returned_qty: 0, is_gift: false, brand_id: i.brand_id,
    })),
  }) as unknown as PendingSkuOrder);
}
