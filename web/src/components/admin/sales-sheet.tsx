"use client";
// ตารางยอดขายแบบชีท (แท็บ "รายการบิล" หน้ายอดขาย)
//   • 2 มุมมอง: ต่อบิล / ต่อรายการสินค้า (1 แถว = สินค้า 1 รายการ เหมือนชีทยอดขายสาขา)
//   • คอลัมน์ครบเท่าที่ระบบมี · เลือกแสดง/ซ่อน · จำค่าในเครื่อง
//   • ตัวกรองรายคอลัมน์แบบชีท (ข้อความ / เลือกค่า / ช่วงตัวเลข / ช่วงวันที่) + เรียงลำดับทุกคอลัมน์ + แถวยอดรวม
//   • กดทั้งแถว = เปิดที่มาของบิล (เหมือนเดิม) + ปุ่มเชื่อมโยงแยกท้ายแถว (เปิดบิล / คัดลอกลิงก์บิล)
//   • ส่งออก Excel ตามคอลัมน์/ตัวกรองที่เห็น
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Filter, ArrowUp, ArrowDown, Columns3, X, Search, FileDown, ExternalLink, Link2, Check, Rows3, ReceiptText, RotateCcw, Copy, ArrowDownToLine, ChevronLeft, ChevronRight } from "lucide-react";
import type { Branch, Brand, Employee, Order, OrderItem, Product } from "@/lib/types";
import { formatTHB, formatInt } from "@/lib/money";
import { saleAt, isCountedSale, bkkDay } from "@/lib/sales-basis";
import { OrderTraceDrawer } from "@/components/order-trace";
import { OwSaleBadge } from "@/components/pos/ow-sale-badge";
import { useSession } from "@/lib/store/session";
import { hiddenCols } from "@/lib/field-access";
import { can } from "@/lib/permissions";
import { Segmented, Drawer } from "@/components/ui";
import { tr } from "@/lib/i18n/tr";
import { useI18n } from "@/lib/i18n/provider";
import { downloadExcel, type ExcelCol } from "@/lib/export";
import { personRefOf } from "@/lib/sheets/table-types";
import { TagChip, PersonChip } from "@/components/admin/sheet-tags";
import { useSalesFields, fieldText, fieldIcon, FieldCell, FieldEditor, type SalesField } from "@/components/admin/sales-custom-fields";
import { Plus, Pencil, Pin, PinOff, Sheet } from "lucide-react";
import { OpenInSheetButton, useOpenInSheet } from "@/components/admin/open-in-sheet-button";
import { SheetViewTabs, type SheetViewState } from "@/components/admin/sheet-view-tabs";
import { LegacyDocsCell } from "@/components/admin/legacy-docs";
import { LarkBillDrawer, pqLabel } from "@/components/admin/lark-bill-drawer";
export { TagChip, PersonChip };

type Mode = "bill" | "line";
type Kind = "text" | "enum" | "num" | "money" | "date";
type Row = { o: Order; it?: OrderItem; key: string };
type Col = { id: string; label: () => string; kind: Kind; get: (r: Row) => string | number | null; show?: (r: Row) => React.ReactNode; sum?: boolean; def?: boolean; noTr?: boolean; w?: string;
  /** คอลัมน์ที่ผู้ใช้เพิ่มเอง (แก้ค่าในช่องได้) */ custom?: SalesField; /** หน้าตาค่าในรายการตัวกรอง (ป้ายสีเดียวกับในตาราง) */ chip?: (v: string) => React.ReactNode };
type ColFilter = { text?: string; values?: string[]; min?: number | null; max?: number | null; from?: string; to?: string };

// สีหัวคอลัมน์ตามกลุ่ม (ธีมเดียวกับตารางสินค้า/ตั้งราคา) — สีทึบ คอลัมน์ที่ตรึงไว้จึงไม่ซ้อน
const HEAD_GROUP: Record<string, string> = {};
for (const id of ["date", "time", "order_no", "source", "status", "jst", "void_reason"]) HEAD_GROUP[id] = "bill";
for (const id of ["branch", "branch_code", "branch_brand", "province", "store_type", "channel", "order_source", "l_order_source", "sale_type", "l_sale_type"]) HEAD_GROUP[id] = "store";
for (const id of ["sales", "cashier", "customer", "phone", "member"]) HEAD_GROUP[id] = "people";
for (const id of ["products", "skus", "lines", "units", "gifts", "sku", "product", "category", "p_brand", "kind", "qty", "sn", "l_sn", "returned"]) HEAD_GROUP[id] = "product";
for (const id of ["subtotal", "discount", "vat", "total", "payment", "implied_disc", "price_quality", "edc_bank", "payment_bank", "pay_ref", "price", "l_discount", "l_total", "l_price_quality", "l_implied", "cost", "gp", "gp_pct", "l_cost", "l_gp"]) HEAD_GROUP[id] = "money";
const HEAD_CLS: Record<string, string> = {
  bill: "bg-brand text-white", store: "bg-aqua text-brand", people: "bg-peach text-[#7A3B22]", product: "bg-lavender text-[#4B3FB8]", money: "bg-mint text-[#1F5E46]", custom: "bg-yellow/70 text-[#5C5410]",
};
const headCls = (c: { id: string; custom?: unknown }) => HEAD_CLS[c.custom ? "custom" : HEAD_GROUP[c.id] ?? "bill"];

const PAY = (): Record<string, string> => ({ cash: tr("เงินสด", "Cash", "现金"), credit_card: tr("บัตรเครดิต", "Credit card", "信用卡"), debit_card: tr("บัตรเดบิต", "Debit card", "借记卡"), qr_promptpay: tr("พร้อมเพย์", "PromptPay", "PromptPay"), bank_transfer: tr("โอนเงิน", "Bank transfer", "银行转账"), edc: "EDC", installment: tr("ผ่อนชำระ", "Installment", "分期付款"), gift_card: tr("บัตรของขวัญ", "Gift card", "礼品卡"), store_credit: tr("เครดิตร้าน", "Store credit", "店铺余额"), online_marketplace: tr("มาร์เก็ตเพลส", "Marketplace", "电商平台"), online_payment: tr("ชำระออนไลน์", "Online payment", "线上支付"), unspecified: tr("ไม่ระบุ", "Not specified", "未注明"), other: tr("อื่น ๆ", "Other", "其他") });
const STATUS = (): Record<string, string> => ({ completed: tr("ขายแล้ว", "Sold", "已售"), partially_refunded: tr("คืนบางส่วน", "Partly refunded", "部分退款"), refunded: tr("คืนครบ", "Refunded", "全额退款"), voided: tr("ยกเลิก", "Voided", "已作废"), pending_sku: tr("รอผูก SKU · รอปิดบิล", "Awaiting SKU · not posted", "待绑定 SKU · 未结单") });
const STATUS_CLS: Record<string, string> = { completed: "bg-ok/12 text-ok", partially_refunded: "bg-warn/15 text-warn", refunded: "bg-warn/15 text-warn", voided: "bg-danger/10 text-danger", pending_sku: "bg-amber-500/15 text-amber-700 dark:text-amber-300" };
/** ขายสินค้าที่ยังไม่มี SKU (0161): แถวรอปิดบิล = pending_sale_id · บิลจริงที่เคยรอผูก = was_pending_sku (หน้ายอดขายใส่ให้) */
type PendingMark = { pending_sale_id?: string; was_pending_sku?: boolean };
const statusChip = (o: Order) => (
  <span className="inline-flex items-center gap-1">
    <span className={`inline-block px-1.5 py-0.5 rounded-md text-[10.5px] font-medium ${STATUS_CLS[o.status] ?? "bg-surface2 text-muted"}`}>{STATUS()[o.status] ?? o.status}</span>
    {(o as Order & PendingMark).was_pending_sku ? <span className="inline-block px-1.5 py-0.5 rounded-md text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300" title={tr("บิลนี้เคยเป็นรายการขายที่มีสินค้ายังไม่มี SKU — ผูก SKU แล้วจึงปิดบิล", "This bill had items without a SKU — posted after the SKU was linked", "此单曾含无 SKU 商品，绑定 SKU 后结单")}>{tr("เคยรอผูก SKU", "Was awaiting SKU", "曾待绑定 SKU")}</span> : null}
  </span>
);
const CHANNEL = (): Record<string, string> => ({ offline: tr("หน้าร้าน", "In-store", "门店"), online: tr("ออนไลน์", "Online", "线上"), line: "LINE", facebook: "Facebook", marketplace: tr("มาร์เก็ตเพลส", "Marketplace", "电商平台"), event: tr("อีเวนต์", "Event", "活动"),
  online_shopee: "Shopee", online_lazada: "Lazada", online_tiktok: "TikTok", online_website: tr("เว็บไซต์", "Website", "官网"), b2b: tr("ขายส่ง", "Wholesale", "批发"), other: tr("อื่น ๆ", "Other", "其他") });
const baht = (n: number) => formatTHB(n, false);
// เวลาไทย (UTC+7) แบบคำนวณตรง — เร็วกว่า toLocaleString มาก (ตารางกรอง/เรียงหลายหมื่นแถว)
const bkkIso = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString();
const ymd = (iso: string) => bkkIso(iso).slice(0, 10);
const GUTTER = 44; // คอลัมน์เลขแถว (คลิกเลือกทั้งแถว)
type Paging = "rows" | "day" | "month";
const hm = (iso: string) => bkkIso(iso).slice(11, 16);
const maskPhone = (p?: string | null) => (p ? p.replace(/\D/g, "").replace(/^(\d{3})\d+(\d{4})$/, "$1-xxx-$2") : "");
const LS = "shdpos.salesSheet.v1";

