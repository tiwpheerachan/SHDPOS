"use client";
// ใบเสร็จจริงหลัง "ตรวจและปิดบิล" ของรายการขายก่อน — เลขที่บิลจริง · แม่แบบใบเสร็จตัวเดียวกับหน้าขาย · พิมพ์ได้ทันที
import { useEffect, useState } from "react";
import { CheckCircle2, Printer } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { ReceiptPaper } from "@/components/receipt-paper";
import { useL } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { getBranch } from "@/lib/data/repo";
import { useBranchReceipt } from "@/lib/use-branch-receipt";
import { mergeReceipt } from "@/lib/receipt-template";
import { isLiveMode } from "@/lib/supabase/client";
import { receiptLink } from "@/lib/receipt-link";
import { buildReceipt } from "@/lib/printing/receipt";
import { printEscPos } from "@/lib/printing/bridge";
import { deferredAsOrder, RECEIPT_COMPANY } from "@/lib/printing/deferred-receipt";
import type { DeferredSale } from "@/lib/deferred-sales";
import type { Branch, Order } from "@/lib/types";

/** รายการขายก่อน + ผลปิดบิล → บิลจริง (เลขที่จริง · SN ชุดสุดท้าย · ชื่อสินค้าที่ผูกแล้ว) */
export function postedOrder(d: DeferredSale, orderNo: string, serials: string[][]): Order {
  const o = deferredAsOrder(d);
  return { ...o, order_no: orderNo, items: o.items.map((i, n) => ({ ...i, name: d.draft.items?.[n]?.name ?? i.name, serials: serials[n]?.length ? serials[n] : i.serials })) };
}

export function PostedReceipt({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const L = useL();
  const session = useSession();
  const { receipt } = useBranchReceipt(order?.branch_id ?? null, isLiveMode());
  const [branch, setBranch] = useState<Branch | null>(null), [url, setUrl] = useState<string | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => {
    if (!order) return;
    let alive = true;
    setMsg(""); setUrl(null);
    void getBranch(order.branch_id).then((b) => { if (alive) setBranch(b ?? null); });
    if (isLiveMode()) void receiptLink(order.client_uuid).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [order]);
  if (!order) return null;
  const tpl = receipt?.template ?? mergeReceipt({ company_name: RECEIPT_COMPANY.name_th, tax_id: RECEIPT_COMPANY.tax_id, company_address: RECEIPT_COMPANY.address, company_phone: RECEIPT_COMPANY.phone }, null);
  async function print() {
    if (!order) return;
    setBusy(true); setMsg("");
    try {
      const docUrl = url ?? (isLiveMode() ? await receiptLink(order.client_uuid) : null);
      const r = await printEscPos(session.printer, buildReceipt({ docUrl, order, branch: branch ?? undefined, cashier: session.employee ?? undefined, company: RECEIPT_COMPANY, width: session.printer.width }));
      setMsg(r.ok ? L("ส่งพิมพ์ใบเสร็จแล้ว", "Receipt sent to printer", "收据已发送打印") : r.error ?? L("พิมพ์ไม่สำเร็จ", "Print failed", "打印失败"));
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} size="sm"
      title={<span className="inline-flex items-center gap-2"><CheckCircle2 size={18} className="text-ok" />{L("ปิดบิลแล้ว", "Bill closed", "已结单")} · <span className="font-mono" translate="no">{order.order_no}</span></span>}
      footer={<>
        <Button variant="soft" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>
        <Button data-guide="ops-def-print-real" variant="primary" loading={busy} disabled={busy} onClick={() => void print()}><Printer size={16} /> {L("พิมพ์ใบเสร็จ", "Print receipt", "打印收据")}</Button>
      </>}>
      <div className="rounded-2xl bg-surface2 p-4" data-guide="ops-def-receipt">
        <div className="mx-auto" style={{ maxWidth: session.printer.width <= 32 ? 230 : 300 }}>
          <ReceiptPaper tpl={tpl} logoUrl={receipt?.logo_url} companyLogoUrl={receipt?.company_logo_url} order={order} branch={branch} qrValue={url}
            cashier={session.employee ? session.employee.nickname ?? session.employee.first_name : null} />
        </div>
      </div>
      {msg ? <p role="status" className="mt-2 text-xs text-muted">{msg}</p> : null}
    </Modal>
  );
}
