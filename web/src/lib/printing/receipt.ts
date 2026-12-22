// =====================================================================
// สร้างสลิป (ใบกำกับภาษีอย่างย่อ) จากบิลขาย
// =====================================================================

import { EscPosBuilder, fit } from "./escpos";
import { formatTHB } from "../money";
import type { Branch, Employee, Order } from "../types";
import { bahtText, type ReceiptTemplate } from "../receipt-template";
import { cachedReceiptTemplate } from "../receipt-template-client";

export interface ReceiptContext {
  order: Order;
  branch?: Branch;
  cashier?: Employee;
  salesperson?: Employee;
  company: {
    name_th: string;
    tax_id: string;
    address?: string;
    phone?: string;
  };
  width?: number;
  copyLabel?: string;
  /** ข้อความประกาศท้ายสลิป */
  footerNote?: string;
  /** ลิงก์ใบเสร็จออนไลน์ (ลงลายเซ็น) — มี = พิมพ์ QR ให้ลูกค้าสแกนดูใบเสร็จ/ใบรับประกัน/ขอใบกำกับเต็มรูป */
  docUrl?: string | null;
  /** ใบรับเงินชั่วคราว (รายการขายก่อน/สินค้ารอผูก SKU) — ยังไม่ใช่ใบกำกับภาษี · ออกใบกำกับเมื่อปิดบิล */
  temporary?: boolean;
  /** แม่แบบใบเสร็จของแบรนด์ (0171) — ไม่ส่ง = ใช้ที่หน้าร้านโหลดไว้ของสาขานี้ (ถ้ามี) ไม่งั้นหน้าตาเดิม */
  template?: ReceiptTemplate | null;
  /** หมายเหตุใต้สินค้ารายบรรทัด (เช่น "รหัสสินค้ารอยืนยัน") */
  lineNote?: (index: number) => string | null | undefined;
}

export const PAYMENT_LABEL: Record<string, string> = {
  cash: "เงินสด",
  credit_card: "บัตรเครดิต",
  debit_card: "บัตรเดบิต",
  qr_promptpay: "QR พร้อมเพย์",
  bank_transfer: "โอนเงิน",
  edc: "EDC",
  gift_card: "บัตรของขวัญ",
  store_credit: "เครดิตร้าน",
  installment: "ผ่อนชำระ",
  online_marketplace: "มาร์เก็ตเพลส",
  other: "อื่นๆ",
};

