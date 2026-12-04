"use client";
// รายละเอียดบิล (เปิดจากเลขบิลในหน้าสต๊อก/ทะเบียน SN): หัวบิล · รายการ + SN · การชำระ · ยอด
// ลิงก์ต่อ: ดูในหน้ายอดขาย (/admin/sales?tab=bills&q=เลขบิล) · ที่มาของบิล (OrderTraceDrawer) · กด SN = เส้นทางรายชิ้น
import { useEffect, useState } from "react";
import { Loader2, Receipt, ExternalLink, GitBranch, Gift, ScanLine } from "lucide-react";
import { Drawer } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { paymentLabel, channelLabel } from "@/lib/finance";
import { OrderTraceDrawer } from "@/components/order-trace";

type Bill = {
  order: { order_no: string; status: string; channel: string; created_at: string; branch: string; cashier: string; salesperson: string; customer: string; customer_phone: string; subtotal: number; discount: number; vat: number; total: number; paid: number; change: number; cost: number | null; profit: number | null; note: string | null; reference_no: string | null; voided_at: string | null; void_reason: string | null; coupons: string[] };
  items: { product_id: string | null; sku: string; name: string; qty: number; unit_price: number; discount: number; total: number; returned: number; gift: boolean; gift_of: string | null; cost: number | null; profit: number | null; serials: string[] }[];
  payments: { method: string; amount: number; detail: string }[];
};

