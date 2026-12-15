"use client";
// =====================================================================
// กระดาษใบเสร็จ (บนจอ) ตามแม่แบบรายแบรนด์ — ใช้ร่วม: ตัวอย่างในหน้าตั้งค่า + ใบเสร็จหลังขายที่หน้าร้าน
//   สลิปเครื่องพิมพ์ใช้แม่แบบเดียวกันใน lib/printing/receipt.ts (ให้หน้าตาสองที่ตรงกัน)
// =====================================================================
import { QRCodeSVG } from "qrcode.react";
import { formatTHB } from "@/lib/money";
import { bahtText, type ReceiptTemplate } from "@/lib/receipt-template";
import { PAYMENT_LABEL } from "@/lib/printing/receipt";
import type { Order } from "@/lib/types";

export type PaperOrder = Pick<Order, "order_no" | "created_at" | "customer_name" | "subtotal" | "discount_total" | "vat_amount" | "grand_total" | "paid_total" | "change_amount"> & {
  items: Pick<Order["items"][number], "name" | "qty" | "unit_price" | "line_total" | "sku" | "serials" | "discount_amount" | "is_gift">[];
  payments: Pick<Order["payments"][number], "method" | "amount" | "card_last4" | "approval_code" | "installment_months">[];
};

const LOGO_H = { s: "h-8", m: "h-12", l: "h-16" } as const;
const Row = ({ l, r, strong }: { l: React.ReactNode; r: React.ReactNode; strong?: boolean }) => (
  <div className={`flex justify-between gap-2 ${strong ? "font-semibold" : ""}`}><span className={strong ? "" : "text-neutral-500"}>{l}</span><span className="tnum text-right">{r}</span></div>
);
const Dash = () => <div className="border-t border-dashed border-neutral-300 my-2.5" />;