function buildRef(branches: Branch[], brands: Brand[], employees: Employee[], products: Product[]) {
  const br = new Map(branches.map((b) => [b.id, b])), bn = new Map(brands.map((b) => [b.id, b.name])), em = new Map(employees.map((e) => [e.id, e])), pr = new Map(products.map((p) => [p.id, p]));
  const name = (id?: string | null) => { const e = id ? em.get(id) : undefined; return e ? e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ") : ""; };
  // รูปโปรไฟล์ (จาก SSO/Lark) ตามชื่อที่แสดง — ใช้ทั้งในช่องและรายการตัวกรอง
  const photoByName = new Map<string, string>();
  for (const e of employees) { const n = name(e.id); if (n && e.photo_url) photoByName.set(n, e.photo_url); }
  return { br, bn, pr, name, photoByName };
}
type Ref = ReturnType<typeof buildRef>;

function buildCols(mode: Mode, ref: Ref, catName: Map<string, string>, showCost: boolean, owStatus: Record<string, { ow_status?: string } | undefined>,
  cfFields: SalesField[], cfValues: Record<string, Record<string, unknown>>): Col[] {
    const B = (r: Row) => ref.br.get(r.o.branch_id);
    const goods = (o: Order) => o.items.filter((i) => !i.is_gift);
    const pay = (o: Order) => [...new Set(o.payments.map((p) => PAY()[p.method] ?? p.method))].join(" + ");
    const common: Col[] = [
      { id: "date", label: () => tr("วันที่", "Date", "日期"), kind: "date", get: (r) => ymd(saleAt(r.o)), def: true, w: "92px" },
      // ระบบเดิม (Lark) ไม่มีเวลาขาย/ต้นทุน → แสดง —
      { id: "time", label: () => tr("เวลา", "Time", "时间"), kind: "text", get: (r) => (r.o.source === "lark" ? "—" : hm(saleAt(r.o))), def: true, w: "56px" },
      { id: "order_no", label: () => tr("เลขบิล", "Bill no.", "单号"), kind: "text", get: (r) => r.o.order_no, def: true, noTr: true, show: (r) => <span className="inline-flex items-center gap-1.5"><SourceTag source={r.o.source === "lark" ? "lark" : "pos"} /><span className="font-mono">{r.o.order_no}</span></span> },
      { id: "source", label: () => tr("แหล่งข้อมูล", "Source", "数据来源"), kind: "enum", get: (r) => (r.o.source === "lark" ? "Lark" : "POS"), def: false, noTr: true },
      { id: "branch", label: () => tr("สาขา", "Branch", "门店"), kind: "enum", get: (r) => { const b = B(r); return b ? b.name_th ?? b.name : "—"; }, def: true },
      { id: "branch_code", label: () => tr("รหัสสาขา", "Branch code", "门店代码"), kind: "enum", get: (r) => B(r)?.code ?? "", noTr: true },
      { id: "branch_brand", label: () => tr("แบรนด์สาขา", "Branch brand", "门店品牌"), kind: "enum", get: (r) => { const b = B(r); return b?.brand_id ? ref.bn.get(b.brand_id) ?? "" : ""; }, def: true },
      { id: "province", label: () => tr("จังหวัด", "Province", "省份"), kind: "enum", get: (r) => B(r)?.province ?? "" },
      { id: "store_type", label: () => tr("ประเภทร้าน", "Store type", "门店类型"), kind: "enum", get: (r) => B(r)?.branch_type ?? "" },
      { id: "channel", label: () => tr("ช่องทาง", "Channel", "渠道"), kind: "enum", get: (r) => CHANNEL()[r.o.channel] ?? r.o.channel },
      { id: "sales", label: () => tr("พนักงานขาย", "Salesperson", "销售员"), kind: "enum", get: (r) => ref.name(r.it?.salesperson_id ?? r.o.salesperson_id ?? r.o.cashier_id), def: true,
        show: (r) => { const n = ref.name(r.it?.salesperson_id ?? r.o.salesperson_id ?? r.o.cashier_id); return n ? <PersonChip name={n} photo={ref.photoByName.get(n)} /> : undefined; }, chip: (v) => <PersonChip name={v} photo={ref.photoByName.get(v)} /> },
      { id: "cashier", label: () => tr("แคชเชียร์", "Cashier", "收银员"), kind: "enum", get: (r) => ref.name(r.o.cashier_id),
        show: (r) => { const n = ref.name(r.o.cashier_id); return n ? <PersonChip name={n} photo={ref.photoByName.get(n)} /> : undefined; }, chip: (v) => <PersonChip name={v} photo={ref.photoByName.get(v)} /> },
      { id: "customer", label: () => tr("ลูกค้า", "Customer", "顾客"), kind: "text", get: (r) => r.o.customer_name ?? tr("ทั่วไป", "Walk-in", "散客"), def: true, noTr: true,
        // ลูกค้าที่มีประวัติในระบบ → ชื่อ + เบอร์ (ซ่อนกลาง) กดเปิดประวัติการซื้อทั้งหมด (POS + Lark)
        show: (r) => r.o.customer_id ? (
          <a href={`/admin/customers?id=${encodeURIComponent(r.o.customer_id)}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1.5 hover:text-brand" title={tr("เปิดประวัติการซื้อของลูกค้า", "Open customer purchase history", "打开顾客购买记录")}>
            <PersonChip name={r.o.customer_name ?? tr("ลูกค้า", "Customer", "顾客")} />{r.o.customer_phone ? <span className="text-muted tnum">{maskPhone(r.o.customer_phone)}</span> : null}
          </a>) : undefined },
      { id: "phone", label: () => tr("เบอร์ลูกค้า", "Customer phone", "顾客电话"), kind: "text", get: (r) => maskPhone(r.o.customer_phone), noTr: true },
      { id: "member", label: () => tr("สมาชิก", "Member", "会员"), kind: "enum", get: (r) => (r.o.customer_id ? tr("สมาชิก", "Member", "会员") : tr("ทั่วไป", "Walk-in", "散客")) },
    ];
    const billCols: Col[] = [
      { id: "products", label: () => tr("สินค้า", "Products", "商品"), kind: "text", get: (r) => goods(r.o).map((i) => `${i.name} ×${i.qty}`).join(", "), def: true, noTr: true,
        show: (r) => { const g = goods(r.o); return <span title={g.map((i) => `${i.sku} ×${i.qty}`).join(", ")}>{g[0]?.name ?? "—"}{g.length > 1 ? <span className="text-muted"> +{g.length - 1}</span> : null}</span>; } },
      { id: "skus", label: () => "SKU", kind: "text", get: (r) => goods(r.o).map((i) => i.sku).join(", "), noTr: true },
      { id: "lines", label: () => tr("รายการ", "Lines", "行数"), kind: "num", get: (r) => goods(r.o).length, sum: true },
      { id: "units", label: () => tr("ชิ้น", "Units", "件数"), kind: "num", get: (r) => goods(r.o).reduce((s, i) => s + i.qty, 0), sum: true, def: true },
      { id: "gifts", label: () => tr("ของแถม", "Gifts", "赠品"), kind: "num", get: (r) => r.o.items.filter((i) => i.is_gift).reduce((s, i) => s + i.qty, 0), sum: true },
      { id: "subtotal", label: () => tr("ยอดก่อนส่วนลด", "Subtotal", "折前金额"), kind: "money", get: (r) => r.o.subtotal, sum: true },
      { id: "discount", label: () => tr("ส่วนลด", "Discount", "折扣"), kind: "money", get: (r) => r.o.discount_total, sum: true, def: true },
      { id: "vat", label: () => "VAT", kind: "money", get: (r) => r.o.vat_amount, sum: true },
      { id: "total", label: () => tr("ยอดสุทธิ", "Net total", "净额"), kind: "money", get: (r) => r.o.grand_total, sum: true, def: true },
      { id: "payment", label: () => tr("วิธีชำระ", "Payment", "付款方式"), kind: "enum", get: (r) => pay(r.o), def: true },
      // ยอดรับรายวิธีชำระ (บิลแยกจ่ายหลายวิธี) — ส่งออก Excel/ชีตได้ครบ
      { id: "pay_split", label: () => tr("ยอดรับแยกวิธีชำระ", "Payment split", "分付款金额"), kind: "text", get: (r) => r.o.payments.map((p) => `${PAY()[p.method] ?? p.method} ${Number(p.amount ?? 0).toLocaleString("th-TH", { maximumFractionDigits: 2 })}`).join(" + "), def: true },
      // จากระบบเดิม (Lark) — ข้อความตามที่พิมพ์
      { id: "sale_type", label: () => tr("ประเภทการขาย", "Sale type", "销售类型"), kind: "enum", get: (r) => [...new Set(r.o.items.map((i) => i.sale_type).filter(Boolean))].join(" + ") },
      { id: "order_source", label: () => tr("ช่องทางออเดอร์", "Order source", "订单来源"), kind: "enum", get: (r) => r.o.order_source ?? "", noTr: true },
      // Dataverse 0119: ส่วนลดแฝง = ค่าประมาณสำหรับข้อมูลย้อนหลัง (ยอดจริง = ยอดสุทธิ) · คุณภาพราคา
      { id: "implied_disc", label: () => tr("ส่วนลดแฝง (ประมาณ)", "Implied discount (est.)", "隐性折扣（估）"), kind: "money", get: (r) => r.o.items.reduce((s2, i) => s2 + (Number(i.implied_discount) || 0), 0), sum: true },
      { id: "price_quality", label: () => tr("คุณภาพราคา", "Price quality", "价格质量"), kind: "enum", get: (r) => [...new Set(r.o.items.map((i) => pqLabel(i.price_quality)).filter(Boolean))].join(" + ") },
      { id: "edc_bank", label: () => tr("เครื่อง EDC (ธนาคาร)", "EDC bank", "刷卡机银行"), kind: "enum", get: (r) => [...new Set(r.o.payments.map((p) => p.acquirer_bank).filter(Boolean))].join(", "), noTr: true },
      { id: "payment_bank", label: () => tr("ธนาคารรับเงิน", "Bank received", "收款银行"), kind: "enum", get: (r) => r.o.payment_bank ?? "", noTr: true },
      { id: "pay_ref", label: () => tr("เลขอ้างอิงชำระ", "Payment ref.", "付款参考号"), kind: "text", get: (r) => r.o.payments.map((p) => [p.card_brand, p.card_last4 && `•${p.card_last4}`, p.approval_code, p.reference_no].filter(Boolean).join(" ")).filter(Boolean).join(" | "), noTr: true },
      { id: "sn", label: () => "SN", kind: "text", get: (r) => goods(r.o).flatMap((i) => i.serials ?? []).join(", "), noTr: true },
      { id: "status", label: () => tr("สถานะ", "Status", "状态"), kind: "enum", get: (r) => STATUS()[r.o.status] ?? r.o.status, def: true,
        show: (r) => statusChip(r.o) },
      { id: "jst", label: () => "JST", kind: "enum", get: (r) => (r.o.client_uuid ? owStatus[r.o.client_uuid]?.ow_status ?? "" : ""), def: true,
        show: (r) => <OwSaleBadge status={(r.o.client_uuid ? owStatus[r.o.client_uuid] : null) as never} /> },
      ...(showCost ? [
        { id: "cost", label: () => tr("ต้นทุน", "Cost", "成本"), kind: "money" as Kind, get: (r: Row) => r.o.cost_total, sum: true, show: (r: Row) => (r.o.source === "lark" ? <span className="text-muted">—</span> : undefined) },
        { id: "gp", label: () => tr("กำไรขั้นต้น", "Gross profit", "毛利"), kind: "money" as Kind, get: (r: Row) => r.o.gross_profit, sum: true, def: true, show: (r: Row) => (r.o.source === "lark" ? <span className="text-muted">—</span> : undefined) },
        { id: "gp_pct", label: () => "%GP", kind: "num" as Kind, get: (r: Row) => (r.o.grand_total ? Math.round((r.o.gross_profit / r.o.grand_total) * 1000) / 10 : 0), show: (r: Row) => (r.o.source === "lark" ? <span className="text-muted">—</span> : undefined) },
      ] : []),
      { id: "void_reason", label: () => tr("เหตุผลยกเลิก", "Void reason", "作废原因"), kind: "text", get: (r) => r.o.void_reason ?? "", noTr: true },
    ];
    const lineCols: Col[] = [
      { id: "sku", label: () => "SKU", kind: "text", get: (r) => r.it!.sku, def: true, noTr: true, show: (r) => <span className="font-mono">{r.it!.sku}</span> },
      { id: "product", label: () => tr("สินค้า", "Product", "商品"), kind: "text", get: (r) => r.it!.name, def: true, noTr: true },
      { id: "category", label: () => tr("หมวดสินค้า", "Category", "商品类别"), kind: "enum", get: (r) => { const p = r.it!.product_id ? ref.pr.get(r.it!.product_id) : undefined; return p?.category_id ? catName.get(p.category_id) ?? "" : ""; } },
      { id: "p_brand", label: () => tr("แบรนด์สินค้า", "Product brand", "商品品牌"), kind: "enum", get: (r) => { const p = r.it!.product_id ? ref.pr.get(r.it!.product_id) : undefined; const id = r.it!.brand_id ?? p?.brand_id; return id ? ref.bn.get(id) ?? "" : ""; }, def: true },
      { id: "kind", label: () => tr("ประเภท", "Type", "类型"), kind: "enum", get: (r) => (r.it!.is_gift ? tr("ของแถม", "Gift", "赠品") : r.it!.kind === "service" ? tr("บริการ", "Service", "服务") : tr("สินค้า", "Goods", "商品")) },
      { id: "qty", label: () => tr("จำนวน", "Qty", "数量"), kind: "num", get: (r) => r.it!.qty, sum: true, def: true },
      { id: "price", label: () => tr("ราคา/หน่วย", "Unit price", "单价"), kind: "money", get: (r) => r.it!.unit_price, def: true },
      { id: "l_discount", label: () => tr("ส่วนลด", "Discount", "折扣"), kind: "money", get: (r) => r.it!.discount_amount, sum: true, def: true },
      { id: "l_total", label: () => tr("ยอดสุทธิ", "Net", "净额"), kind: "money", get: (r) => r.it!.line_total, sum: true, def: true },
      { id: "l_sn", label: () => "SN", kind: "text", get: (r) => (r.it!.serials ?? []).join(", "), def: true, noTr: true },
      { id: "returned", label: () => tr("คืนแล้ว", "Returned", "已退"), kind: "num", get: (r) => r.it!.returned_qty ?? 0, sum: true },
      { id: "payment", label: () => tr("วิธีชำระ (บิล)", "Payment (bill)", "付款方式（单据）"), kind: "enum", get: (r) => pay(r.o) },
      { id: "l_sale_type", label: () => tr("ประเภทการขาย", "Sale type", "销售类型"), kind: "enum", get: (r) => r.it!.sale_type ?? "", def: true },
      { id: "l_order_source", label: () => tr("ช่องทางออเดอร์", "Order source", "订单来源"), kind: "enum", get: (r) => r.o.order_source ?? "", noTr: true },
      { id: "l_price_quality", label: () => tr("คุณภาพราคา", "Price quality", "价格质量"), kind: "enum", get: (r) => pqLabel(r.it!.price_quality) ?? "" },
      { id: "l_implied", label: () => tr("ส่วนลดแฝง (ประมาณ)", "Implied discount (est.)", "隐性折扣（估）"), kind: "money", get: (r) => Number(r.it!.implied_discount) || 0, sum: true },
      { id: "status", label: () => tr("สถานะบิล", "Bill status", "单据状态"), kind: "enum", get: (r) => STATUS()[r.o.status] ?? r.o.status, def: true,
        show: (r) => statusChip(r.o) },
      ...(showCost ? [
        { id: "l_cost", label: () => tr("ต้นทุน", "Cost", "成本"), kind: "money" as Kind, get: (r: Row) => r.it!.cost_total, sum: true },
        { id: "l_gp", label: () => tr("กำไรขั้นต้น", "Gross profit", "毛利"), kind: "money" as Kind, get: (r: Row) => r.it!.gross_profit, sum: true, def: true },
      ] : []),
    ];
    const base = mode === "bill" ? [...common, ...billCols] : [...common, ...lineCols];
    // ป้ายสีในรายการตัวกรอง = หน้าตาเดียวกับในตาราง
    for (const c of base) if (c.kind === "enum" && !c.show && !c.chip) c.chip = (v) => <TagChip value={v} />;
    // คอลัมน์ที่เพิ่มเอง (ค่าต่อบิล — แสดงทั้งมุมมองต่อบิลและต่อรายการสินค้า)
    const custom: Col[] = cfFields.map((f) => ({
      id: `cf:${f.id}`, label: () => f.name, custom: f, def: true,
      kind: f.type === "number" ? "num" : f.type === "date" ? "date" : f.type === "text" ? "text" : "enum",
      get: (r) => fieldText(f, cfValues[r.o.id]?.[f.id]),
      chip: f.type === "select" ? (v) => { const o = f.options.find((x) => x.label === v); return <TagChip value={v} tone={o?.color} />; } : undefined,
    }));
    return [...base, ...custom];
}

function filterRows(rows: Row[], filters: Record<string, ColFilter>, cols: Col[]): Row[] {
    const act = Object.entries(filters).filter(([, f]) => f && (f.text || f.values?.length || f.min != null || f.max != null || f.from || f.to));
    let out = rows;
    for (const [id, f] of act) {
      const c = cols.find((x) => x.id === id); if (!c) continue;
      out = out.filter((r) => {
        const v = c.get(r);
        if (f.text && !String(v ?? "").toLowerCase().includes(f.text.toLowerCase())) return false;
        if (f.values?.length && !f.values.includes(String(v ?? ""))) return false;
        if (f.min != null && Number(v) < f.min) return false;
        if (f.max != null && Number(v) > f.max) return false;
        if (f.from && String(v) < f.from) return false;
        if (f.to && String(v) > f.to) return false;
        return true;
      });
    }
    return out;
}
const toRows = (orders: Order[], mode: Mode): Row[] => mode === "bill" ? orders.map((o) => ({ o, key: o.id }))
  : orders.flatMap((o) => o.items.map((it, i) => ({ o, it, key: `${o.id}:${it.id ?? i}` })));

/** ใช้ตัวกรองคอลัมน์ของมุมมองตาราง (สูตรเดียวกับในตาราง) → บิลที่ตรง — ใช้สร้างแดชบอร์ดจากมุมมอง */
export function applySheetView(orders: Order[], state: SheetViewState | null | undefined, deps: { branches: Branch[]; brands: Brand[]; employees: Employee[]; products?: Product[] }): Order[] {
  const filters = (state?.filters ?? {}) as Record<string, ColFilter>;
  if (!Object.keys(filters).length) return orders;
  const mode: Mode = state?.mode === "line" ? "line" : "bill";
  const cols = buildCols(mode, buildRef(deps.branches, deps.brands, deps.employees, deps.products ?? []), new Map(), false, {}, [], {});
  const seen = new Set<string>(), out: Order[] = [];
  for (const r of filterRows(toRows(orders, mode), filters, cols)) if (!seen.has(r.o.id)) { seen.add(r.o.id); out.push(r.o); }
  return out;
}

export function SalesSheet({ orders, branches, brands, employees, products, catName, showCost, owStatus, onExportCsv, pageState, applyPageState, readOnly, initialView }: {
  orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; products: Product[]; catName: Map<string, string>;
  showCost: boolean; owStatus: Record<string, { ow_status?: string } | undefined>; onExportCsv?: () => void;
  /** ตัวกรองระดับหน้า (ช่วงวันที่/สาขา/แบรนด์/แหล่งข้อมูล) ให้มุมมองบันทึกรวมไปด้วย */
  pageState?: () => SheetViewState; applyPageState?: (s: SheetViewState | null) => void;
  /** ลิงก์สาธารณะ: อ่านอย่างเดียว (ไม่มีแท็บมุมมอง/เพิ่มคอลัมน์/เปิดบิล) + มุมมองที่ล็อกไว้ */
  readOnly?: boolean; initialView?: SheetViewState | null;
}) {
  const { locale } = useI18n(); // ภาษาเปลี่ยน → คำนวณป้ายใหม่
  const { employee } = useSession();
  const canTrace = !readOnly && (!employee || can(employee, "sales.trace"));
  const cf = useSalesFields(!readOnly);
  const [fieldEdit, setFieldEdit] = useState<{ rect: DOMRect; field?: SalesField } | null>(null);

  // ── ค่าที่จำในเครื่อง ──
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem(LS) ?? "{}") as { mode?: Mode; hidden?: Record<Mode, string[]>; per?: number; frozen?: number; pinned?: string[]; paging?: Paging; v?: number }; } catch { return {}; } }, []);
  const [mode, setMode] = useState<Mode>(saved.mode ?? "bill");
  const [hidden, setHidden] = useState<Record<Mode, string[]>>(saved.hidden ?? { bill: [], line: [] });
  // แถวต่อหน้า (0 = ทั้งหมด) · ค่าเดิม 50 → 100 (ครั้งเดียว) · แบ่งหน้าได้ตาม จำนวนแถว / รายวัน / รายเดือน
  const [per, setPer] = useState<number>(saved.v === 2 ? saved.per ?? 100 : !saved.per || saved.per === 50 ? 100 : saved.per);
  const [paging, setPaging] = useState<Paging>(saved.paging ?? "rows");
  // ตรึงคอลัมน์ซ้าย N คอลัมน์ (ไม่เลื่อนตามแนวนอน) — ค่าส่วนตัวของแต่ละคน
  // ตรึงคอลัมน์ที่เลือกเอง (ย้ายไปซ้ายสุดตามลำดับที่ตรึง) · ค่าเก่าแบบ "N คอลัมน์แรก" แปลงอัตโนมัติ
  const [pinned, setPinned] = useState<string[] | null>(saved.pinned ?? (saved.frozen != null ? null : ["date"]));
  const [legacyN, setLegacyN] = useState<number | null>(saved.pinned ? null : saved.frozen ?? null);
  const viewActive = useRef(false);
  // ค่าส่วนตัว (ตอนอยู่ "ตารางหลัก") จำในเครื่อง — ตอนเปิดมุมมองอยู่ไม่ทับค่าส่วนตัว
  useEffect(() => { if (viewActive.current) return; try { localStorage.setItem(LS, JSON.stringify({ mode, hidden, per, paging, v: 2, pinned: pinned ?? undefined })); } catch { /* */ } }, [mode, hidden, per, paging, pinned]);
  const [filters, setFilters] = useState<Record<string, ColFilter>>({});
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 }>({ id: "date", dir: -1 });
  const [page, setPage] = useState(0);
  const sheet = useOpenInSheet();
  const [openBill, setOpenBill] = useState<Order | null>(null);
  const [menu, setMenu] = useState<{ id: string; rect: DOMRect } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const pinBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pinOpen) return;
    const h = (e: MouseEvent) => { if (!pinBox.current?.contains(e.target as Node)) setPinOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setPinOpen(false); };
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [pinOpen]);
  const [copied, setCopied] = useState("");
  const skipModeReset = useRef(false);
  useEffect(() => { if (skipModeReset.current) { skipModeReset.current = false; return; } setFilters({}); setPage(0); setSort({ id: "date", dir: -1 }); }, [mode]);

  // ลิงก์สาธารณะ: ใช้มุมมองที่ล็อกไว้ครั้งเดียวตอนเปิด
  const initApplied = useRef(false);
  useEffect(() => { if (initialView && !initApplied.current) { initApplied.current = true; applyView(initialView); } }); // eslint-disable-line react-hooks/exhaustive-deps

  // ── มุมมอง (แท็บ) ──
  const captureView = (): SheetViewState => ({ mode, filters, sort, hidden: hidden[mode], pinned: pins, page: pageState?.() ?? null });
  const applyView = (st: SheetViewState | null) => {
    setPage(0);
    if (!st) { // ตารางหลัก = ค่าส่วนตัว + ไม่มีตัวกรอง
      viewActive.current = false;
      setFilters({}); setSort({ id: "date", dir: -1 });
      try { const mine = JSON.parse(localStorage.getItem(LS) ?? "{}"); if (mine.hidden) setHidden(mine.hidden); if (Array.isArray(mine.pinned)) { setPinned(mine.pinned); setLegacyN(null); } else { setPinned(null); setLegacyN(mine.frozen ?? 1); } } catch { /* */ }
      applyPageState?.(null);
      return;
    }
    viewActive.current = true;
    const m = (st.mode === "line" ? "line" : "bill") as Mode;
    if (m !== mode) { skipModeReset.current = true; setMode(m); }
    setFilters((st.filters as Record<string, ColFilter>) ?? {});
    setSort((st.sort as { id: string; dir: 1 | -1 }) ?? { id: "date", dir: -1 });
    if (Array.isArray(st.hidden)) setHidden((h) => ({ ...h, [m]: st.hidden as string[] }));
    if (Array.isArray(st.pinned)) { setPinned(st.pinned as string[]); setLegacyN(null); } else if (typeof st.frozen === "number") { setPinned(null); setLegacyN(st.frozen); }
    if (st.page) applyPageState?.(st.page as SheetViewState);
  };

  // ── ข้อมูลอ้างอิง ──
  const ref = useMemo(() => buildRef(branches, brands, employees, products), [branches, brands, employees, products]);

  // ── คอลัมน์ ──
  // สิทธิ์รายคอลัมน์: คอลัมน์ที่ห้ามเห็นไม่แสดงเลย (เซิร์ฟเวอร์ตัดข้อมูลออกแล้วอีกชั้น — lib/field-access)
  const noCols = useMemo(() => hiddenCols(employee?.field_access ?? null, "sales"), [employee?.field_access]);
  const cols = useMemo<Col[]>(() => buildCols(mode, ref, catName, showCost, owStatus, cf.fields, cf.values).filter((c) => !noCols.has(c.id)), [mode, ref, catName, showCost, owStatus, locale, cf.fields, cf.values, noCols]); // eslint-disable-line react-hooks/exhaustive-deps

  const isShown = (c: Col) => (hidden[mode].length ? !hidden[mode].includes(c.id) : c.def !== false && !!c.def);
  const shownCols = cols.filter(isShown);
  // ค่าเก่า "ตรึง N คอลัมน์แรก" → รายชื่อคอลัมน์
  const pins = pinned ?? shownCols.slice(0, legacyN ?? 1).map((c) => c.id);
  const visible = [...pins.map((id) => shownCols.find((c) => c.id === id)).filter((c): c is Col => !!c), ...shownCols.filter((c) => !pins.includes(c.id))];
  const togglePin = (id: string) => { setLegacyN(null); setPinned(pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id]); };
  // ครั้งแรก: ใช้ค่าเริ่มต้น (def) · เมื่อผู้ใช้ปรับ จะเก็บเป็นรายการที่ซ่อน
  function toggleCol(id: string) {
    const curHidden = hidden[mode].length ? hidden[mode] : cols.filter((c) => !c.def).map((c) => c.id);
    const next = curHidden.includes(id) ? curHidden.filter((x) => x !== id) : [...curHidden, id];
    setHidden({ ...hidden, [mode]: next.length ? next : ["__none__"] });
  }

  // ── แถว + ตัวกรอง + เรียง ──
  const rows = useMemo<Row[]>(() => toRows(orders, mode), [orders, mode]);
  const filtered = useMemo(() => {
    let out = filterRows(rows, filters, cols);
    const c = cols.find((x) => x.id === sort.id);
    if (c) {
      const num = c.kind === "num" || c.kind === "money";
      out = [...out].sort((a, b) => {
        if (c.id === "date" || c.id === "time") return sort.dir * saleAt(a.o).localeCompare(saleAt(b.o));
        const x = c.get(a), y = c.get(b);
        return sort.dir * (num ? Number(x ?? 0) - Number(y ?? 0) : String(x ?? "").localeCompare(String(y ?? ""), "th"));
      });
    }
    return out;
  }, [rows, filters, cols, sort]);
  // แถวยอดรวม = เฉพาะบิลขายที่นับยอด (ไม่รวมบิลยกเลิก) — ตรงกับการ์ด/ภาพรวม/รายสาขา
  const counted = useMemo(() => filtered.filter((r) => isCountedSale(r.o)), [filtered]);
  const voidBills = useMemo(() => new Set(filtered.filter((r) => !isCountedSale(r.o) && r.o.status !== ("pending_sku" as Order["status"])).map((r) => r.o.id)).size, [filtered]);
  const pendingBills = useMemo(() => new Set(filtered.filter((r) => r.o.status === ("pending_sku" as Order["status"])).map((r) => r.o.id)).size, [filtered]);
  const totals = useMemo(() => Object.fromEntries(visible.filter((c) => c.sum).map((c) => [c.id, counted.reduce((s, r) => s + Number(c.get(r) ?? 0), 0)])), [visible, counted]);
  const billCount = useMemo(() => new Set(filtered.map((r) => r.o.id)).size, [filtered]);
  // แบ่งหน้า: ตามจำนวนแถว (0 = ทั้งหมดในหน้าเดียว) หรือ หน้าละ 1 วัน / 1 เดือน (เรียงตามลำดับที่ตารางเรียงอยู่)
  const groupOf = (r: Row) => (paging === "month" ? bkkDay(saleAt(r.o)).slice(0, 7) : bkkDay(saleAt(r.o)));
  const groups = useMemo(() => { if (paging === "rows") return []; const seen: string[] = [], set = new Set<string>(); for (const r of filtered) { const k = groupOf(r); if (!set.has(k)) { set.add(k); seen.push(k); } } return seen; }, [filtered, paging]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = paging === "rows" ? (per ? Math.max(1, Math.ceil(filtered.length / per)) : 1) : Math.max(1, groups.length);
  const cur = Math.min(page, pages - 1);
  const shown = useMemo(() => (paging === "rows" ? (per ? filtered.slice(cur * per, cur * per + per) : filtered) : filtered.filter((r) => groupOf(r) === groups[cur])), [filtered, paging, per, cur, groups]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstIdx = paging === "rows" ? cur * per : filtered.indexOf(shown[0]);
  const groupLabel = (k: string) => (k.length === 7 ? new Date(`${k}-15T12:00:00+07:00`).toLocaleDateString("th-TH", { month: "long", year: "numeric" }) : new Date(`${k}T12:00:00+07:00`).toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", year: "2-digit" }));

  // ── เลือกช่องแบบ Google Sheets: คลิก/ลาก/Shift เลือกช่วง · คลิกเลขแถวเลือกทั้งแถว · ⌘/Ctrl+C คัดลอก · ⌘/Ctrl+D เติมลง · ลากจุดมุมเพื่อเติม ──
  const [sel, setSel] = useState<{ r0: number; c0: number; r1: number; c1: number } | null>(null);
  const [fillTo, setFillTo] = useState<number | null>(null);
  const dragging = useRef<"cells" | "rows" | "fill" | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState("");
  useEffect(() => { setSel(null); }, [cur, paging, per, mode, filters, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = sel ? { r0: Math.min(sel.r0, sel.r1), r1: Math.max(sel.r0, sel.r1), c0: Math.min(sel.c0, sel.c1), c1: Math.max(sel.c0, sel.c1) } : null;
  const inSel = (ri: number, ci: number) => !!box && ri >= box.r0 && ri <= box.r1 && ci >= box.c0 && ci <= box.c1;
  const cellText = (c: Col, r: Row): string => {
    if (c.custom) { const v = fieldText(c.custom, cf.values[r.o.id]?.[c.custom.id]); return v == null ? "" : String(v); }
    const v = c.get(r);
    if (v == null || v === "—") return "";
    if (c.kind === "money" || c.kind === "num") return String(Number(v));
    return String(v);
  };
  const toTsv = (rs: Row[], cs: Col[], head: boolean) => [...(head ? [cs.map((c) => c.label()).join("\t")] : []), ...rs.map((r) => cs.map((c) => cellText(c, r).replace(/[\t\n]/g, " ")).join("\t"))].join("\n");
  const copyText = async (txt: string, msg: string) => { try { await navigator.clipboard.writeText(txt); setFlash(msg); setTimeout(() => setFlash(""), 1600); } catch { setFlash(tr("คัดลอกไม่สำเร็จ", "Copy failed", "复制失败")); } };
  const copySel = (head = false) => { if (!box) return; const rs = shown.slice(box.r0, box.r1 + 1), cs = visible.slice(box.c0, box.c1 + 1); void copyText(toTsv(rs, cs, head), tr(`คัดลอก ${rs.length} แถว × ${cs.length} คอลัมน์แล้ว — วางใน Google Sheets/Excel ได้เลย`, `Copied ${rs.length}×${cs.length}`, "已复制")); };
  const copyColumns = (all: boolean) => { if (!box) return; const cs = visible.slice(box.c0, box.c1 + 1), rs = all ? filtered : shown; void copyText(toTsv(rs, cs, true), tr(`คัดลอกคอลัมน์ ${cs.map((c) => c.label()).join(", ")} ทั้ง ${formatInt(rs.length)} แถว`, `Copied ${rs.length} rows`, "已复制")); };
  const copyRows = () => { if (!box) return; const rs = shown.slice(box.r0, box.r1 + 1); void copyText(toTsv(rs, visible, true), tr(`คัดลอก ${rs.length} แถว (ทุกคอลัมน์ที่แสดง)`, `Copied ${rs.length} rows`, "已复制")); };
  // เติมลง: คอลัมน์ที่กรอกเองได้เท่านั้น · ค่าซ้ำตามรูปแบบของช่องที่เลือก (แบบ Sheets)
  const fillable = !!box && cf.canEdit && visible.slice(box.c0, box.c1 + 1).every((c) => !!c.custom);
  const doFill = (toRow: number) => {
    if (!box || !fillable || toRow <= box.r1) return;
    const src = shown.slice(box.r0, box.r1 + 1), cs = visible.slice(box.c0, box.c1 + 1);
    for (let ri = box.r1 + 1; ri <= toRow && ri < shown.length; ri++) {
      const from = src[(ri - box.r0) % src.length];
      for (const c of cs) { const v = cf.values[from.o.id]?.[c.custom!.id] ?? null; if ((cf.values[shown[ri].o.id]?.[c.custom!.id] ?? null) !== v) void cf.setValue(shown[ri].o.id, c.custom!, v); }
    }
    setSel({ r0: box.r0, c0: box.c0, r1: Math.min(toRow, shown.length - 1), c1: box.c1 });
    setFlash(tr(`เติม ${Math.min(toRow, shown.length - 1) - box.r1} แถว`, "Filled", "已填充")); setTimeout(() => setFlash(""), 1600);
  };
  useEffect(() => {
    const up = () => { if (dragging.current === "fill" && fillTo != null) doFill(fillTo); dragging.current = null; setFillTo(null); };
    document.addEventListener("mouseup", up); return () => document.removeEventListener("mouseup", up);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const onCellDown = (e: React.MouseEvent, ri: number, ci: number) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("input,select,textarea")) return;
    grid.current?.focus({ preventScroll: true });
    if (e.shiftKey && sel) setSel({ ...sel, r1: ri, c1: ci }); else setSel({ r0: ri, c0: ci, r1: ri, c1: ci });
    dragging.current = "cells";
  };
  const onCellEnter = (ri: number, ci: number) => {
    if (dragging.current === "cells" && sel) setSel({ ...sel, r1: ri, c1: ci });
    else if (dragging.current === "rows" && sel) setSel({ ...sel, r1: ri });
    else if (dragging.current === "fill") setFillTo(ri);
  };
  // ── คลิกขวา: เมนูแบบ Google Sheets/Excel (คัดลอก · กรอง/เรียงตามค่านี้ · เปิดบิล · Excel เฉพาะที่เลือก) ──
  const [ctx, setCtx] = useState<{ x: number; y: number; ri: number; ci: number } | null>(null);
  const onCellContext = (e: React.MouseEvent, ri: number, ci: number) => {
    if ((e.target as HTMLElement).closest("input,select,textarea")) return;
    e.preventDefault();
    grid.current?.focus({ preventScroll: true });
    if (!inSel(ri, ci)) setSel({ r0: ri, c0: ci, r1: ri, c1: ci });
    setCtx({ x: e.clientX, y: e.clientY, ri, ci });
  };
  useEffect(() => {
    if (!ctx) return;
    const close = () => setCtx(null);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setCtx(null); };
    window.addEventListener("scroll", close, true); window.addEventListener("resize", close); document.addEventListener("keydown", key);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); document.removeEventListener("keydown", key); };
  }, [ctx]);
  const filterBy = (c: Col, r: Row) => {
    const v = cellText(c, r);
    if (c.kind === "enum") setF(c.id, { values: [v] });
    else if (c.kind === "num" || c.kind === "money") { const n = Number(c.get(r)); setF(c.id, { min: n, max: n }); }
    else if (c.kind === "date") setF(c.id, { from: v, to: v });
    else setF(c.id, { text: v });
  };
  const selData = () => {
    if (!box) return null;
    const rs = shown.slice(box.r0, box.r1 + 1), cs = visible.slice(box.c0, box.c1 + 1);
    return { title: tr("ยอดขาย (ส่วนที่เลือก)", "Sales (selection)", "销售（选区）"), columns: cs.map((c) => ({ key: c.id, label: c.label() })), rows: rs.map((r) => Object.fromEntries(cs.map((c) => [c.id, cellText(c, r)]))) };
  };
  const openSelInSheet = () => { const x = selData(); if (x) void sheet.open(x.title, x.columns, x.rows); };
  const exportSel = () => {
    const x = selData(); if (!x) return;
    const rs = x.rows, cs = x.columns;
    downloadExcel(`sales-selection-${new Date().toISOString().slice(0, 10)}.xls`, x.columns, x.rows, x.title);
    setFlash(tr(`ส่งออก ${rs.length} แถว × ${cs.length} คอลัมน์เป็น Excel แล้ว`, `Exported ${rs.length}×${cs.length}`, "已导出"));
    setTimeout(() => setFlash(""), 1600);
  };

  const onRowHead = (e: React.MouseEvent, ri: number) => {
    grid.current?.focus({ preventScroll: true });
    const last = visible.length - 1;
    if (e.shiftKey && sel) setSel({ r0: sel.r0, c0: 0, r1: ri, c1: last }); else setSel({ r0: ri, c0: 0, r1: ri, c1: last });
    dragging.current = "rows";
  };
  const onGridKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input,select,textarea")) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "c" && box) { e.preventDefault(); copySel(); return; }
    if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); setSel({ r0: 0, c0: 0, r1: shown.length - 1, c1: visible.length - 1 }); return; }
    if (mod && e.key.toLowerCase() === "d" && box && fillable && box.r1 > box.r0) { e.preventDefault(); const b = { ...box }; setSel({ r0: b.r0, c0: b.c0, r1: b.r0, c1: b.c1 }); setTimeout(() => doFill(b.r1), 0); return; }
    if (e.key === "Escape") { setSel(null); return; }
    if (e.key === "Enter" && box && canTrace) { e.preventDefault(); setOpenBill(shown[box.r0].o); return; }
    const mv: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (mv[e.key] && sel) {
      e.preventDefault();
      const [dr, dc] = mv[e.key];
      const clampR = (x: number) => Math.max(0, Math.min(shown.length - 1, x)), clampC = (x: number) => Math.max(0, Math.min(visible.length - 1, x));
      if (e.shiftKey) setSel({ ...sel, r1: clampR(sel.r1 + dr), c1: clampC(sel.c1 + dc) });
      else { const r = clampR(sel.r1 + dr), c = clampC(sel.c1 + dc); setSel({ r0: r, c0: c, r1: r, c1: c }); }
    }
  };
  // สถิติของช่วงที่เลือก (แบบแถบล่างของ Sheets)
  const selStats = useMemo(() => {
    if (!box) return null;
    let n = 0, nums = 0, sum = 0, min = Infinity, max = -Infinity;
    for (let ri = box.r0; ri <= box.r1; ri++) for (let ci = box.c0; ci <= box.c1; ci++) {
      const c = visible[ci], r = shown[ri]; if (!c || !r) continue; n++;
      if (c.kind === "money" || c.kind === "num" || c.custom?.type === "number") { const v = Number(c.custom ? cf.values[r.o.id]?.[c.custom.id] : c.get(r)); if (Number.isFinite(v)) { nums++; sum += v; min = Math.min(min, v); max = Math.max(max, v); } }
    }
    return { n, nums, sum, avg: nums ? sum / nums : 0, min, max, rows: box.r1 - box.r0 + 1, cols: box.c1 - box.c0 + 1 };
  }, [box?.r0, box?.r1, box?.c0, box?.c1, shown, visible, cf.values]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeFilters = Object.entries(filters).filter(([, f]) => f && (f.text || f.values?.length || f.min != null || f.max != null || f.from || f.to));
  const setF = (id: string, f: ColFilter | null) => { setFilters((x) => { const n = { ...x }; if (f) n[id] = f; else delete n[id]; return n; }); setPage(0); };

  function exportXls() {
    // ชนิดคอลัมน์สำหรับ "เปิดใน Excel ของแอป" (ไฟล์ดาวน์โหลดไม่เปลี่ยน): เลขบิลเปิดบิลได้ · พนักงาน = ป้ายคน @ · เงิน/วันที่/สาขา/แบรนด์จัดรูปแบบ
    const hint = (c: Col): Pick<ExcelCol<Row>, "type" | "ref"> => {
      if (c.id === "order_no") return { type: "bill", ref: (r) => ({ s: r.o.source === "lark" ? "lark" : "pos", ...(r.o.source !== "lark" && r.o.client_uuid ? { u: r.o.client_uuid } : {}), d: ymd(saleAt(r.o)) }) };
      if (c.id === "sales") return { type: "person", ref: (r) => personRefOf(r.it?.salesperson_id ?? r.o.salesperson_id ?? r.o.cashier_id) };
      if (c.id === "cashier") return { type: "person", ref: (r) => personRefOf(r.o.cashier_id) };
      if (c.id === "date") return { type: "date" };
      if (c.id === "branch") return { type: "branch" };
      if (c.id === "branch_brand") return { type: "brand" };
      if (c.kind === "money") return { type: "money" };
      return {};
    };
    downloadExcel(`sales-${mode}-${new Date().toISOString().slice(0, 10)}.xls`, visible.map((c) => ({ key: c.id, label: c.label(), map: (r: Row) => { const v = c.get(r); return v == null ? "" : v; }, ...hint(c) })), filtered,
      `${tr("ยอดขาย", "Sales", "销售")} · ${mode === "bill" ? tr("ต่อบิล", "per bill", "按单据") : tr("ต่อรายการสินค้า", "per line", "按商品行")} · ${formatInt(filtered.length)} ${tr("แถว", "rows", "行")}`);
  }
  async function copyLink(o: Order) {
    try { await navigator.clipboard.writeText(`${window.location.origin}/admin/sales?tab=bills&bill=${encodeURIComponent(o.order_no)}`); setCopied(o.id); setTimeout(() => setCopied(""), 1500); } catch { /* */ }
  }
  // แถว "รอผูก SKU" ยังไม่มีบิลจริง/ที่มาของบิล → เปิดคิวสินค้ารอผูก SKU ของรายการนั้นแทน
  useEffect(() => { const sid = (openBill as (Order & PendingMark) | null)?.pending_sale_id; if (sid) { setOpenBill(null); window.location.href = `/admin/pending-sku?q=${encodeURIComponent(sid)}`; } }, [openBill]);
  // เปิดบิลจากลิงก์ (?bill=)
  useEffect(() => {
    const no = new URLSearchParams(window.location.search).get("bill");
    if (!no) return;
    const o = orders.find((x) => x.order_no === no);
    if (o) setOpenBill(o);
  }, [orders]);

  // ── ตรึงคอลัมน์: วัดความกว้างหัวคอลัมน์จริง → ตำแหน่ง left ของแต่ละคอลัมน์ที่ตรึง ──
  const thRefs = useRef<(HTMLTableCellElement | null)[]>([]);
  const [lefts, setLefts] = useState<number[]>([]);
  const nFrozen = visible.filter((c) => pins.includes(c.id)).length;
  useLayoutEffect(() => {
    const out: number[] = []; let x = GUTTER;
    for (let i = 0; i < nFrozen; i++) { out.push(x); x += thRefs.current[i]?.offsetWidth ?? 0; }
    setLefts((prev) => (prev.length === out.length && prev.every((v, i) => v === out[i]) ? prev : out));
  });
  const fz = (i: number, extra = "") => i < nFrozen
    ? { className: `sticky ${extra} ${i === nFrozen - 1 ? "shadow-[2px_0_0_rgb(var(--c-line))]" : ""}`, style: { left: lefts[i] ?? 0 } }
    : { className: "", style: undefined as React.CSSProperties | undefined };

  const fmt = (c: Col, r: Row) => {
    if (c.show) { const v = c.show(r); if (v !== undefined) return v; }
    const v = c.get(r);
    if (c.kind === "money") return baht(Number(v ?? 0));
    if (c.kind === "num") return formatInt(Number(v ?? 0));
    if (v === "" || v == null || v === "—") return <span className="text-muted">—</span>;
    // ค่าแบบเลือก (dropdown) → ป้ายสีแบบ Lark · คน → ชิปรูปย่อ + ชื่อ
    if (c.kind === "enum") return <TagChip value={String(v)} />;
    return String(v);
  };

  return (
    <div className="card overflow-hidden">
      {/* แถบมุมมองแบบ Lark */}
      {readOnly ? null : <SheetViewTabs capture={captureView} apply={applyView} snapshot={() => {
        // ภาพนิ่งของสิ่งที่ตารางแสดงอยู่ตอนนี้ (บิลไม่ซ้ำ + สาขา/แบรนด์/พนักงานที่ใช้)
        const seen = new Set<string>(); const os: Order[] = [];
        for (const r of filtered) if (!seen.has(r.o.id)) { seen.add(r.o.id); os.push(r.o); }
        const bIds = new Set(os.map((o) => o.branch_id)), eIds = new Set(os.flatMap((o) => [o.salesperson_id, o.cashier_id, ...o.items.map((i) => i.salesperson_id)]));
        return { orders: os, branches: branches.filter((b) => bIds.has(b.id)), brands, employees: employees.filter((e) => eIds.has(e.id)), state: captureView() };
      }} />}
      {/* แถบเครื่องมือ */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line">
        <span data-guide="sales-sheet-mode" className="inline-flex"><Segmented<Mode> size="sm" value={mode} onChange={setMode} options={[
          { value: "bill", label: <span className="inline-flex items-center gap-1.5"><ReceiptText size={13} />{tr("ต่อบิล", "Per bill", "按单据")}</span> },
          { value: "line", label: <span className="inline-flex items-center gap-1.5"><Rows3 size={13} />{tr("ต่อรายการสินค้า (แบบชีทสาขา)", "Per product line (branch sheet)", "按商品行（门店表格）")}</span> },
        ]} /></span>
        <span className="text-[11px] text-muted tnum">{formatInt(filtered.length)} {tr("แถว", "rows", "行")} · {formatInt(billCount)} {tr("บิล", "bills", "单")}{voidBills ? <span title={tr("บิลยกเลิก/คืนสินค้า แสดงในตารางแต่ไม่รวมในแถวยอดรวม", "Voided/returned bills are listed but excluded from the total row", "作废/退货单据列出但不计入合计")}> · {tr(`ยกเลิก ${formatInt(voidBills)} (ไม่รวมในยอด)`, `${formatInt(voidBills)} voided (not in total)`, `作废 ${formatInt(voidBills)}（不计入合计）`)}</span> : null}{pendingBills ? <span className="text-amber-700 dark:text-amber-300" title={tr("ขายแล้ว รับเงินแล้ว แต่ยังไม่เป็นบิลจริงเพราะมีสินค้ายังไม่มี SKU — ยอดแสดงแยก จะนับในยอดรวมเมื่อปิดบิล", "Paid but not yet a real bill (items without a SKU) — shown separately, counted once posted", "已收款但因无 SKU 尚未结单 — 单独显示，结单后计入")}> · {tr(`รอผูก SKU ${formatInt(pendingBills)} (แยกจากยอดรวม)`, `${formatInt(pendingBills)} awaiting SKU (not in total)`, `待绑定 SKU ${formatInt(pendingBills)}（不计入合计）`)}</span> : null}</span>
        <div className="ml-auto flex items-center gap-1.5">
          {activeFilters.length ? <button onClick={() => { setFilters({}); setPage(0); }} className="h-8 px-2.5 rounded-lg border border-line text-xs inline-flex items-center gap-1 text-muted hover:text-ink"><RotateCcw size={13} />{tr("ล้างตัวกรองคอลัมน์", "Clear column filters", "清除列筛选")}</button> : null}
          <div className="relative">
            <button data-guide="sales-sheet-columns" onClick={() => setColsOpen((v) => !v)} className="h-8 px-2.5 rounded-lg border border-line text-xs inline-flex items-center gap-1.5 hover:bg-surface2"><Columns3 size={13} />{tr("คอลัมน์", "Columns", "列")} <span className="text-muted">{visible.length}/{cols.length}</span></button>
            {colsOpen ? (
              <div className="absolute right-0 mt-1 w-64 max-h-[60vh] overflow-auto bg-surface border border-line rounded-xl shadow-pop p-2 z-40">
                <div className="flex items-center justify-between px-1 pb-1.5">
                  <span className="text-[11px] font-semibold text-muted">{tr("แสดงคอลัมน์", "Show columns", "显示列")}</span>
                  <span className="flex gap-2 text-[11px]">
                    <button onClick={() => setHidden({ ...hidden, [mode]: ["__none__"] })} className="text-brand">{tr("ทั้งหมด", "All", "全部")}</button>
                    <button onClick={() => setHidden({ ...hidden, [mode]: [] })} className="text-muted hover:text-ink">{tr("ค่าเริ่มต้น", "Default", "默认")}</button>
                  </span>
                </div>
                {cols.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-surface2 text-xs cursor-pointer">
                    <input type="checkbox" checked={isShown(c)} onChange={() => toggleCol(c.id)} className="accent-[rgb(var(--c-brand))]" />{c.label()}
                  </label>
                ))}
              </div>
            ) : null}
          </div>
          <div className="relative" ref={pinBox}>
            <button onClick={() => setPinOpen((v) => !v)} title={tr("เลือกคอลัมน์ที่ไม่ให้เลื่อนตามแนวนอน (ตั้งที่เมนูหัวคอลัมน์ได้ด้วย)", "Choose columns that stay put when scrolling (also from a column's menu)", "选择横向滚动时固定的列")}
              className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1.5 hover:bg-surface2 ${nFrozen ? "border-brand/40 text-brand" : "border-line"}`}>
              <Pin size={12} />{nFrozen ? tr(`ตรึง ${nFrozen} คอลัมน์`, `${nFrozen} frozen`, `冻结 ${nFrozen} 列`) : tr("ตรึงคอลัมน์", "Freeze", "冻结列")}
            </button>
            {pinOpen ? (
              <div className="absolute right-0 mt-1 w-64 max-h-[60vh] overflow-auto bg-surface border border-line rounded-xl shadow-pop p-2 z-40">
                <div className="flex items-center justify-between px-1 pb-1.5">
                  <span className="text-[11px] font-semibold text-muted">{tr("ตรึงคอลัมน์ไหนบ้าง (ย้ายไปซ้ายสุด)", "Columns to freeze (moved left)", "冻结哪些列（移到最左）")}</span>
                  <button onClick={() => { setLegacyN(null); setPinned([]); }} className="text-[11px] text-muted hover:text-ink">{tr("ไม่ตรึง", "None", "无")}</button>
                </div>
                {shownCols.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-surface2 text-xs cursor-pointer">
                    <input type="checkbox" checked={pins.includes(c.id)} onChange={() => togglePin(c.id)} className="accent-[rgb(var(--c-brand))]" />{c.label()}
                    {pins.includes(c.id) ? <span className="ml-auto text-[10px] text-muted tnum">#{pins.indexOf(c.id) + 1}</span> : null}
                  </label>
                ))}
              </div>
            ) : null}
          </div>
          <button data-guide="sales-sheet-excel" onClick={exportXls} className="h-8 px-2.5 rounded-lg border border-line text-xs inline-flex items-center gap-1.5 hover:bg-surface2"><FileDown size={13} />Excel</button>
          {!readOnly ? <OpenInSheetButton size="xs" className="h-8 px-2.5 rounded-lg border border-line bg-surface text-xs inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-40" from={exportXls} disabled={!filtered.length} /> : null}
          {onExportCsv ? <button onClick={onExportCsv} className="h-8 px-2 text-xs text-muted hover:text-ink">CSV</button> : null}
        </div>
      </div>
      {activeFilters.length ? (
        <div className="flex flex-wrap gap-1.5 px-4 py-2 border-b border-line bg-brand/[0.03]">
          {activeFilters.map(([id, f]) => {
            const c = cols.find((x) => x.id === id);
            const desc = f.values?.length ? (f.values.length <= 2 ? f.values.join(", ") : `${f.values.length} ${tr("ค่า", "values", "项")}`) : f.text ? `“${f.text}”` : f.from || f.to ? `${f.from ?? "…"} → ${f.to ?? "…"}` : `${f.min ?? "…"} – ${f.max ?? "…"}`;
            return <span key={id} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-brand/10 text-brand text-[11.5px]"><b className="font-medium">{c?.label()}</b>: <span translate="no">{desc}</span><button onClick={() => setF(id, null)} className="h-5 w-5 grid place-items-center rounded-full hover:bg-brand/15"><X size={11} /></button></span>;
          })}
        </div>
      ) : null}

      {/* ตาราง */}
      <div ref={grid} tabIndex={0} onKeyDown={onGridKey} className="overflow-auto max-h-[70vh] outline-none">
        <table className="w-full text-xs border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-surface">
            <tr>
              <th style={{ width: GUTTER, minWidth: GUTTER }} className="sticky left-0 z-30 border-b border-r border-white/10 bg-brand text-[10px] text-white/70 font-normal">
                <button onClick={() => { grid.current?.focus({ preventScroll: true }); setSel(shown.length ? { r0: 0, c0: 0, r1: shown.length - 1, c1: visible.length - 1 } : null); }} title={tr("เลือกทั้งหน้า (⌘/Ctrl+A)", "Select all (⌘/Ctrl+A)", "全选")} className="w-full h-full py-2 hover:text-ink">#</button>
              </th>
              {visible.map((c, i) => {
                const f = filters[c.id]; const on = !!f && (f.text || f.values?.length || f.min != null || f.max != null || f.from || f.to);
                const right = c.kind === "num" || c.kind === "money";
                const z = fz(i, "z-20");
                return (
                  <th key={c.id} ref={(el) => { thRefs.current[i] = el; }} style={{ ...(c.w ? { minWidth: c.w } : {}), ...z.style }}
                    onMouseDown={(e) => { if (e.target !== e.currentTarget || !shown.length) return; grid.current?.focus({ preventScroll: true }); setSel(e.shiftKey && sel ? { r0: 0, c0: sel.c0, r1: shown.length - 1, c1: i } : { r0: 0, c0: i, r1: shown.length - 1, c1: i }); }}
                    title={tr("คลิกพื้นที่ว่างของหัวคอลัมน์เพื่อเลือกทั้งคอลัมน์", "Click empty header area to select column", "点击表头空白处选择整列")}
                    className={`font-medium text-[11px] border-b border-line whitespace-nowrap ${i === 0 ? "pl-4 pr-2" : "px-2"} py-2 ${right ? "text-right" : "text-left"} ${z.className} ${headCls(c)} border-r border-black/5 ${box && i >= box.c0 && i <= box.c1 ? "shadow-[inset_0_-3px_0_rgb(var(--c-coral))]" : ""}`}>
                    <span className={`inline-flex items-center gap-0.5 ${right ? "flex-row-reverse" : ""}`}>
                      <button onClick={() => setSort({ id: c.id, dir: sort.id === c.id ? (sort.dir === 1 ? -1 : 1) : right ? -1 : 1 })} className="font-semibold hover:underline inline-flex items-center gap-0.5">
                        {c.label()}{sort.id === c.id ? (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : null}
                      </button>
                      {c.custom ? (() => { const I = fieldIcon(c.custom.type); return <I size={11} className="opacity-60 shrink-0" />; })() : null}
                      {c.custom && cf.canEdit ? <button aria-label={tr("แก้ไขคอลัมน์", "Edit column", "编辑列")} title={tr("แก้ไขคอลัมน์", "Edit column", "编辑列")} onClick={(e) => setFieldEdit({ rect: (e.currentTarget as HTMLElement).getBoundingClientRect(), field: c.custom })}
                        className="h-5 w-5 grid place-items-center rounded opacity-60 hover:opacity-100 hover:bg-black/10"><Pencil size={10} /></button> : null}
                      <button data-guide="sales-col-filter" aria-label={tr("กรองคอลัมน์", "Filter column", "筛选列")} onClick={(e) => setMenu({ id: c.id, rect: (e.currentTarget as HTMLElement).getBoundingClientRect() })}
                        className={`h-5 w-5 grid place-items-center rounded ${on ? "bg-coral text-white" : "opacity-60 hover:opacity-100 hover:bg-black/10"}`}><Filter size={10.5} /></button>
                    </span>
                  </th>
                );
              })}
              {readOnly ? null : <th className="border-b border-l border-line bg-surface2 w-[72px] sticky right-0 z-10 px-2">
                {cf.ready && cf.canEdit ? (
                  <button onClick={(e) => setFieldEdit({ rect: (e.currentTarget as HTMLElement).getBoundingClientRect() })} title={tr("เพิ่มคอลัมน์ของคุณเอง (กรอกข้อมูลได้แบบ Excel)", "Add your own column (editable like Excel)", "添加自定义列（可像 Excel 一样编辑）")}
                    className="h-7 w-full rounded-lg border border-dashed border-line text-muted hover:text-brand hover:border-brand/50 inline-flex items-center justify-center gap-1 text-[11px]"><Plus size={12} />{tr("คอลัมน์", "Column", "列")}</button>
                ) : null}
              </th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, ri) => {
              const active = openBill?.id === r.o.id;
              const rowSel = !!box && ri >= box.r0 && ri <= box.r1;
              const inFill = fillTo != null && box && ri > box.r1 && ri <= fillTo;
              return (
                <tr key={r.key}
                  onDoubleClick={canTrace ? () => setOpenBill(r.o) : undefined}
                  title={canTrace ? tr("คลิกเพื่อเลือกช่อง (ลาก/Shift เลือกหลายช่อง) · คลิกขวา = คัดลอก/กรอง/เรียง · ดับเบิลคลิกเปิดบิล", "Click to select · drag/Shift to extend · right-click for copy/filter/sort · double-click to open bill", "单击选择 · 右键复制/筛选/排序 · 双击打开单据") : undefined}
                  className={`group select-none ${active ? "bg-brand/[0.07]" : "hover:bg-brand/[0.03]"}`}>
                  <td onMouseDown={(e) => onRowHead(e, ri)} onMouseEnter={() => onCellEnter(ri, 0)} onContextMenu={(e) => { e.preventDefault(); if (!(box && ri >= box.r0 && ri <= box.r1 && box.c0 === 0 && box.c1 === visible.length - 1)) setSel({ r0: ri, c0: 0, r1: ri, c1: visible.length - 1 }); setCtx({ x: e.clientX, y: e.clientY, ri, ci: 0 }); }} style={{ width: GUTTER, minWidth: GUTTER }}
                    className={`sticky left-0 z-[6] border-b border-r border-line/70 text-center text-[10px] tnum cursor-pointer ${rowSel ? "bg-brand/15 text-ink font-semibold" : "bg-surface2/80 text-muted hover:text-ink"}`}>{formatInt(firstIdx + ri + 1)}</td>
                  {visible.map((c, i) => { const on = inSel(ri, i); const z = fz(i, `z-[5] ${on ? "" : active ? "bg-[rgb(var(--c-surface))]" : "bg-surface"}`);
                    const edge = on && box ? [ri === box.r0 ? "inset 0 2px 0 rgb(var(--c-brand))" : "", ri === box.r1 ? "inset 0 -2px 0 rgb(var(--c-brand))" : "", i === box.c0 ? "inset 2px 0 0 rgb(var(--c-brand))" : "", i === box.c1 ? "inset -2px 0 0 rgb(var(--c-brand))" : ""].filter(Boolean).join(",") : inFill && box && i >= box.c0 && i <= box.c1 ? "inset 0 0 0 1px rgb(var(--c-brand) / 0.6)" : "";
                    return (
                    <td key={c.id} translate={c.noTr ? "no" : undefined} style={{ ...z.style, ...(edge ? { boxShadow: edge } : {}), ...(on ? { background: "rgb(var(--c-brand) / 0.10)" } : {}) }}
                      onMouseDown={(e) => onCellDown(e, ri, i)} onMouseEnter={() => onCellEnter(ri, i)} onContextMenu={(e) => onCellContext(e, ri, i)}
                      className={`relative border-b border-line/70 py-2 whitespace-nowrap max-w-[260px] truncate ${i === 0 ? "pl-4 pr-2" : "px-2"} ${z.className} ${c.kind === "num" || c.kind === "money" ? "text-right tnum" : ""} ${c.id === "total" || c.id === "l_total" ? "font-semibold" : ""} ${r.o.status === "voided" && (c.id === "total" || c.id === "l_total") ? "line-through text-muted" : ""} ${c.id === "gp" || c.id === "l_gp" ? "text-ok" : ""}`}>
                      {c.custom ? <FieldCell field={c.custom} value={cf.values[r.o.id]?.[c.custom.id]} editable={cf.canEdit} orderKey={r.o.id} lead={!readOnly && r.o.source === "lark" && c.custom.type === "file" ? <LegacyDocsCell bill={r.o.id} billNo={r.o.order_no} /> : undefined} onSave={(v) => cf.setValue(r.o.id, c.custom!, v)} /> : fmt(c, r)}
                      {fillable && box && ri === box.r1 && i === box.c1 ? <span onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); dragging.current = "fill"; setFillTo(ri); }} title={tr("ลากลงเพื่อเติมค่า (แบบ Google Sheets)", "Drag down to fill", "向下拖动填充")} className="absolute -bottom-[4px] -right-[4px] w-[8px] h-[8px] bg-brand border border-surface cursor-crosshair z-10" /> : null}
                    </td>
                  ); })}
                  {/* ปุ่มเชื่อมโยง — แยกให้เห็นชัด (กดทั้งแถวยังเปิดได้เหมือนเดิม) · ลิงก์สาธารณะไม่มี */}
                  {readOnly ? null : <td className={`border-b border-l border-line/70 pr-3 pl-2 py-1.5 sticky right-0 ${active ? "bg-[rgb(var(--c-surface))]" : "bg-surface"}`} onClick={(e) => e.stopPropagation()}>
                    <span className="flex items-center justify-end gap-1">
                      {canTrace ? <button data-guide="sales-open-bill" onClick={() => setOpenBill(r.o)} title={tr("เปิดบิลและที่มาของบิล", "Open bill & trace", "打开单据与来源")} aria-label={tr("เปิดบิล", "Open bill", "打开单据")}
                        className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-brand hover:border-brand/50 hover:bg-brand/5"><ExternalLink size={13} /></button> : null}
                      <button onClick={() => void copyLink(r.o)} title={tr("คัดลอกลิงก์บิลนี้", "Copy link to this bill", "复制单据链接")} aria-label={tr("คัดลอกลิงก์", "Copy link", "复制链接")}
                        className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-brand hover:border-brand/50">{copied === r.o.id ? <Check size={13} className="text-ok" /> : <Link2 size={13} />}</button>
                    </span>
                  </td>}
                </tr>
              );
            })}
          </tbody>
          {shown.length ? (
            <tfoot className="sticky bottom-0 z-10 bg-surface">
              <tr>
                <td className="sticky left-0 z-30 border-t-2 border-r border-line bg-surface2" />
                {visible.map((c, i) => { const z = fz(i, "z-20"); return (
                  <td key={c.id} style={z.style} className={`border-t-2 border-line py-2 font-semibold whitespace-nowrap bg-surface2 ${i === 0 ? "pl-4 pr-2" : "px-2"} ${z.className} ${c.kind === "num" || c.kind === "money" ? "text-right tnum" : ""}`}>
                    {i === 0 ? tr("รวม", "Total", "合计") : c.id in totals ? (c.kind === "money" ? baht(totals[c.id]) : formatInt(totals[c.id])) : ""}
                  </td>
                ); })}
                {readOnly ? null : <td className="border-t-2 border-l border-line bg-surface2 sticky right-0" />}
              </tr>
            </tfoot>
          ) : null}
        </table>
        {!shown.length ? <p className="text-sm text-muted text-center py-10">{tr("ไม่มีข้อมูลตามตัวกรอง", "No rows match the filters", "没有符合筛选的数据")}</p> : null}
      </div>

      {/* แถบเลือกช่อง (แบบ Sheets) — แสดงเมื่อมีการเลือก */}
      {selStats ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2 border-t border-line bg-brand/[0.04] text-xs">
          <span className="font-medium">{tr(`เลือก ${formatInt(selStats.rows)} แถว × ${selStats.cols} คอลัมน์`, `${selStats.rows} × ${selStats.cols} selected`, "已选")}</span>
          {selStats.nums ? <span className="text-muted tnum">{tr("ผลรวม", "Sum", "合计")} <b className="text-ink">{formatTHB(selStats.sum, false)}</b> · {tr("เฉลี่ย", "Avg", "平均")} {formatTHB(selStats.avg, false)} · {tr("ต่ำสุด", "Min", "最小")} {formatTHB(selStats.min, false)} · {tr("สูงสุด", "Max", "最大")} {formatTHB(selStats.max, false)} · {tr("นับ", "Count", "计数")} {formatInt(selStats.nums)}</span> : <span className="text-muted">{tr("นับ", "Count", "计数")} {formatInt(selStats.n)}</span>}
          <span className="ml-auto flex flex-wrap items-center gap-1.5">
            <button onClick={() => copySel()} className="h-7 px-2.5 rounded-lg bg-ink text-surface inline-flex items-center gap-1.5"><Copy size={12} />{tr("คัดลอก", "Copy", "复制")} <span className="opacity-60">⌘C</span></button>
            <button onClick={() => copySel(true)} className="h-7 px-2.5 rounded-lg border border-line bg-surface">{tr("คัดลอกพร้อมหัวคอลัมน์", "Copy with headers", "含表头复制")}</button>
            {selStats.cols < visible.length ? <button onClick={copyRows} className="h-7 px-2.5 rounded-lg border border-line bg-surface">{tr("คัดลอกทั้งแถว", "Copy whole rows", "复制整行")}</button> : null}
            <button onClick={() => copyColumns(true)} className="h-7 px-2.5 rounded-lg border border-line bg-surface" title={tr("ทุกแถวตามตัวกรอง ไม่ใช่แค่หน้านี้", "All filtered rows, not just this page", "所有筛选行")}>{tr(`คัดลอกคอลัมน์นี้ทั้งหมด (${formatInt(filtered.length)} แถว)`, `Copy column(s) — all ${filtered.length} rows`, "复制整列")}</button>
            {fillable && box && box.r1 > box.r0 ? <button onClick={() => { const b = { ...box }; setSel({ r0: b.r0, c0: b.c0, r1: b.r0, c1: b.c1 }); setTimeout(() => doFill(b.r1), 0); }} className="h-7 px-2.5 rounded-lg border border-line bg-surface inline-flex items-center gap-1"><ArrowDownToLine size={12} />{tr("เติมลง", "Fill down", "向下填充")} <span className="opacity-60">⌘D</span></button> : null}
            <button onClick={() => setSel(null)} className="h-7 w-7 grid place-items-center rounded-lg text-muted hover:text-ink" aria-label="clear"><X size={13} /></button>
          </span>
        </div>
      ) : null}

      {/* แบ่งหน้า: จำนวนแถว (รวม "ทั้งหมด") หรือ หน้าละวัน/เดือน */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-t border-line text-xs">
        <span className="inline-flex rounded-lg border border-line p-0.5">
          {([["rows", tr("ตามจำนวนแถว", "By rows", "按行数")], ["day", tr("หน้าละวัน", "Per day", "每页一天")], ["month", tr("หน้าละเดือน", "Per month", "每页一月")]] as const).map(([k, l]) => (
            <button key={k} onClick={() => { setPaging(k); setPage(0); }} className={`h-6 px-2 rounded-md ${paging === k ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}>{l}</button>
          ))}
        </span>
        {paging === "rows" ? (
          <select value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(0); }} className="h-7 rounded-lg border border-line bg-surface px-1">
            {[50, 100, 200, 500, 1000, 0].map((n) => <option key={n} value={n}>{n ? `${formatInt(n)} ${tr("แถว/หน้า", "/page", "行/页")}` : tr("ทั้งหมดในหน้าเดียว", "All on one page", "全部一页")}</option>)}
          </select>
        ) : (
          <select value={cur} onChange={(e) => setPage(Number(e.target.value))} className="h-7 rounded-lg border border-line bg-surface px-1 max-w-[220px]">
            {groups.map((g, gi) => <option key={g} value={gi}>{groupLabel(g)}</option>)}
          </select>
        )}
        <span className="text-muted tnum">
          {paging === "rows"
            ? <>{formatInt(filtered.length ? firstIdx + 1 : 0)}–{formatInt(firstIdx + shown.length)} {tr("จาก", "of", "/")} {formatInt(filtered.length)} {tr("แถว", "rows", "行")}</>
            : <>{groups[cur] ? groupLabel(groups[cur]) : "—"} · {formatInt(shown.length)} {tr("แถว", "rows", "行")} · {tr("หน้า", "page", "页")} {cur + 1}/{pages}</>}
          {paging === "rows" && !per && filtered.length > 3000 ? <span className="text-warn ml-2">{tr("แถวเยอะ อาจเลื่อนช้า", "Many rows — may be slow", "行数多可能较慢")}</span> : null}
        </span>
        {flash ? <span className="text-ok inline-flex items-center gap-1"><Check size={12} />{flash}</span> : null}
        <span className="ml-auto flex items-center gap-1">
          <button disabled={cur === 0} onClick={() => setPage(0)} className="h-7 px-2 rounded-lg border border-line disabled:opacity-40">«</button>
          <button disabled={cur === 0} onClick={() => setPage(cur - 1)} className="h-7 w-7 grid place-items-center rounded-lg border border-line disabled:opacity-40"><ChevronLeft size={13} /></button>
          <span className="tnum px-1.5">{cur + 1} / {pages}</span>
          <button disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="h-7 w-7 grid place-items-center rounded-lg border border-line disabled:opacity-40"><ChevronRight size={13} /></button>
          <button disabled={cur >= pages - 1} onClick={() => setPage(pages - 1)} className="h-7 px-2 rounded-lg border border-line disabled:opacity-40">»</button>
        </span>
      </div>

      {fieldEdit ? <FieldEditor rect={fieldEdit.rect} field={fieldEdit.field} onClose={() => setFieldEdit(null)}
        onSave={async (f) => { if (fieldEdit.field) await cf.updateField(fieldEdit.field.id, { name: f.name, options: f.options }); else await cf.createField(f); }}
        onDelete={fieldEdit.field ? async () => { await cf.deleteField(fieldEdit.field!.id); } : undefined} /> : null}
      {cf.error ? <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] rounded-xl bg-danger text-white text-xs px-4 py-2.5 shadow-pop flex items-center gap-2">{tr("บันทึกไม่สำเร็จ", "Save failed", "保存失败")}: {cf.error}<button onClick={() => cf.setError("")} className="opacity-80 hover:opacity-100"><X size={13} /></button></div> : null}
      {menu ? <ColumnFilterMenu col={cols.find((c) => c.id === menu.id)!} rect={menu.rect} rows={rows} value={filters[menu.id]} onClose={() => setMenu(null)}
        frozenUpTo={pins.includes(menu.id)} onFreeze={() => { togglePin(menu.id); setMenu(null); }}
        onCopyColumn={() => { const c = cols.find((x) => x.id === menu.id); if (c) void copyText(toTsv(filtered, [c], true), tr(`คัดลอกคอลัมน์ ${c.label()} ทั้ง ${formatInt(filtered.length)} แถว`, `Copied column (${filtered.length} rows)`, "已复制整列")); setMenu(null); }}
        onApply={(f) => { setF(menu.id, f); setMenu(null); }} onSort={(dir) => { setSort({ id: menu.id, dir }); setMenu(null); }} /> : null}
      {ctx && box && shown[ctx.ri] && visible[ctx.ci] ? (
        <CellMenu x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} items={(() => {
          const r = shown[ctx.ri], c = visible[ctx.ci], v = cellText(c, r), multi = box.r1 > box.r0 || box.c1 > box.c0;
          const nR = box.r1 - box.r0 + 1, nC = box.c1 - box.c0 + 1, short = v.length > 24 ? `${v.slice(0, 24)}…` : v;
          const go = (f: () => void) => () => { f(); setCtx(null); };
          return [
            { icon: <Copy size={13} />, label: multi ? tr(`คัดลอก ${nR} × ${nC}`, `Copy ${nR} × ${nC}`, `复制 ${nR}×${nC}`) : tr("คัดลอก", "Copy", "复制"), kbd: "⌘C", run: go(() => copySel()) },
            { icon: <Copy size={13} />, label: tr("คัดลอกพร้อมหัวคอลัมน์", "Copy with headers", "含表头复制"), run: go(() => copySel(true)) },
            ...(multi ? [] : [{ icon: <Copy size={13} />, label: tr(`คัดลอกค่า “${short || "—"}”`, `Copy value “${short}”`, "复制值"), run: go(() => void copyText(v, tr("คัดลอกค่าแล้ว", "Value copied", "已复制"))) }]),
            { icon: <Rows3 size={13} />, label: tr(`คัดลอกทั้งแถว (${nR} แถว)`, `Copy whole rows (${nR})`, "复制整行"), run: go(copyRows) },
            { icon: <Columns3 size={13} />, label: tr(`คัดลอกคอลัมน์ทั้งหมด (${formatInt(filtered.length)} แถว)`, `Copy column(s) — all ${filtered.length} rows`, "复制整列"), run: go(() => copyColumns(true)) },
            { sep: true },
            ...(v && v !== "—" ? [{ icon: <Filter size={13} />, label: tr(`กรองเฉพาะ “${short}”`, `Filter to “${short}”`, `筛选 “${short}”`), run: go(() => filterBy(c, r)) }] : []),
            ...(filters[c.id] ? [{ icon: <X size={13} />, label: tr(`ล้างตัวกรอง “${c.label()}”`, `Clear filter “${c.label()}”`, "清除筛选"), run: go(() => setF(c.id, null)) }] : []),
            { icon: <ArrowUp size={13} />, label: tr(`เรียง ${c.label()} น้อย → มาก`, `Sort ${c.label()} ascending`, "升序"), run: go(() => setSort({ id: c.id, dir: 1 })) },
            { icon: <ArrowDown size={13} />, label: tr(`เรียง ${c.label()} มาก → น้อย`, `Sort ${c.label()} descending`, "降序"), run: go(() => setSort({ id: c.id, dir: -1 })) },
            { sep: true },
            ...(canTrace && !readOnly ? [{ icon: <ExternalLink size={13} />, label: tr(`เปิดบิล ${r.o.order_no}`, `Open bill ${r.o.order_no}`, "打开单据"), run: go(() => setOpenBill(r.o)) }] : []),
            ...(!readOnly ? [{ icon: <Link2 size={13} />, label: tr("คัดลอกลิงก์บิลนี้", "Copy link to this bill", "复制单据链接"), run: go(() => void copyLink(r.o)) }] : []),
            { icon: <FileDown size={13} />, label: tr(`ส่งออก Excel เฉพาะที่เลือก (${nR} × ${nC})`, `Export selection to Excel`, "导出选区"), run: go(exportSel) },
            ...(sheet.can && !readOnly ? [{ icon: <Sheet size={13} />, label: tr(`เปิดส่วนที่เลือกใน Excel ของแอป (${nR} × ${nC})`, `Open selection in app Excel (${nR} × ${nC})`, "在应用 Excel 中打开选区"), run: go(openSelInSheet) }] : []),
            ...(fillable && box.r1 > box.r0 ? [{ icon: <ArrowDownToLine size={13} />, label: tr("เติมลง", "Fill down", "向下填充"), kbd: "⌘D", run: go(() => { const b = { ...box }; setSel({ r0: b.r0, c0: b.c0, r1: b.r0, c1: b.c1 }); setTimeout(() => doFill(b.r1), 0); }) }] : []),
            { icon: <Rows3 size={13} />, label: tr("เลือกทั้งหมดในหน้านี้", "Select all on page", "全选"), kbd: "⌘A", run: go(() => setSel({ r0: 0, c0: 0, r1: shown.length - 1, c1: visible.length - 1 })) },
            { icon: <X size={13} />, label: tr("ล้างการเลือก", "Clear selection", "取消选择"), kbd: "Esc", run: go(() => setSel(null)) },
          ];
        })()} />
      ) : null}
      {openBill && openBill.source !== "lark" && !(openBill as Order & PendingMark).pending_sale_id ? <OrderTraceDrawer key={openBill.id} clientUuid={openBill.client_uuid} orderNo={openBill.order_no} onClose={() => setOpenBill(null)} /> : null}
      {openBill && openBill.source === "lark" ? <LarkBillDrawer order={openBill} onClose={() => setOpenBill(null)} /> : null}
    </div>
  );
}

// ── เมนูกรองรายคอลัมน์ (แบบชีท) ──
function ColumnFilterMenu({ col, rect, rows, value, onClose, onApply, onSort, frozenUpTo, onFreeze, onCopyColumn }: {
  col: Col; rect: DOMRect; rows: Row[]; value?: ColFilter; onClose: () => void; onApply: (f: ColFilter | null) => void; onSort: (dir: 1 | -1) => void;
  frozenUpTo?: boolean; onFreeze?: (on: boolean) => void; onCopyColumn?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(value?.text ?? ""), [q, setQ] = useState("");
  const [min, setMin] = useState(value?.min != null ? String(value.min) : ""), [max, setMax] = useState(value?.max != null ? String(value.max) : "");
  const [from, setFrom] = useState(value?.from ?? ""), [to, setTo] = useState(value?.to ?? "");
  const distinct = useMemo(() => {
    if (col.kind !== "enum" && col.kind !== "text") return [];
    const m = new Map<string, number>();
    for (const r of rows) { const v = String(col.get(r) ?? ""); m.set(v, (m.get(v) ?? 0) + 1); }
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 500);
  }, [col, rows]);
  const [picked, setPicked] = useState<Set<string>>(new Set(value?.values ?? []));
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [onClose]);
  const left = Math.min(Math.max(8, rect.left - 120), window.innerWidth - 288);
  const numeric = col.kind === "num" || col.kind === "money";
  const showList = col.kind === "enum" || (col.kind === "text" && distinct.length <= 300);
  const list = distinct.filter(([v]) => !q || v.toLowerCase().includes(q.toLowerCase()));
  function apply() {
    const f: ColFilter = {};
    if (text.trim()) f.text = text.trim();
    if (picked.size) f.values = [...picked];
    if (min !== "") f.min = Number(min);
    if (max !== "") f.max = Number(max);
    if (from) f.from = from;
    if (to) f.to = to;
    onApply(Object.keys(f).length ? f : null);
  }
  return createPortal(
    <div ref={box} style={{ top: rect.bottom + 6, left }} className="fixed z-[80] w-72 bg-surface border border-line rounded-xl shadow-pop p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between"><b className="text-[13px]">{col.label()}</b><button onClick={onClose} className="text-muted hover:text-ink"><X size={14} /></button></div>
      <div className="flex gap-1.5">
        <button onClick={() => onSort(1)} className="flex-1 h-8 rounded-lg border border-line inline-flex items-center justify-center gap-1 hover:bg-surface2"><ArrowUp size={12} />{numeric ? tr("น้อย → มาก", "Low → High", "小→大") : "A → Z"}</button>
        <button onClick={() => onSort(-1)} className="flex-1 h-8 rounded-lg border border-line inline-flex items-center justify-center gap-1 hover:bg-surface2"><ArrowDown size={12} />{numeric ? tr("มาก → น้อย", "High → Low", "大→小") : "Z → A"}</button>
      </div>
      {onCopyColumn ? (
        <button onClick={onCopyColumn} className="w-full h-8 mb-1.5 rounded-lg border border-line inline-flex items-center justify-center gap-1.5 hover:bg-surface2"><Copy size={12} />{tr("คัดลอกทั้งคอลัมน์ (ทุกแถวตามตัวกรอง)", "Copy entire column", "复制整列")}</button>
      ) : null}
      {onFreeze ? (
        <button onClick={() => onFreeze(!frozenUpTo)} className="w-full h-8 rounded-lg border border-line inline-flex items-center justify-center gap-1.5 hover:bg-surface2">
          {frozenUpTo ? <><PinOff size={12} />{tr("เลิกตรึงคอลัมน์นี้", "Unfreeze this column", "取消冻结此列")}</> : <><Pin size={12} />{tr("ตรึงคอลัมน์นี้ (ไม่เลื่อน)", "Freeze this column", "冻结此列")}</>}
        </button>
      ) : null}
      {numeric ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1"><span className="text-muted">{tr("ตั้งแต่", "Min", "最小")}</span><input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.-]/g, ""))} className="w-full h-8 px-2 rounded-lg border border-line bg-surface tnum" /></label>
          <label className="space-y-1"><span className="text-muted">{tr("ถึง", "Max", "最大")}</span><input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.-]/g, ""))} className="w-full h-8 px-2 rounded-lg border border-line bg-surface tnum" /></label>
        </div>
      ) : col.kind === "date" ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1"><span className="text-muted">{tr("ตั้งแต่", "From", "从")}</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full h-8 px-1.5 rounded-lg border border-line bg-surface" /></label>
          <label className="space-y-1"><span className="text-muted">{tr("ถึง", "To", "到")}</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full h-8 px-1.5 rounded-lg border border-line bg-surface" /></label>
        </div>
      ) : (
        <>
          {col.kind === "text" ? <label className="block space-y-1"><span className="text-muted">{tr("มีคำว่า", "Contains", "包含")}</span><input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") apply(); }} className="w-full h-8 px-2 rounded-lg border border-line bg-surface" /></label> : null}
          {showList ? (
            <div className="space-y-1.5">
              <div className="relative"><Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาค่า", "Search values", "搜索值")} className="w-full h-8 pl-7 pr-2 rounded-lg border border-line bg-surface" /></div>
              <div className="flex justify-between text-[11px] text-muted"><button onClick={() => setPicked(new Set(list.map(([v]) => v)))} className="hover:text-brand">{tr("เลือกทั้งหมด", "Select all", "全选")}</button><button onClick={() => setPicked(new Set())} className="hover:text-brand">{tr("ล้าง", "Clear", "清除")}</button></div>
              <div className="max-h-52 overflow-auto rounded-lg border border-line divide-y divide-line/60" translate="no">
                {list.map(([v, n]) => (
                  <label key={v} className="flex items-center gap-2 px-2 py-1.5 hover:bg-surface2 cursor-pointer">
                    <input type="checkbox" checked={picked.has(v)} onChange={(e) => { const s = new Set(picked); if (e.target.checked) s.add(v); else s.delete(v); setPicked(s); }} className="accent-[rgb(var(--c-brand))]" />
                    <span className="flex-1 min-w-0 truncate">{v ? (col.chip ? col.chip(v) : v) : <span className="text-muted">({tr("ว่าง", "blank", "空")})</span>}</span><span className="text-muted tnum">{formatInt(n)}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
      <div className="flex justify-between gap-2 pt-1">
        <button onClick={() => onApply(null)} className="h-8 px-3 rounded-lg border border-line text-muted hover:text-ink">{tr("ล้าง", "Clear", "清除")}</button>
        <button onClick={apply} className="h-8 px-4 rounded-lg bg-brand text-brandInk font-medium">{tr("ใช้ตัวกรอง", "Apply", "应用")}</button>
      </div>
    </div>,
    document.body,
  );
}

/** ป้ายแหล่งข้อมูล: POS = ขายในระบบนี้ · Lark = ระบบเดิม (ดึงจาก Dataverse) */
export function SourceTag({ source }: { source: "pos" | "lark" }) {
  return source === "lark"
    ? <span title={tr("ข้อมูลจากระบบเดิม (Lark) ผ่าน Dataverse", "From the legacy system (Lark) via Dataverse", "来自旧系统 (Lark)")} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10px] font-semibold tracking-wide border border-[#C9B37E] text-[#7A5E22] bg-[#FBF6EA] dark:bg-[#2C2619] dark:text-[#E2C98F] dark:border-[#6B5A30]" translate="no">Lark</span>
    : <span title={tr("ขายในระบบ SHD POS", "Sold in SHD POS", "在 SHD POS 销售")} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10px] font-semibold tracking-wide border border-line text-ink bg-surface2" translate="no">POS</span>;
}

/** บิลจากระบบเดิม — ไม่มีที่มาในระบบนี้ แสดงรายการตามที่ดึงมา */
type MenuItem = { sep: true } | { icon: React.ReactNode; label: string; kbd?: string; run: () => void };
/** เมนูคลิกขวาของตาราง — วางตามตำแหน่งเมาส์ ไม่ล้นจอ · ปิดเมื่อคลิกที่อื่น/Esc/เลื่อน */
function CellMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    setPos({ left: Math.max(8, Math.min(x, vw - w - 8)), top: Math.max(8, y + h > vh - 8 ? y - h : y) });
  }, [x, y]);
  const clean = items.filter((it, i, a) => !("sep" in it) || (i > 0 && i < a.length - 1 && !("sep" in a[i - 1])));
  return createPortal(
    <div className="fixed inset-0 z-[95]" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      <div ref={ref} role="menu" onMouseDown={(e) => e.stopPropagation()} style={pos}
        className="fixed min-w-[240px] max-w-[340px] rounded-xl border border-line bg-surface shadow-pop p-1 text-[12.5px] animate-pop">
        {clean.map((it, i) => "sep" in it ? <div key={i} className="my-1 h-px bg-line" /> : (
          <button key={i} role="menuitem" onClick={it.run} className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-surface2 text-left">
            <span className="text-muted">{it.icon}</span><span className="flex-1 truncate">{it.label}</span>{it.kbd ? <span className="text-[10.5px] text-muted">{it.kbd}</span> : null}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
