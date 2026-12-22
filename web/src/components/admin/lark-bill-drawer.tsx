"use client";
// =====================================================================
// รายละเอียดบิลระบบเดิม (Lark ผ่าน Dataverse) — อ่านอย่างเดียว
//   สินค้า (รูป · คุณภาพราคา · ส่วนลดแฝงที่ประมาณ) · การชำระ (วิธี · ธนาคาร · เครื่อง EDC) · ลูกค้า
//   เอกสารแนบ (สลิป/ใบกำกับ/ใบเสร็จ/PO/ใบกำกับภาษี): เฉพาะผู้มีสิทธิ์ดูการเงิน · รูปขึ้นเองเมื่อเปิดบิล · ลิงก์ชั่วคราว ~15 นาที ไม่เก็บ · ถูกบันทึกทุกครั้ง
// =====================================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Image as ImageIcon, Loader2, Lock, ExternalLink, Info, RefreshCw } from "lucide-react";
import { Drawer } from "@/components/ui";
import { SkuImage } from "@/components/sku-image";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { tr } from "@/lib/i18n/tr";
import { formatTHB } from "@/lib/money";
import type { Order } from "@/lib/types";

type Doc = { doc_type: string; mime: string | null; size_bytes: number | null; url: string; expires_at: string | null };

export const pqLabel = (q: string | null | undefined) => (q ? ({
  discount_entered: tr("กรอกส่วนลดไว้", "Discount entered", "已录入折扣"), at_reference: tr("ราคาปกติ", "At list price", "标准价"),
  implied_discount: tr("ส่วนลดแฝงในราคา", "Discount implied in price", "价格含隐性折扣"), above_reference: tr("สูงกว่าราคาปกติ", "Above list price", "高于标准价"),
  zero_amount: tr("฿0 — ไม่ใช่การขาย", "฿0 — not a sale", "฿0 — 非销售"), returned: tr("รับคืน", "Returned", "退货"),
  mismatch: tr("ราคาไม่สอดคล้อง", "Price mismatch", "价格不一致"), unknown: tr("ไม่ทราบราคาอ้างอิง", "No reference price", "无参考价"),
} as Record<string, string>)[q] ?? q : null);
const pqTone = (q: string | null | undefined) => q === "implied_discount" || q === "mismatch" ? "bg-warn/12 text-warn" : q === "zero_amount" || q === "returned" ? "bg-surface2 text-muted" : q === "above_reference" ? "bg-ok/10 text-ok" : "bg-surface2 text-muted";
const docLabel = (t: string) => ({ transfer_slip: tr("สลิปโอน", "Transfer slip", "转账凭证"), invoice: tr("ใบแจ้งหนี้/ใบกำกับ", "Invoice", "发票"), receipt: tr("ใบเสร็จ", "Receipt", "收据"),
  po: "PO", tax_invoice: tr("ใบกำกับภาษี", "Tax invoice", "增值税发票") } as Record<string, string>)[t] ?? t;
const payName = (m: string) => ({ credit_card: tr("บัตรเครดิต", "Credit card", "信用卡"), debit_card: tr("บัตรเดบิต", "Debit card", "借记卡"), qr_promptpay: tr("QR พร้อมเพย์", "QR PromptPay", "二维码"),
  bank_transfer: tr("โอนเงิน", "Bank transfer", "转账"), online_payment: tr("ชำระออนไลน์", "Online payment", "在线支付"), cash: tr("เงินสด", "Cash", "现金"), unspecified: tr("ไม่ระบุ", "Unspecified", "未注明") } as Record<string, string>)[m] ?? m;