export function BillDrawer({ orderNo, onClose, onSerial }: { orderNo: string; onClose: () => void; onSerial?: (sn: string) => void }) {
  const { L, locale } = useI18n();
  const [d, setD] = useState<Bill | null>(null), [err, setErr] = useState(""), [trace, setTrace] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetch(`/api/admin/stock-report?kind=bill&no=${encodeURIComponent(orderNo)}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!alive) return; if (!r.ok) setErr(j.error ?? "error"); else setD(j); }).catch((e) => alive && setErr(String(e)));
    return () => { alive = false; };
  }, [orderNo]);
  const o = d?.order;
  const stLabel = (s: string) => ({ completed: L("สำเร็จ", "Completed", "已完成"), paid: L("ชำระแล้ว", "Paid", "已付款"), voided: L("ยกเลิกแล้ว", "Voided", "已作废"), refunded: L("คืนเงินแล้ว", "Refunded", "已退款"), partially_refunded: L("คืนบางส่วน", "Partly refunded", "部分退款"), held: L("พักบิล", "Held", "挂单") }[s] ?? s);
  const tone = (s: string) => (s === "voided" || s === "refunded" ? "bg-danger/12 text-danger" : s === "partially_refunded" ? "bg-warn/15 text-warn" : "bg-ok/12 text-ok");
  const when = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  const kv = (k: string, v: React.ReactNode) => v ? <div><p className="text-[11px] text-muted">{k}</p><p className="text-[13px] font-medium">{v}</p></div> : null;
  const loc = locale as "th" | "en" | "zh";
  return (
    <>
      <Drawer open onClose={onClose} width="lg"
        title={<span className="inline-flex items-center gap-2"><Receipt size={17} className="text-brand" />{L("บิล", "Bill", "账单")} <span className="font-mono" translate="no">{orderNo}</span></span>}
        subtitle={o ? `${o.branch} · ${when(o.created_at)}` : undefined}>
        <div className="p-5 space-y-4">
          {err ? <p className="rounded-xl bg-danger/8 text-danger text-sm px-4 py-3">{err}</p> : null}
          {!d && !err ? <div className="py-16 grid place-items-center text-muted"><Loader2 className="animate-spin" size={20} /></div> : null}
          {o ? <>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-[12px] font-semibold ${tone(o.status)}`}>{stLabel(o.status)}</span>
              <span className="text-[22px] font-bold tnum ml-1">{formatTHB(o.total)}</span>
              <span className="ml-auto flex flex-wrap gap-1.5">
                <a href={`/admin/sales?tab=bills&q=${encodeURIComponent(o.order_no)}&day=${new Date(o.created_at).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" })}`} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] inline-flex items-center gap-1.5"><ExternalLink size={13} />{L("ดูในหน้ายอดขาย", "Open in Sales", "在销售页查看")}</a>
                <button onClick={() => setTrace(true)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><GitBranch size={13} />{L("ที่มาของบิล (JST/ชำระ/สต๊อก)", "Bill trace", "账单来源")}</button>
              </span>
            </div>
            {o.voided_at ? <p className="rounded-xl bg-danger/8 text-danger text-[12.5px] px-3 py-2">{L("ยกเลิกเมื่อ", "Voided", "作废于")} {when(o.voided_at)}{o.void_reason ? ` — ${o.void_reason}` : ""}</p> : null}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-2xl border border-line bg-surface p-4">
              {kv(L("สาขา", "Branch", "门店"), o.branch)}
              {kv(L("วันเวลาขาย", "Sold at", "销售时间"), when(o.created_at))}
              {kv(L("ช่องทาง", "Channel", "渠道"), channelLabel(o.channel, loc))}
              {kv(L("พนักงานขาย", "Salesperson", "销售员"), o.salesperson || "—")}
              {kv(L("แคชเชียร์", "Cashier", "收银员"), o.cashier || "—")}
              {kv(L("ลูกค้า", "Customer", "客户"), o.customer ? `${o.customer}${o.customer_phone ? ` · ${o.customer_phone}` : ""}` : L("ลูกค้าทั่วไป", "Walk-in", "散客"))}
              {kv(L("เลขอ้างอิง", "Reference", "参考号"), o.reference_no)}
              {kv(L("คูปอง", "Coupons", "优惠券"), o.coupons.join(", "))}
              {kv(L("หมายเหตุ", "Note", "备注"), o.note)}
            </div>
            <div className="rounded-2xl border border-line bg-surface overflow-auto">
              <table className="w-full min-w-[560px] text-[12.5px] border-separate border-spacing-0">
                <thead className="bg-brand text-white"><tr>{[L("สินค้า", "Item", "商品"), L("จำนวน", "Qty", "数量"), L("ราคา/ชิ้น", "Unit", "单价"), L("ส่วนลด", "Discount", "折扣"), L("รวม", "Total", "合计"), ...(o.profit != null ? [L("กำไร", "Profit", "利润")] : [])].map((h, i) => <th key={i} className={`px-3 py-2 text-[11.5px] font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                <tbody>{d!.items.map((it, i) => (
                  <tr key={i} className="align-top">
                    <td className="px-3 py-2 border-b border-line/60">
                      <p className="font-medium" translate="no">{it.gift ? <Gift size={12} className="inline mr-1 text-brand" /> : null}{it.name}</p>
                      <p className="text-[10.5px] font-mono text-muted">{it.sku}{it.gift && it.gift_of ? ` · ${L("ของแถมของ", "gift with", "赠品于")} ${it.gift_of}` : ""}{it.returned ? <span className="ml-1.5 font-sans text-danger">{L(`คืนแล้ว ${it.returned}`, `${it.returned} returned`, `已退 ${it.returned}`)}</span> : null}</p>
                      {it.serials.length ? <p className="mt-1 flex flex-wrap gap-1">{it.serials.map((sn) => <button key={sn} onClick={() => onSerial?.(sn)} disabled={!onSerial} className="px-1.5 py-0.5 rounded-md bg-brand/10 text-brand font-mono text-[11px] inline-flex items-center gap-1 hover:underline disabled:no-underline"><ScanLine size={10} />{sn}</button>)}</p> : null}
                    </td>
                    <td className="px-3 py-2 border-b border-line/60 text-right tnum">{formatInt(it.qty)}</td>
                    <td className="px-3 py-2 border-b border-line/60 text-right tnum">{formatTHB(it.unit_price)}</td>
                    <td className="px-3 py-2 border-b border-line/60 text-right tnum text-muted">{it.discount ? `−${formatTHB(it.discount)}` : "—"}</td>
                    <td className="px-3 py-2 border-b border-line/60 text-right tnum font-semibold">{formatTHB(it.total)}</td>
                    {o.profit != null ? <td className="px-3 py-2 border-b border-line/60 text-right tnum">{it.profit != null ? formatTHB(it.profit) : "—"}</td> : null}
                  </tr>))}</tbody>
              </table>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-line bg-surface p-4 space-y-1.5">
                <p className="text-[12px] font-semibold text-muted">{L("การชำระเงิน", "Payments", "付款")}</p>
                {d!.payments.length ? d!.payments.map((p, i) => <div key={i} className="flex justify-between gap-3 text-[12.5px]"><span>{paymentLabel(p.method, loc)}{p.detail ? <span className="text-muted text-[11px]"> · {p.detail}</span> : null}</span><b className="tnum">{formatTHB(p.amount)}</b></div>) : <p className="text-[12px] text-muted">—</p>}
                {o.change ? <div className="flex justify-between text-[12px] text-muted"><span>{L("เงินทอน", "Change", "找零")}</span><span className="tnum">{formatTHB(o.change)}</span></div> : null}
              </div>
              <div className="rounded-2xl border border-line bg-surface p-4 space-y-1.5 text-[12.5px]">
                <div className="flex justify-between"><span className="text-muted">{L("ยอดก่อนส่วนลด", "Subtotal", "小计")}</span><span className="tnum">{formatTHB(o.subtotal)}</span></div>
                {o.discount ? <div className="flex justify-between"><span className="text-muted">{L("ส่วนลด", "Discount", "折扣")}</span><span className="tnum">−{formatTHB(o.discount)}</span></div> : null}
                <div className="flex justify-between"><span className="text-muted">{L("VAT (รวมในราคา)", "VAT (incl.)", "增值税")}</span><span className="tnum">{formatTHB(o.vat)}</span></div>
                <div className="flex justify-between text-[14px] font-bold border-t border-line pt-1.5"><span>{L("ยอดสุทธิ", "Total", "合计")}</span><span className="tnum">{formatTHB(o.total)}</span></div>
                {o.profit != null ? <div className="flex justify-between text-muted"><span>{L("ทุน / กำไรขั้นต้น", "Cost / gross profit", "成本/毛利")}</span><span className="tnum">{formatTHB(o.cost ?? 0)} / {formatTHB(o.profit)}</span></div> : null}
              </div>
            </div>
          </> : null}
        </div>
      </Drawer>
      {trace ? <OrderTraceDrawer orderNo={orderNo} onClose={() => setTrace(false)} /> : null}
    </>
  );
}
