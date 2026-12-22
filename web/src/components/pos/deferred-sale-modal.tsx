"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Clock, Info, ListChecks, Package, PackageCheck, PackageOpen, Printer, RotateCcw, ShoppingBag, Trash2 } from "lucide-react";
import { Modal, Button } from "@/components/ui";
import { PaymentModal } from "./payment-modal";
import { deferredRequest, type DeferredSale } from "@/lib/deferred-sales";
import { useSession } from "@/lib/store/session";
import type { CartLine } from "@/lib/types";
import { uuidv4 } from "@/lib/uuid";
import { formatTHB, round2 } from "@/lib/money";
import { useL } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { getBranch } from "@/lib/data/repo";
import { printDeferredReceipt, deferredAsOrder, deferredLineNote, DEFERRED_FOOTER, RECEIPT_COMPANY } from "@/lib/printing/deferred-receipt";
import { SkuImage } from "@/components/sku-image";
import { ReceiptPaper } from "@/components/receipt-paper";
import { mergeReceipt } from "@/lib/receipt-template";
import { useBranchReceipt } from "@/lib/use-branch-receipt";
import { isLiveMode } from "@/lib/supabase/client";
import type { Branch } from "@/lib/types";
const localDate = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
/** ส่วนลดของบรรทัด — สูตรเดียวกับเซิร์ฟเวอร์ (deferredDraft) */
const lineDisc = (i: any) => round2(i.discount_amount || round2(i.qty * Number(i.unit_price) * (i.discount_percent ?? 0) / 100));
const snOf = (i: any): string[] => (i.pending_sku ? i.pending_sku.serials : i.serials) ?? [];
/** ลายเซ็นตะกร้า — ร่างที่ค้างจากรอบก่อนใช้ต่อได้เฉพาะเมื่อยังเป็นตะกร้าเดิม */
const cartSig = (lines: CartLine[], disc: number) => JSON.stringify([lines.map((l) => [l.lineId, l.product_id, l.qty, l.unit_price, l.is_gift ?? false, l.serials, l.discount_amount, l.discount_percent]), disc]);