export function ReceiptPaper({ tpl, logoUrl, order, branch, cashier, salesperson, points, qrValue, id }: {
  tpl: ReceiptTemplate;
  logoUrl?: string | null;
  order: PaperOrder;
  branch?: { name?: string | null; name_th?: string | null; address?: string | null; phone?: string | null; tax_branch_no?: string | null } | null;
  cashier?: string | null;
  salesperson?: string | null;
  points?: number;
  qrValue?: string | null;
  id?: string;
}) {
  const dt = new Date(order.created_at);
  const small = tpl.font_scale === "s";
  const base = order.grand_total - order.vat_amount;
  return (
    <div id={id} className={`mx-auto w-full max-w-[320px] bg-white text-[#1d1d24] rounded-xl shadow-sm px-5 py-5 leading-relaxed ${small ? "text-[11px]" : "text-[12px]"}`}>
      {/* หัว */}
      <div className="text-center">
        {tpl.show_logo && logoUrl ? <img src={logoUrl} alt="" className={`${LOGO_H[tpl.logo_size]} max-w-[70%] mx-auto object-contain mb-2`} /> : null}
        {tpl.company_name ? <div className="font-bold text-[13px]">{tpl.company_name}</div> : null}
        {tpl.company_name_en ? <div className="text-[10px] tracking-wide text-neutral-500">{tpl.company_name_en}</div> : null}
        {tpl.show_branch_name && branch ? <div>{branch.name_th || branch.name}</div> : null}
        {tpl.show_branch_address && branch?.address ? <div className="text-[11px] text-neutral-500">{branch.address}</div> : tpl.company_address ? <div className="text-[11px] text-neutral-500">{tpl.company_address}</div> : null}
        {tpl.tax_id ? <div className="text-[11px] text-neutral-500">เลขประจำตัวผู้เสียภาษี {tpl.tax_id}{branch?.tax_branch_no ? ` · สาขาที่ ${branch.tax_branch_no}` : ""}</div> : null}
        {tpl.show_branch_phone && branch?.phone ? <div className="text-[11px] text-neutral-500">โทร. {branch.phone}</div> : tpl.company_phone ? <div className="text-[11px] text-neutral-500">โทร. {tpl.company_phone}</div> : null}
        {tpl.header_lines.map((l, i) => <div key={i} className="text-[11px] text-neutral-500">{l}</div>)}
        {tpl.title ? <div className="mt-2 font-bold text-[12px]">{tpl.title}</div> : null}
      </div>
      <Dash />
      <div className="text-[11px] space-y-0.5">
        <Row l="เลขที่" r={<span className="font-mono font-semibold">{order.order_no}</span>} />
        <Row l="วันที่" r={dt.toLocaleString("th-TH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })} />
        {tpl.show_cashier && cashier ? <Row l="แคชเชียร์" r={cashier} /> : null}
        {tpl.show_salesperson && salesperson ? <Row l="พนักงานขาย" r={salesperson} /> : null}
        {tpl.show_customer && order.customer_name ? <Row l="ลูกค้า" r={order.customer_name} /> : null}
      </div>
      <Dash />
      {/* รายการ */}
      <div className="space-y-1.5">
        {order.items.map((it, i) => (
          <div key={i}>
            <div className="flex justify-between gap-2">
              <span className="flex-1">{it.name}{it.is_gift ? <span className="ml-1 text-[9px] font-bold px-1 rounded bg-neutral-900 text-white">ของแถม</span> : null}</span>
              <span className="tnum font-semibold shrink-0">{formatTHB(it.line_total, false)}</span>
            </div>
            {tpl.show_unit_price || (tpl.show_sku && it.sku) ? (
              <div className="text-[10px] text-neutral-400">{tpl.show_unit_price ? `${it.qty} × ${formatTHB(it.unit_price, false)}` : `× ${it.qty}`}{tpl.show_sku && it.sku ? ` · ${it.sku}` : ""}</div>
            ) : null}
            {tpl.show_line_discount && it.discount_amount > 0 ? <div className="text-[10px] text-neutral-400 flex justify-between"><span>ส่วนลด</span><span className="tnum">-{formatTHB(it.discount_amount, false)}</span></div> : null}
            {tpl.show_serials && it.serials?.length ? <div className="text-[10px] text-neutral-400 font-mono">SN: {it.serials.join(", ")}</div> : null}
          </div>
        ))}
      </div>
      <Dash />
      <div className="space-y-1 text-[11px]">
        <Row l="รวมก่อนส่วนลด" r={formatTHB(order.subtotal, false)} />
        {order.discount_total > 0 ? <Row l="ส่วนลดรวม" r={`-${formatTHB(order.discount_total, false)}`} /> : null}
        {tpl.show_vat_breakdown ? <><Row l="มูลค่าก่อน VAT" r={formatTHB(base, false)} /><Row l="ภาษีมูลค่าเพิ่ม 7%" r={formatTHB(order.vat_amount, false)} /></> : null}
        <div className="flex justify-between items-baseline pt-1 border-t border-neutral-200 mt-1">
          <span className="font-bold text-[13px]">ยอดสุทธิ</span>
          <span className="tnum font-bold text-[16px]">{formatTHB(order.grand_total, false)}</span>
        </div>
        {tpl.show_amount_words ? <div className="text-center text-[10.5px] text-neutral-600 bg-neutral-50 rounded-md py-1 mt-1">({bahtText(order.grand_total)})</div> : null}
        {!tpl.show_vat_breakdown ? <div className="text-[10px] text-neutral-400 text-right">ราคารวมภาษีมูลค่าเพิ่มแล้ว</div> : null}
      </div>
      <Dash />
      <div className="space-y-0.5 text-[11px]">
        {order.payments.map((p, i) => (
          <div key={i}>
            <Row l={`${PAYMENT_LABEL[p.method] ?? p.method}${tpl.show_payment_detail && p.card_last4 ? ` ****${p.card_last4}` : ""}`} r={formatTHB(p.amount, false)} />
            {tpl.show_payment_detail && p.approval_code ? <div className="text-[10px] text-neutral-400 pl-2">เลขอนุมัติ {p.approval_code}</div> : null}
            {tpl.show_payment_detail && p.installment_months ? <div className="text-[10px] text-neutral-400 pl-2">ผ่อน {p.installment_months} งวด</div> : null}
          </div>
        ))}
        {order.change_amount > 0 ? <Row strong l="เงินทอน" r={formatTHB(order.change_amount, false)} /> : null}
      </div>
      {tpl.show_points && points && points > 0 ? <div className="mt-2 text-center text-[11px] text-neutral-500">ได้รับ {points} แต้ม</div> : null}
      {/* ท้าย */}
      {tpl.footer_title || tpl.footer_lines.length ? (
        <>
          <Dash />
          {tpl.footer_title ? <div className="font-semibold text-[11px] mb-0.5">{tpl.footer_title}</div> : null}
          <div className="space-y-0.5">{tpl.footer_lines.map((l, i) => <div key={i} className="text-[10.5px] text-neutral-600">{l}</div>)}</div>
        </>
      ) : null}
      <Dash />
      {tpl.thank_you ? <div className="text-center text-[12px] font-semibold">{tpl.thank_you}</div> : null}
      {tpl.show_qr && qrValue ? (
        <div className="mt-3 flex flex-col items-center gap-1">
          <QRCodeSVG value={qrValue} size={96} level="M" marginSize={0} />
          {tpl.qr_caption ? <div className="text-[10px] text-neutral-500 text-center">{tpl.qr_caption}</div> : null}
        </div>
      ) : null}
      <div className="mt-2 text-center text-[10px] font-mono text-neutral-400">{order.order_no}</div>
    </div>
  );
}
