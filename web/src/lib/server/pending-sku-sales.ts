// =====================================================================
// ยอดขาย "รอผูก SKU" สำหรับหน้ายอดขาย (0161) — รายการขายก่อนที่มีบรรทัดสินค้ายังไม่มี SKU
//   • pending: ใบที่ยังรอปิด (state=pending) — รับเงินแล้วแต่ยังไม่เป็นบิลจริง → แสดงเป็นแถวสถานะ "รอผูก SKU · รอปิดบิล"
//   • posted : ใบที่ปิดบิลแล้ว → คืนเลขบิล/ client_uuid เพื่อติดป้าย "เคยรอผูก SKU" บนบิลจริง (ยอดนับที่บิลจริงครั้งเดียว ไม่ซ้ำ)
//   ช่วงวันที่ใช้ occurred_at (= sale_occurred_at ของบิลจริงตอนปิด) · ขอบเขตสาขา + ACL รายแบรนด์ + data_scope own + ซ่อนฟิลด์ เหมือน /api/admin/sales-data
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { aclOk, type Acl } from "@/lib/sso/access";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const r2 = (n: number) => Math.round(n * 100) / 100;
// บรรทัดที่มี pending_sku (ทั้งยังไม่ผูกและผูกแล้ว) — jsonb @> {"items":[{"pending_sku":{}}]}
const HAS_PENDING = { items: [{ pending_sku: {} }] };

export type PendingSkuItem = {
  line: number; product_id: string | null; sku: string; name: string; brand_id: string | null; brand_name: string | null;
  qty: number; unit_price: number; discount_amount: number; line_total: number;
  /** บรรทัดสินค้ายังไม่มี SKU (pending_sku) · mapped = หลังบ้านผูก SKU จริงแล้ว (ยังรอปิดบิล) */
  pending: boolean; mapped: boolean;
};
export type PendingSkuSale = {
  sale_id: string; branch_id: string; occurred_at: string; created_at: string; created_by: string | null; salesperson_id: string | null;
  customer_name: string | null; customer_phone: string | null; channel: string; subtotal: number; discount_total: number; grand_total: number; paid: number;
  pending_lines: number; mapped_lines: number; partial: boolean; items: PendingSkuItem[];
};