export function DeferredSaleModal({
  open,
  onClose,
  lines,
  discountTotal,
  customer,
  channel,
  couponCode,
  redeemPoints,
  salespersonId,
  onRegistered,
}: {
  open: boolean;
  onClose: () => void;
  lines: CartLine[];
  discountTotal: number;
  customer: { id: string | null; name: string; phone: string };
  channel: string;
  couponCode: string | null;
  redeemPoints: number;
  salespersonId: string | null;
  onRegistered: () => void;
}) {
  const L = useL();
  const session = useSession(),
    router = useRouter(),
    [form, setForm] = useState<any>(null),
    [record, setRecord] = useState<DeferredSale | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [pay, setPay] = useState(false),
    [bill, setBill] = useState<DeferredSale | null>(null),
    [printing, setPrinting] = useState(false),
    [branch, setBranch] = useState<Branch | null>(null);
  const { receipt } = useBranchReceipt(open ? session.branchId : null, isLiveMode());
  useEffect(() => {
    if (!open || !session.branchId) return;
    let alive = true;
    void getBranch(session.branchId).then((b) => { if (alive) setBranch(b ?? null); });
    return () => { alive = false; };
  }, [open, session.branchId]);
  const recordRef = useRef<DeferredSale | null>(null);
  const toast = useToast();
  // พิมพ์ใบรับเงินชั่วคราวให้ลูกค้า (ใบกำกับภาษีออกเมื่อปิดบิล) — สินค้าที่ยังไม่มี SKU พิมพ์หมายเหตุ "รหัสสินค้ารอยืนยัน"
  async function printReceipt(d: DeferredSale | null) {
    if (!d || !d.payments.length) return;
    setPrinting(true);
    try {
      const branch = session.branchId ? await getBranch(session.branchId) : undefined;
      const r = await printDeferredReceipt(d, { printer: session.printer, branch: branch ?? undefined, cashier: session.employee ?? undefined });
      if (!r.ok) toast.push({ tone: "warn", title: L("พิมพ์ใบรับเงินไม่สำเร็จ", "Receipt print failed", "收据打印失败"), body: (r.error ?? "") + " · " + L("พิมพ์ซ้ำได้ที่ พักบิล → ขายก่อนรอปิดบิล", "Reprint from Hold → pending bills", "可在 挂单 → 待结单 重新打印") });
    } catch (e) { toast.push({ tone: "warn", title: L("พิมพ์ใบรับเงินไม่สำเร็จ", "Receipt print failed", "收据打印失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setPrinting(false); }
  }
  const pendingNames = lines.filter((l) => l.pending_sku).map((l) => l.name);
  const key = `shdpos.deferred-create:${session.employee?.id}:${session.branchId}`;
  useEffect(() => {
    if (!open) return;
    setError("");
    setRecord(null);
    recordRef.current = null;
    setPay(false);
    setBill(null);
    setReasonErr(false);
    const sig = cartSig(lines, discountTotal);
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(key) || "null");
    } catch {}
    if (saved?.sig !== sig) saved = null; // ตะกร้าเปลี่ยนแล้ว — ห้ามเอารายการเก่ากลับมา
    setForm(
      saved ?? {
        sig,
        // ส่วนลดท้ายบิล = ส่วนลดรวม − ส่วนลดรายบรรทัด (บรรทัดคิดใหม่เมื่อแก้ราคา/เอาออก)
        bill_discount: Math.max(0, round2(discountTotal - lines.reduce((n, l) => n + lineDisc(l), 0))),
        id: uuidv4(),
        occurred: localDate(),
        reason: pendingNames.length ? `สินค้ายังไม่มี SKU ในระบบ: ${pendingNames.join(", ")}`.slice(0, 1900) : "",
        delivered: true,
        draft: {
          items: structuredClone(lines),
          customer_id: customer.id,
          customer_name: customer.name,
          customer_phone: customer.phone,
          channel,
          salesperson_id: salespersonId,
          coupon_code: couponCode,
          redeem_points: redeemPoints,
        },
      },
    );
  }, [open]);
  const change = (patch: any) => { if (patch.reason) setReasonErr(false); setForm((f: any) => ({ ...f, ...patch })); };
  // ปุ่มกดได้เสมอ — ถ้าข้อมูลไม่ครบให้บอกชัด ๆ ว่าขาดอะไร (เดิมปุ่มเทาเฉย ๆ ผู้ใช้นึกว่าระบบค้าง)
  const [reasonErr, setReasonErr] = useState(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  function validate(): boolean {
    if (blocked) { setError(L("แก้รายการที่ขายก่อนไม่ได้ (กรอบสีส้ม) ก่อนบันทึก", "Fix the unsupported items (orange box) first", "请先处理橙色框中的不支持项目")); return false; }
    if (items.some((i) => !(Number(i.unit_price) > 0)) || total <= 0) { setError(L("ยังมีสินค้าราคา 0 บาท — กรอกราคาขายจริงให้ครบก่อน", "Some items have no price — enter every actual price first", "仍有商品价格为 0 — 请先填写全部实际售价")); return false; }
    if ((form?.reason?.trim().length ?? 0) < 3) { setReasonErr(true); reasonRef.current?.focus(); return false; }
    return true;
  }
  const items: any[] = form?.draft.items ?? [];
  const gross = round2(items.reduce((n, i) => n + i.qty * Number(i.unit_price), 0));
  const discount = form ? round2(items.reduce((n, i) => n + lineDisc(i), 0) + form.bill_discount) : 0;
  const total = round2(gross - discount);
  const pieces = items.reduce((n, i) => n + i.qty, 0);
  const setItems = (next: any[]) => { setError(""); change({ draft: { ...form.draft, items: next } }); };
  // สิ่งที่โหมดนี้ไม่รับ — บอกก่อนกดบันทึก พร้อมปุ่มแก้ (เดิมรอให้เซิร์ฟเวอร์ตีกลับ)
  const gifts = items.filter((i) => i.is_gift);
  const extras = !!form && (!!form.draft.coupon_code || !!form.draft.redeem_points);
  const blocked = gifts.length > 0 || extras;
  function update(d: DeferredSale) {
    recordRef.current = d;
    setRecord(d);
  }
  async function create(collect: boolean) {
    if (!form || !session.branchId) return;
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...form,
        draft: {
          ...form.draft,
          discount_total: discount,
          subtotal: gross,
          grand_total: total,
        },
      };
      localStorage.setItem(key, JSON.stringify(form));
      const r = await deferredRequest("create", form.id, session.branchId, {
        draft: payload.draft,
        occurred_at: new Date(form.occurred).toISOString(),
        reason: form.reason,
        delivered: form.delivered,
      });
      update(r.item);
      localStorage.removeItem(key);
      onRegistered();
      if (collect) setPay(true);
      else {
        onClose();
        router.push("/pos/holds");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    } finally {
      setBusy(false);
    }
  }
  const toHolds = () => { onClose(); router.push("/pos/holds"); };
  const chips = [
    L("SN ยังไม่เข้าระบบ", "SN not in system yet", "SN 尚未入系统"),
    L("ยอดสต๊อกในระบบไม่พอ", "System stock is short", "系统库存不足"),
    L("รอยืนยันราคา", "Price awaiting confirmation", "待确认价格"),
    L("ข้อมูลสินค้ายังไม่ครบ", "Product data incomplete", "商品资料不全"),
  ];
  const tpl = receipt?.template ?? mergeReceipt({ company_name: RECEIPT_COMPANY.name_th }, null);
  const goods = (v: boolean, icon: React.ReactNode, title: string, sub: string) => (
    <button type="button" aria-pressed={form.delivered === v} onClick={() => change({ delivered: v })}
      className={`text-left rounded-2xl border p-3 flex items-start gap-2.5 transition ${form.delivered === v ? "border-brand bg-brand/10" : "border-line bg-surface hover:bg-surface2"}`}>
      <span className={`shrink-0 mt-0.5 ${form.delivered === v ? "text-brand" : "text-muted"}`}>{icon}</span>
      <span className="min-w-0"><span className="block text-[13px] font-semibold">{title}</span><span className="block text-[11px] text-muted leading-snug">{sub}</span></span>
    </button>
  );

  // ---------- หลังรับเงิน: แสดงใบรับเงินบนจอ ----------
  if (open && bill) {
    const order = deferredAsOrder(bill);
    return (
      <Modal open onClose={toHolds} size="lg"
        title={<span className="inline-flex items-center gap-2"><CheckCircle2 size={18} className="text-ok" />{L("รับเงินแล้ว · รอปิดบิล", "Payment recorded · pending bill", "已收款 · 待结单")}</span>}
        footer={<>
          <Button variant="soft" disabled={printing} loading={printing} onClick={() => void printReceipt(bill)}><Printer size={16} /> {L("พิมพ์อีกครั้ง", "Print again", "再次打印")}</Button>
          <Button variant="soft" onClick={toHolds}><ListChecks size={16} /> {L("ไปรายการรอปิดบิล", "Pending bills", "待结单列表")}</Button>
          <Button variant="primary" onClick={onClose}><ShoppingBag size={16} /> {L("ขายต่อ", "Next sale", "继续销售")}</Button>
        </>}>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
          <div className="rounded-2xl bg-surface2 p-4" data-guide="posx-deferred-bill">
            <div className="mx-auto" style={{ maxWidth: session.printer.width <= 32 ? 230 : 300 }}>
              <ReceiptPaper tpl={tpl} logoUrl={receipt?.logo_url} companyLogoUrl={receipt?.company_logo_url} order={order} branch={branch}
                cashier={session.employee ? session.employee.nickname ?? session.employee.first_name : null}
                temporary footerNote={DEFERRED_FOOTER} lineNote={deferredLineNote(bill)} />
            </div>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl border border-ok/25 bg-ok/10 p-4">
              <p className="text-xs text-muted">{L("รับเงินแล้ว", "Received", "已收款")}</p>
              <p className="text-2xl font-bold tnum">{formatTHB(order.paid_total)}</p>
              <p className="text-xs text-muted mt-1 font-mono">{order.order_no}</p>
            </div>
            <div className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold mb-2">{L("เหลืออะไรก่อนปิดบิล", "Left to do before closing", "结单前待办")}</p>
              <ul className="space-y-1.5 text-[12.5px]">
                {[
                  ...bill.draft.items.filter((i: any) => i.track_serial && snOf(i).length < i.qty).map((i: any) => L(`เติม SN: ${i.name} (${snOf(i).length}/${i.qty})`, `Add SN: ${i.name} (${snOf(i).length}/${i.qty})`, `补 SN：${i.name} (${snOf(i).length}/${i.qty})`)),
                  ...bill.draft.items.filter((i: any) => i.pending_sku && !i.product_id).map((i: any) => L(`หลังบ้านผูกรหัสสินค้า: ${i.name}`, `Back office links the SKU: ${i.name}`, `后台绑定 SKU：${i.name}`)),
                  ...(bill.delivered ? [] : [L("ส่งมอบสินค้าให้ลูกค้า", "Hand the goods to the customer", "向顾客交付商品")]),
                  L("กด “ตรวจและปิดบิล” เพื่อออกใบกำกับภาษี", "Press “Check & close” to issue the tax invoice", "点击「检查并结单」以开具税票"),
                ].map((x: string, i: number) => <li key={i} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brand shrink-0" /><span>{x}</span></li>)}
              </ul>
            </div>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        open={open && !pay}
        onClose={() => {
          if (!busy) onClose();
        }}
        title={<span className="inline-flex items-center gap-2.5"><span className="h-8 w-8 rounded-xl bg-brand/10 text-brand grid place-items-center shrink-0"><Clock size={17} /></span>
          <span><span className="block text-[15px] leading-tight">{L("ขายก่อน", "Sell now", "先售")}</span><span className="block text-[11px] font-normal text-muted">{L("รับเงินวันนี้ · เติมข้อมูลและปิดบิลทีหลัง", "Take payment today · complete details and close later", "今日收款 · 稍后补资料并结单")}</span></span></span>}
        size="xl"
        footer={
          record ? (
            <Button variant="primary" onClick={toHolds}>{L("ไปที่รายการรอปิดบิล", "Go to pending bills", "前往待结单列表")}</Button>
          ) : (
            <div className="w-full flex flex-wrap items-center justify-between gap-3">
              <div className="leading-tight">
                <p className="text-[11px] text-muted">{L("ยอดที่ต้องรับ", "To collect", "应收")} · {pieces} {L("ชิ้น", "pcs", "件")}{discount > 0 ? ` · ${L("ส่วนลด", "discount", "折扣")} ${formatTHB(discount)}` : ""}</p>
                <p className="text-xl font-bold tnum">{formatTHB(total)}</p>
              </div>
              <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
                <Button variant="soft" disabled={busy} onClick={() => { if (validate()) void create(false); }}>{L("เก็บไว้ก่อน", "Save for later", "先保存")}</Button>
                <Button variant="primary" disabled={busy} loading={busy} onClick={() => { if (validate()) void create(true); }}>{L("บันทึก / รับชำระ", "Save / Take payment", "保存 / 收款")}</Button>
              </div>
            </div>
          )
        }
      >
        <div className="space-y-4" data-guide="posx-deferred-form">
          {error ? (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-[13px] text-danger flex gap-2"><AlertTriangle size={16} className="shrink-0 mt-0.5" />{error}</p>
          ) : null}
          {record ? (
            <p className="text-sm">
              {L(`บันทึกรายการ ${record.id.slice(0, 8).toUpperCase()} แล้ว กลับมาเติมข้อมูลหรือรับชำระต่อได้ในพักบิล`, `Saved ${record.id.slice(0, 8).toUpperCase()}. Add details or take payment later under Hold.`, `已保存 ${record.id.slice(0, 8).toUpperCase()}，可稍后在挂单中补充资料或继续收款`)}
            </p>
          ) : form ? (
            <>
              {blocked ? (
                <div role="alert" className="rounded-2xl border border-warn/30 bg-warn/10 p-3.5 flex flex-wrap items-center gap-3">
                  <AlertTriangle size={18} className="text-warn shrink-0" />
                  <p className="flex-1 min-w-[200px] text-[13px]">
                    <b>{gifts.length ? L(`มีของแถม ${gifts.length} รายการ`, `${gifts.length} gift item(s)`, `有 ${gifts.length} 个赠品`) : L("ใช้คูปองหรือแต้มอยู่", "A coupon or points are applied", "已使用优惠券或积分")}</b>
                    <span className="block text-[12px] text-muted">{L("ขายก่อนยังไม่รองรับของแถม คูปอง และแต้ม", "Gifts, coupons and points aren't supported here", "先售不支持赠品、优惠券和积分")}</span>
                  </p>
                  {gifts.length ? <>
                    <Button size="sm" variant="soft" onClick={() => setItems(items.map((i) => i.is_gift ? { ...i, is_gift: false, gift_source: undefined, unit_price: Number(i.list_price) || 0, discount_amount: 0, discount_percent: 0 } : i))}><RotateCcw size={14} /> {L("เปลี่ยนเป็นสินค้าขาย", "Make them sale items", "改为销售商品")}</Button>
                    {gifts.length < items.length ? <Button size="sm" variant="soft" onClick={() => setItems(items.filter((i) => !i.is_gift))}><Trash2 size={14} /> {L("เอาของแถมออก", "Remove gifts", "移除赠品")}</Button> : null}
                  </> : null}
                  {extras ? <Button size="sm" variant="soft" onClick={() => { setError(""); change({ draft: { ...form.draft, coupon_code: null, redeem_points: 0 } }); }}><Trash2 size={14} /> {L("ไม่ใช้คูปอง/แต้ม", "Drop coupon/points", "不使用优惠券/积分")}</Button> : null}
                </div>
              ) : null}

              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                <section className="min-w-0">
                  <h4 className="text-[13px] font-semibold mb-2">{L("สินค้าและราคาขายจริง", "Items and actual prices", "商品与实际售价")}</h4>
                  <div className="space-y-2">
                    {items.map((line, index) => {
                      const sn = snOf(line).length, needSn = line.track_serial || line.pending_sku, bad = !(Number(line.unit_price) > 0);
                      return (
                        <div key={line.lineId ?? index} className={`rounded-2xl border p-3 flex flex-wrap sm:flex-nowrap items-center gap-3 ${line.is_gift ? "border-warn/30 bg-warn/5" : "border-line bg-surface"}`}>
                          <span className="h-14 w-14 rounded-xl bg-surface2 grid place-items-center overflow-hidden shrink-0 text-muted">
                            {line.pending_sku ? <Package size={20} /> : <SkuImage sku={line.sku} src={line.image_url} iconSize={20} fit="contain" className="h-full w-full" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium leading-snug line-clamp-2" translate="no">{line.name}</p>
                            <p className="text-[11px] text-muted mt-0.5 truncate" translate="no">{line.pending_sku ? line.pending_sku.barcode || L("รอผูก SKU", "SKU pending", "待绑定 SKU") : line.sku} · {line.qty} {L("ชิ้น", "pcs", "件")}</p>
                            <div className="mt-1 flex flex-wrap gap-1 text-[10.5px] font-semibold">
                              {line.is_gift ? <span className="px-1.5 py-0.5 rounded-md bg-warn/10 text-warn">{L("ของแถม", "Gift", "赠品")}</span> : null}
                              {line.pending_sku ? <span className="px-1.5 py-0.5 rounded-md bg-warn/10 text-warn">{L("ยังไม่มี SKU ในระบบ", "No SKU in system yet", "系统中尚无 SKU")}</span> : null}
                              {needSn ? <span className={`px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 ${sn >= line.qty ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>{sn >= line.qty ? <><Check size={11} /> SN {sn}/{line.qty}</> : L(`SN ${sn}/${line.qty} · เติมทีหลังได้`, `SN ${sn}/${line.qty} · add later`, `SN ${sn}/${line.qty} · 可稍后补`)}</span> : null}
                              {lineDisc(line) > 0 ? <span className="px-1.5 py-0.5 rounded-md bg-brand/10 text-brand">−{formatTHB(lineDisc(line))}</span> : null}
                            </div>
                          </div>
                          <label className="shrink-0 w-36 max-sm:w-full">
                            <span className="block text-[11px] text-muted mb-1">{L("ราคาขายจริง/ชิ้น", "Actual price/unit", "实际单价")}</span>
                            <span className={`flex items-center h-10 rounded-xl border bg-surface2 px-2.5 focus-within:ring-2 focus-within:ring-brand/20 ${bad && !line.is_gift ? "border-danger" : "border-line focus-within:border-brand"}`}>
                              <span className="text-muted text-sm">฿</span>
                              <input type="number" inputMode="decimal" min="0.01" step="0.01" disabled={line.is_gift} value={line.unit_price || ""} placeholder="0"
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => setItems(items.map((i, n) => n === index ? { ...i, unit_price: round2(Number(e.target.value)) } : i))}
                                className="w-full bg-transparent text-right text-[15px] font-semibold tnum outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                            </span>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-4 min-w-0">
                  <div>
                    <h4 className="text-[13px] font-semibold mb-2">{L("ลูกค้าได้ของหรือยัง", "Has the customer got the goods?", "顾客拿到商品了吗")}</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {goods(true, <PackageCheck size={18} />, L("ได้ของแล้ว", "Handed over", "已交付"), L("ส่งมอบที่ร้านแล้ว", "Given at the store", "已在门店交付"))}
                      {goods(false, <PackageOpen size={18} />, L("ยังไม่ได้ของ", "Not yet", "尚未交付"), L("ยืนยันตอนปิดบิล", "Confirm when closing", "结单时确认"))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="deferred-reason" className="block text-[13px] font-semibold mb-2">{L("ขายก่อนเพราะอะไร", "Why sell first?", "为何先售")} <span className="text-danger">*</span></label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {chips.map((c) => { const on = form.reason.includes(c); return (
                        <button key={c} type="button" aria-pressed={on} onClick={() => change({ reason: on ? form.reason.split(" · ").filter((x: string) => x !== c).join(" · ") : [form.reason.trim(), c].filter(Boolean).join(" · ") })}
                          className={`h-8 px-3 rounded-full border text-[12px] font-medium ${on ? "border-brand bg-brand/10 text-brand" : "border-line bg-surface text-muted hover:text-ink"}`}>{c}</button>); })}
                    </div>
                    <textarea id="deferred-reason" ref={reasonRef} aria-invalid={reasonErr} rows={2} value={form.reason} onChange={(e) => change({ reason: e.target.value })}
                      className={`w-full rounded-xl border bg-surface2 px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-brand/20 ${reasonErr ? "border-danger" : "border-line focus:border-brand"}`}
                      placeholder={L("เลือกด้านบน หรือพิมพ์รายละเอียดเพิ่ม", "Pick above or add details", "选择上方选项或补充说明")} />
                    {reasonErr ? <span role="alert" className="block mt-1 text-[12px] font-medium text-danger">{L("เลือกหรือพิมพ์เหตุผลก่อนบันทึก (อย่างน้อย 3 ตัวอักษร)", "Choose or type a reason before saving (3+ characters)", "保存前请选择或填写原因（至少 3 个字符）")}</span> : null}
                  </div>
                  <div>
                    <label htmlFor="deferred-when" className="block text-[13px] font-semibold mb-2">{L("วันเวลาขายจริง", "Actual sale date/time", "实际销售时间")}</label>
                    <input id="deferred-when" type="datetime-local" value={form.occurred} onChange={(e) => change({ occurred: e.target.value })} className="w-full h-10 rounded-xl border border-line bg-surface2 px-3 text-[13px] outline-none focus:border-brand" />
                  </div>
                  <details className="rounded-2xl bg-surface2 px-3 py-2.5 text-[12px] text-muted">
                    <summary className="cursor-pointer font-medium text-ink inline-flex items-center gap-1.5"><Info size={14} className="text-brand" />{L("หลังบันทึกจะเกิดอะไรขึ้น", "What happens after saving", "保存后会怎样")}</summary>
                    <ul className="mt-2 space-y-1 list-disc pl-5 leading-relaxed">
                      <li>{L("ลูกค้าได้ใบรับเงินชั่วคราว ใบกำกับภาษีออกเมื่อปิดบิล", "The customer gets a temporary receipt; the tax invoice is issued on closing", "顾客获得临时收据，结单时开具税票")}</li>
                      <li>{L("ระบบกันสต๊อกสาขาไว้ให้ระหว่างรอ", "Branch stock is reserved meanwhile", "期间预留门店库存")}</li>
                      <li>{L("เติม SN และปิดบิลที่ พักบิล → ขายก่อนรอปิดบิล", "Add SNs and close at Hold → pending bills", "在 挂单 → 待结单 补 SN 并结单")}</li>
                      <li>{L("ราคาต่างจากราคากลาง ต้องให้หัวหน้าที่มีสิทธิ์ปิดบิล", "Prices differing from list need an authorised supervisor to close", "与标准价不同需由有权限的主管结单")}</li>
                    </ul>
                  </details>
                </section>
              </div>
            </>
          ) : null}
        </div>
      </Modal>
      <PaymentModal
        open={open && pay && !!record}
        title={L("บันทึกเงินรับ · รายการรอปิดบิล", "Record payment · pending bill", "记录收款 · 待结单")}
        confirmLabel={L("เก็บไว้ในรายการรอปิดบิล", "Keep in pending bills", "保存到待结单")}
        onClose={() => {
          setPay(false);
          onClose();
          router.push("/pos/holds");
        }}
        checkoutId={record?.id}
        grandTotal={Number(record?.agreed_total ?? 0)}
        restoredPayments={record?.payments}
        onRecordPayment={async (payment) => {
          const d = recordRef.current;
          if (!d || !session.branchId) throw Error(L("ไม่พบรายการ", "Item not found", "未找到项目"));
          const r = await deferredRequest("record", d.id, session.branchId, {
            version: d.version,
            payment,
          });
          update(r.item);
        }}
        onConfirm={() => {
          setPay(false);
          setBill(recordRef.current); // โชว์บิลบนจอก่อน แล้วค่อยพิมพ์
          void printReceipt(recordRef.current);
        }}
      />
    </>
  );
}