export function LarkBillDrawer({ order, branchName, onClose, actions }: { order: Order; branchName?: string; onClose: () => void; /** ปุ่มเพิ่มเติมบนสุด (เช่น เปิดในแท็บใหม่) */ actions?: React.ReactNode }) {
  const { employee } = useSession();
  const canDocs = can(employee, "finance.view");
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [view, setView] = useState<Doc | null>(null);
  const o = order as Order & { payment_bank?: string | null; order_source?: string | null };
  const implied = o.items.reduce((s, i) => s + (Number(i.implied_discount) || 0), 0);
  const seq = useRef(0);
  const loadDocs = useCallback(async () => {
    const n = ++seq.current;
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/admin/legacy-docs?bill=${encodeURIComponent(o.id)}`, { cache: "no-store" }); const j = await r.json();
      if (n !== seq.current) return;
      if (!r.ok) throw Error(j.error);
      setDocs(j.docs);
      if (j.failed) setErr(tr("โหลดเอกสารบางส่วนไม่สำเร็จ — กดโหลดใหม่อีกครั้ง", "Some documents failed to load — try reloading", "部分文件加载失败 — 请重新加载"));
    } catch (e) { if (n === seq.current) setErr(e instanceof Error ? e.message : String(e)); } finally { if (n === seq.current) setBusy(false); }
  }, [o.id]);
  // เปิดบิล = โหลดเอกสารเอง · หน่วงสั้น ๆ กันบันทึกการเปิดดูเกินจริงเวลาเปิดแล้วปิด/เลื่อนบิลเร็ว ๆ
  useEffect(() => {
    setDocs(null); setErr(""); setView(null);
    if (!canDocs) return;
    setBusy(true);
    const t = setTimeout(() => void loadDocs(), 250);
    return () => { clearTimeout(t); seq.current++; };
  }, [canDocs, loadDocs]);
  const expired = (d: Doc) => !!d.expires_at && Date.now() > +new Date(d.expires_at) - 30_000;

  return (
    <Drawer open onClose={onClose} title={<span className="inline-flex items-center gap-2"><span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#00B4A6]/12 text-[#00897B]">Lark</span><span className="font-mono">{o.order_no}</span></span>}
      subtitle={tr("ข้อมูลจากระบบเดิม (Lark) ผ่าน Dataverse — อ่านอย่างเดียว · อัปเดตอัตโนมัติทุก 15 นาที", "From the legacy system (Lark) via Dataverse — read only · refreshed every 15 min", "来自旧系统 (Lark) — 只读 · 每 15 分钟更新")}>
      <div className="p-5 space-y-4 text-sm">
        {actions ? <div className="flex flex-wrap justify-end gap-1.5">{actions}</div> : null}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>{new Date(o.created_at).toLocaleDateString("th-TH", { dateStyle: "long" })}</span>
          {branchName ? <span translate="no">{branchName}</span> : null}
          {o.status === "voided" ? <span className="text-danger font-medium">{tr("บิลคืนสินค้า", "Return bill", "退货单")}</span> : null}
          {o.order_source ? <span>{tr("ช่องทาง", "Channel", "渠道")}: {o.order_source}</span> : null}
        </div>

        {/* สินค้า */}
        <div className="space-y-2">
          {o.items.map((i) => (
            <div key={i.id} className="flex gap-3 rounded-xl border border-line p-2.5">
              <span className="w-12 h-12 rounded-lg overflow-hidden border border-line shrink-0">{i.sku ? <SkuImage sku={i.sku} iconSize={16} className="w-full h-full" /> : <SkuImage iconSize={16} className="w-full h-full" />}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] leading-snug" translate="no">{i.name}</p>
                <p className="text-[11px] text-muted font-mono truncate" translate="no">{i.sku || "—"}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {i.price_quality ? <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md ${pqTone(i.price_quality)}`}>{pqLabel(i.price_quality)}</span> : null}
                  {i.implied_discount ? <span className="text-[10.5px] text-warn tnum" title={tr("ประมาณจากราคาอ้างอิง (ข้อมูลย้อนหลังเท่านั้น)", "Estimated from reference price (historical only)", "按参考价估算（仅历史数据）")}>{tr("ส่วนลดแฝง ~", "implied ~", "隐性折扣 ~")}{formatTHB(i.implied_discount, false)}</span> : null}
                  {i.discount_amount ? <span className="text-[10.5px] text-muted tnum">{tr("ส่วนลด", "disc.", "折扣")} {formatTHB(i.discount_amount, false)}</span> : null}
                </div>
              </div>
              <div className="text-right shrink-0"><p className="tnum font-medium">{formatTHB(i.line_total)}</p><p className="text-[11px] text-muted tnum">× {i.qty}</p></div>
            </div>
          ))}
        </div>
        <div className="flex justify-between font-semibold border-t border-line pt-2"><span>{tr("ยอดสุทธิ", "Net total", "合计")}</span><span className="tnum">{formatTHB(o.grand_total)}</span></div>
        {implied > 0 ? <p className="text-[11.5px] text-muted flex gap-1.5"><Info size={13} className="mt-0.5 shrink-0" />{tr(`ส่วนลดแฝงรวม ~${formatTHB(implied, false)} เป็นค่าประมาณของทีม Dataverse สำหรับข้อมูลย้อนหลัง — ยอดที่เชื่อถือได้คือยอดสุทธิ`, `Implied discount ~${formatTHB(implied, false)} is a Dataverse estimate for historical data — the net total is authoritative`, `隐性折扣约 ${formatTHB(implied, false)} 为 Dataverse 对历史数据的估算 — 以净额为准`)}</p> : null}

        {/* การชำระ */}
        <div className="rounded-xl bg-surface2/60 p-3 space-y-1">
          <p className="text-[11px] font-semibold text-muted">{tr("การชำระเงิน", "Payment", "付款")}</p>
          {o.payments.length ? o.payments.map((p, k) => (
            <p key={k} className="flex justify-between text-[12.5px]"><span>{payName(p.method)}{(p as { acquirer_bank?: string }).acquirer_bank ? <span className="text-muted"> · EDC {(p as { acquirer_bank?: string }).acquirer_bank}</span> : null}</span><span className="tnum">{formatTHB(p.amount)}</span></p>
          )) : <p className="text-[12.5px] text-muted">{tr("ระบบเดิมไม่ได้บันทึกวิธีชำระ", "No payment method recorded in legacy", "旧系统未记录支付方式")}</p>}
          {o.payment_bank ? <p className="text-[11.5px] text-muted">{tr("ธนาคาร (ตามที่บันทึก)", "Bank (as recorded)", "银行（原始记录）")}: <span translate="no">{o.payment_bank}</span></p> : null}
        </div>

        {/* เอกสารแนบ */}
        <div className="rounded-xl border border-line p-3 space-y-2">
          <div className="flex items-center gap-2">
            <p className="text-[12.5px] font-semibold mr-auto flex items-center gap-1.5"><FileText size={14} className="text-muted" />{tr("เอกสารแนบ", "Attachments", "附件")}</p>
            {canDocs && !busy ? <button onClick={() => void loadDocs()} className="text-[11px] text-muted hover:text-ink inline-flex items-center gap-1"><RefreshCw size={11} />{tr("โหลดใหม่", "Reload", "重新加载")}</button> : null}
          </div>
          {!canDocs ? <p className="text-[12px] text-muted flex items-center gap-1.5"><Lock size={13} />{tr("ดูได้เฉพาะผู้มีสิทธิ์ดูการเงิน (สลิปมีข้อมูลบัญชีธนาคาร)", "Finance permission required (slips contain bank details)", "需财务权限（凭证含银行账户信息）")}</p>
            : busy && !docs ? <p className="text-[12px] text-muted flex items-center gap-1.5 py-6 justify-center"><Loader2 size={14} className="animate-spin" />{tr("กำลังโหลดเอกสาร…", "Loading documents…", "正在加载文件…")}</p> : docs?.length ? <p className="text-[11px] text-muted">{tr("สลิปโอน · ใบกำกับ · ใบเสร็จ · PO · ใบกำกับภาษี — มีข้อมูลบัญชีธนาคาร ห้ามบันทึกหรือส่งต่อ · การเปิดดูถูกบันทึกไว้", "Slips · invoices · receipts · PO · tax invoices — contain bank details, do not save or forward · viewing is logged", "转账凭证·发票·收据·PO·增值税发票 — 含银行信息，禁止保存或转发 · 查看会被记录")}</p> : null}
          {err ? <p className="text-[12px] text-danger">{err}</p> : null}
          {docs ? (docs.length ? (
            <div className="grid grid-cols-2 gap-2">
              {docs.map((d, k) => {
                const img = !!d.mime?.startsWith("image/");
                return (
                  <button key={`${k}|${d.url}`} onClick={() => (expired(d) ? void loadDocs() : setView(d))} onContextMenu={(e) => e.preventDefault()} className={`text-left rounded-lg border border-line overflow-hidden hover:border-ink/40 ${docs.length === 1 ? "col-span-2" : ""}`}>
                    {img
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={d.url} alt={docLabel(d.doc_type)} draggable={false} referrerPolicy="no-referrer" className={`w-full object-contain bg-surface2/50 ${docs.length === 1 ? "h-80" : "h-52"}`} />
                      : <span className="h-24 grid place-items-center bg-surface2/50 text-muted"><FileText size={28} /></span>}
                    <span className="flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-medium">{img ? <ImageIcon size={13} /> : <FileText size={13} />}{docLabel(d.doc_type)}
                      <span className="ml-auto text-[10.5px] font-normal text-muted">{d.size_bytes ? `${Math.round(d.size_bytes / 1024)} KB` : ""}</span></span>
                  </button>
                );
              })}
            </div>
          ) : <p className="text-[12px] text-muted">{tr("บิลนี้ไม่มีเอกสารแนบ", "No attachments for this bill", "此单据无附件")}</p>) : null}
        </div>
      </div>

      {view ? (
        <div className="fixed inset-0 z-[100] bg-black/70 grid place-items-center p-4" onClick={() => setView(null)}>
          <div className="relative max-w-3xl w-full max-h-[90vh] bg-surface rounded-2xl overflow-hidden" onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line text-[12.5px]">
              <span className="font-semibold mr-auto">{docLabel(view.doc_type)} · <span className="font-mono">{o.order_no}</span></span>
              {!view.mime?.startsWith("image/") ? <a href={view.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-brand">{tr("เปิดในแท็บใหม่", "Open in new tab", "新标签页打开")}<ExternalLink size={12} /></a> : null}
              <button onClick={() => setView(null)} className="h-7 px-2.5 rounded-lg border border-line">{tr("ปิด", "Close", "关闭")}</button>
            </div>
            <div className="max-h-[80vh] overflow-auto bg-surface2/50 grid place-items-center">
              {view.mime?.startsWith("image/")
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={view.url} alt={docLabel(view.doc_type)} className="max-w-full h-auto" draggable={false} referrerPolicy="no-referrer" />
                : <iframe src={view.url} title={docLabel(view.doc_type)} className="w-full h-[78vh]" referrerPolicy="no-referrer" />}
            </div>
            <p className="px-4 py-2 text-[11px] text-muted border-t border-line">{tr("เอกสารมีข้อมูลบัญชีธนาคาร — ห้ามบันทึก/ส่งต่อ · ลิงก์หมดอายุใน ~15 นาที", "Contains bank details — do not save/forward · link expires in ~15 min", "含银行信息 — 禁止保存/转发 · 链接约 15 分钟后失效")}</p>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