export async function loadPendingSkuSales(sb: SupabaseClient, opts: { from: Date; to: Date; allowed: string[] | null; own: string | null; acl: Acl; custAcl: Acl; hidden: string[] }) {
  const { from, to, allowed, own, acl, custAcl } = opts;
  const H = new Set(opts.hidden);
  if (allowed && !allowed.length) return { pending: [] as PendingSkuSale[], posted: [] as { order_no: string; client_uuid: string | null }[] };
  const base = (state: "pending" | "posted", cols: string) => {
    let q = sb.from("pos_deferred_sales").select(cols).eq("state", state).contains("draft", HAS_PENDING)
      .gte("occurred_at", from.toISOString()).lte("occurred_at", to.toISOString()).limit(state === "pending" ? 2000 : 5000);
    if (allowed) q = q.in("branch_id", allowed);
    return q;
  };
  const [pr, po] = await Promise.all([
    base("pending", "id,branch_id,created_by,draft,agreed_total,occurred_at,created_at,payments"),
    base("posted", "id,branch_id,created_by,draft"),
  ]);
  if (pr.error) throw Error(`อ่านรายการรอผูก SKU ไม่สำเร็จ: ${pr.error.message}`);
  if (po.error) throw Error(`อ่านบิลที่เคยรอผูก SKU ไม่สำเร็จ: ${po.error.message}`);
  const mine = (d: Row) => !own || d.created_by === own || d.draft?.salesperson_id === own || d.draft?.cashier_id === own;
  const pendRows = ((pr.data ?? []) as unknown as Row[]).filter(mine);
  const postRows = ((po.data ?? []) as unknown as Row[]).filter(mine);

  // แบรนด์ของบรรทัดที่มีสินค้าจริง (ผูกแล้ว/สินค้าปกติในใบเดียวกัน) — ใช้ตัด ACL รายแบรนด์
  const pids = [...new Set(pendRows.flatMap((d) => (d.draft?.items ?? []).map((i: Row) => i?.product_id).filter(Boolean)))] as string[];
  const bids = [...new Set(pendRows.flatMap((d) => (d.draft?.items ?? []).map((i: Row) => i?.pending_sku?.brand_id).filter(Boolean)))] as string[];
  const [prods, brands, posted] = await Promise.all([
    pids.length ? sb.from("products").select("id,brand_id").in("id", pids.slice(0, 2000)) : Promise.resolve({ data: [] as Row[] }),
    bids.length ? sb.from("brands").select("id,name").in("id", bids) : Promise.resolve({ data: [] as Row[] }),
    postRows.length ? sb.from("orders").select("order_no,client_uuid,deferred_sale_id,branch_id").in("deferred_sale_id", postRows.map((d) => d.id).slice(0, 5000)) : Promise.resolve({ data: [] as Row[] }),
  ]);
  const P = new Map(((prods.data ?? []) as Row[]).map((p) => [p.id, p.brand_id as string | null]));
  const B = new Map(((brands.data ?? []) as Row[]).map((b) => [b.id, b.name as string]));

  const pending: PendingSkuSale[] = [];
  for (const d of pendRows) {
    const all = ((d.draft?.items ?? []) as Row[]).map((i, line): PendingSkuItem => {
      const pd = i?.pending_sku ?? null, qty = Number(i.qty) || 0, price = Number(i.unit_price) || 0, disc = Number(i.discount_amount) || 0;
      const brand = (i.product_id ? P.get(i.product_id) : null) ?? pd?.brand_id ?? null;
      return {
        line, product_id: i.product_id ?? null, sku: i.product_id ? String(i.sku ?? "") : "", name: String(pd?.name ?? i.name ?? ""),
        brand_id: brand, brand_name: brand ? B.get(brand) ?? pd?.brand_name ?? null : pd?.brand_name ?? null,
        qty, unit_price: price, discount_amount: disc, line_total: r2(qty * price - disc), pending: !!pd, mapped: !!pd && !!i.product_id,
      };
    });
    const vis = acl === null ? all : all.filter((i) => aclOk(acl, i.brand_id, d.branch_id));
    if (!vis.some((i) => i.pending)) continue; // ไม่เห็นบรรทัดรอผูกเลย → ไม่ใช่เรื่องของผู้ดูคนนี้
    const subtotalAll = all.reduce((n, i) => n + i.qty * i.unit_price, 0), visSub = vis.reduce((n, i) => n + i.qty * i.unit_price, 0);
    const k = vis.length === all.length ? 1 : subtotalAll ? visSub / subtotalAll : 0;
    const paid = ((d.payments ?? []) as Row[]).reduce((n, p) => n + Number(p.amount || 0), 0);
    const custOk = custAcl === null || vis.some((i) => aclOk(custAcl, i.brand_id, d.branch_id));
    const sale: PendingSkuSale = {
      sale_id: d.id, branch_id: d.branch_id, occurred_at: d.occurred_at, created_at: d.created_at, created_by: d.created_by ?? null,
      salesperson_id: H.has("salesperson") ? null : d.draft?.salesperson_id ?? d.created_by ?? null,
      customer_name: custOk && !H.has("customer_name") ? d.draft?.customer_name ?? null : null,
      customer_phone: custOk && !H.has("customer_phone") ? d.draft?.customer_phone ?? null : null,
      channel: String(d.draft?.channel ?? "offline"),
      subtotal: r2(Number(d.draft?.subtotal ?? 0) * k), discount_total: r2(Number(d.draft?.discount_total ?? 0) * k),
      grand_total: r2(Number(d.agreed_total ?? d.draft?.grand_total ?? 0) * k), paid: r2(paid * k),
      pending_lines: vis.filter((i) => i.pending && !i.mapped).length, mapped_lines: vis.filter((i) => i.mapped).length,
      partial: k !== 1, items: vis,
    };
    if (H.has("amounts")) {
      Object.assign(sale, { subtotal: 0, discount_total: 0, grand_total: 0, paid: 0 });
      for (const i of sale.items) Object.assign(i, { unit_price: 0, discount_amount: 0, line_total: 0 });
    } else {
      if (H.has("discount")) { sale.subtotal = r2(sale.subtotal - sale.discount_total); sale.discount_total = 0; for (const i of sale.items) i.discount_amount = 0; }
      if (H.has("unit_price")) for (const i of sale.items) i.unit_price = 0;
    }
    pending.push(sale);
  }
  const postedOut = ((posted.data ?? []) as Row[]).map((o) => ({ order_no: String(o.order_no), client_uuid: (o.client_uuid as string | null) ?? null }));
  return { pending, posted: postedOut };
}