export function buildReceipt(ctx: ReceiptContext): EscPosBuilder {
  const w = ctx.width ?? 48;
  const b = new EscPosBuilder(w);
  b.paper = ctx; // พิมพ์เป็นภาพตามแม่แบบเดียวกับหลังบ้าน — ข้อความด้านล่างเป็นทางสำรอง
  const o = ctx.order;
  const dt = new Date(o.created_at);
  const t = ctx.template ?? cachedReceiptTemplate(ctx.branch?.id);
  const show = (k: keyof ReceiptTemplate) => (t ? t[k] !== false : true);
  const companyName = t?.company_name || ctx.company.name_th;
  const taxId = t ? t.tax_id || ctx.company.tax_id : ctx.company.tax_id;
  const address = t?.show_branch_address && ctx.branch?.address ? ctx.branch.address : t?.company_address || ctx.company.address;
  const phone = t?.show_branch_phone && ctx.branch?.phone ? ctx.branch.phone : t?.company_phone || ctx.company.phone;

  b.align(t?.design?.slip_align === "left" ? "left" : "center").bold(true).double(true);
  b.line(fit(companyName, Math.floor(w / 2)));
  b.double(false).bold(false);
  if (t?.company_name_en) b.line(fit(t.company_name_en, w));
  if (ctx.branch && show("show_branch_name")) b.line(fit(ctx.branch.name_th || ctx.branch.name, w));
  if (address) b.line(fit(address, w));
  if (taxId) b.line(`เลขประจำตัวผู้เสียภาษี ${taxId}`);
  if (ctx.branch?.tax_branch_no) b.line(`สาขาที่ ${ctx.branch.tax_branch_no}`);
  if (phone) b.line(`โทร. ${phone}`);
  for (const l of t?.header_lines ?? []) b.line(fit(l, w));
  b.line();
  if (ctx.temporary) {
    b.bold(true).line("ใบรับเงิน (ชั่วคราว) / PAYMENT RECEIPT").bold(false);
    b.line(fit("ยังไม่ใช่ใบกำกับภาษี · ออกใบกำกับเมื่อปิดบิล", w));
  } else b.bold(true).line(fit(t?.title || "ใบกำกับภาษีอย่างย่อ / ABB TAX INVOICE", w)).bold(false);
  if (ctx.copyLabel) b.line(`*** ${ctx.copyLabel} ***`);
  b.divider("=");

  b.align("left");
  b.row(`เลขที่ ${o.order_no}`, dt.toLocaleDateString("th-TH"));
  b.row(
    show("show_cashier") ? `แคชเชียร์ ${ctx.cashier?.nickname ?? ctx.cashier?.first_name ?? "-"}` : "",
    dt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })
  );
  if (ctx.salesperson && show("show_salesperson")) b.line(`พนักงานขาย ${ctx.salesperson.nickname ?? ctx.salesperson.first_name}`);
  if (o.customer_name && show("show_customer")) b.line(`ลูกค้า ${fit(o.customer_name, w - 7)}`);
  b.divider();

  for (const [idx, it] of o.items.entries()) {
    b.line(fit(it.is_gift ? `${it.name} (ของแถม)` : it.name, w));
    const note = ctx.lineNote?.(idx);
    if (note) b.line(fit(`  * ${note}`, w));
    const qtyPart = show("show_unit_price") ? `  ${it.qty} x ${formatTHB(it.unit_price, false)}` : `  x ${it.qty}`;
    b.row(qtyPart, formatTHB(it.line_total, false));
    if (t?.show_sku && it.sku) b.line(fit(`  ${it.sku}`, w));
    if (it.discount_amount > 0 && show("show_line_discount")) b.row("  ส่วนลด", `-${formatTHB(it.discount_amount, false)}`);
    if (show("show_serials")) for (const sn of it.serials) b.line(`  SN: ${sn}`);
  }

  b.divider();
  b.row("รวมก่อนส่วนลด", formatTHB(o.subtotal, false));
  if (o.discount_total > 0) b.row("ส่วนลดรวม", `-${formatTHB(o.discount_total, false)}`);
  b.bold(true).double(true);
  b.row("สุทธิ", formatTHB(o.grand_total, false));
  b.double(false).bold(false);
  if (t?.show_amount_words) b.align("center").line(fit(`(${bahtText(o.grand_total)})`, w)).align("left");

  const base = o.grand_total - o.vat_amount;
  if (ctx.temporary || !show("show_vat_breakdown")) b.line("ราคารวมภาษีมูลค่าเพิ่มแล้ว");
  else {
    b.row("มูลค่าก่อน VAT", formatTHB(base, false));
    b.row("ภาษีมูลค่าเพิ่ม 7%", formatTHB(o.vat_amount, false));
  }
  b.divider();

  const detail = show("show_payment_detail");
  for (const p of o.payments) {
    const label = PAYMENT_LABEL[p.method] ?? p.method;
    const extra = detail && p.card_last4 ? ` ****${p.card_last4}` : "";
    b.row(`${label}${extra}`, formatTHB(p.amount, false));
    if (detail && p.approval_code) b.line(`  เลขอนุมัติ ${p.approval_code}`);
    if (detail && p.installment_months) b.line(`  ผ่อน ${p.installment_months} งวด`);
  }
  if (o.change_amount > 0) b.row("เงินทอน", formatTHB(o.change_amount, false));

  b.divider("=");
  if (t) {
    if (t.footer_title) b.bold(true).line(fit(t.footer_title, w)).bold(false);
    for (const l of t.footer_lines) b.line(fit(l, w));
    if (t.footer_title || t.footer_lines.length) b.divider();
    b.align("center");
    b.line(ctx.footerNote ?? t.thank_you);
  } else {
    b.align("center");
    b.line(ctx.footerNote ?? "ขอบคุณที่ใช้บริการ");
    b.line("กรุณาเก็บใบเสร็จไว้เป็นหลักฐานการรับประกัน");
  }
  b.line();
  if (ctx.docUrl && show("show_qr")) {
    if (t) { if (t.qr_caption) b.line(fit(t.qr_caption, w)); }
    else { b.line("สแกนดูใบเสร็จออนไลน์ · ใบรับประกัน"); b.line("ขอใบกำกับภาษีเต็มรูปได้ที่ลิงก์นี้"); }
    b.qr(ctx.docUrl, 5);
  }
  b.line(o.order_no);
  if (o.is_offline_origin) b.line("(บันทึกขณะออฟไลน์)");
  b.feed(3).cut();

  return b;
}
