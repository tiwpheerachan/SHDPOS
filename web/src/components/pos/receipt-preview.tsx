"use client";

// =====================================================================
// ReceiptPreview — ตัวอย่างบิลก่อนพิมพ์ (แผงลอยด้านขวา) พับ/ย่อได้
//   • ย่อเป็นแท็บเล็กมุมจอ กันเผลอปิด → กดกลับมาดูได้
//   • แสดงบิลเสมือน (80mm) พร้อมโลโก้แบรนด์ + พิมพ์จริง (ESC/POS) / พิมพ์เบราว์เซอร์
// =====================================================================
import { useEffect, useState } from "react";
import { Printer, Inbox, Receipt, X, ChevronDown, AlertTriangle, CheckCircle2, Loader2, FileText } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { Order, Branch, Employee } from "@/lib/types";
import type { PrintStatus } from "@/components/pos/sale-modals";
import { OwSaleLive, type OwSaleStatus } from "@/components/pos/ow-sale-badge";
import { TaxRequestButton } from "@/components/tax-request";
import { ReceiptPaper } from "@/components/receipt-paper";
import { mergeReceipt, type ReceiptTemplate } from "@/lib/receipt-template";
import { OrderTraceButton } from "@/components/order-trace";
import { isOwSaleFailed } from "@/lib/ow/sale-status";

interface Company { name_th: string; tax_id: string; address?: string; phone?: string }

export function ReceiptPreview({
  order, branch, cashier, company, logoUrl, companyLogoUrl, template, pointsEarned, salesperson, qrValue, paperMm = 80,
  printStatus, printError, onPrint, onBrowserPrint, onOpenDrawer, onNewSale, canOpenDrawer,
}: {
  order: Order | null;
  branch?: Branch;
  cashier?: Employee;
  company: Company;
  logoUrl?: string | null;
  companyLogoUrl?: string | null;
  /** แม่แบบใบเสร็จของแบรนด์ (0171) — ไม่มี = ใช้ข้อมูลบริษัทเดิม */
  template?: ReceiptTemplate | null;
  pointsEarned?: number;
  salesperson?: Employee;
  qrValue?: string | null;
  paperMm?: 58 | 80;
  printStatus: PrintStatus;
  printError?: string | null;
  onPrint: () => void;
  onBrowserPrint: () => void;
  onOpenDrawer: () => void;
  onNewSale: () => void;
  canOpenDrawer: boolean;
}) {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const [min, setMin] = useState(false);
  const [ow, setOw] = useState<OwSaleStatus | null>(null);
  const jstRejected = !!ow && !(ow.reason ?? "").startsWith("พักไว้ไม่ส่ง:") && (isOwSaleFailed(ow.ow_status) || ["blocked", "dead"].includes(ow.state));
  useEffect(() => { if (order) setMin(false); }, [order?.id]);
  const tpl = template ?? mergeReceipt({ company_name: company.name_th, tax_id: company.tax_id, company_address: company.address ?? "", company_phone: company.phone ?? "" }, null);
  if (!order) return null;

  // ย่อ → แท็บลอยมุมล่างขวา
  if (min) {
    return (
      <button onClick={() => setMin(false)}
        className="fixed bottom-4 right-4 z-40 h-12 px-4 rounded-2xl glass shadow-pop flex items-center gap-2 text-sm font-semibold text-ink animate-slideUp">
        <Receipt size={17} className="text-brand" />
        {L("ตัวอย่างบิล", "Receipt preview", "小票预览")} <span className="font-mono text-muted">{order.order_no}</span>
      </button>
    );
  }


  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={() => setMin(true)} />
      <div className="relative w-full max-w-[400px] h-full bg-surface border-l border-line shadow-pop flex flex-col drawer-in">
        {/* หัวค้างบน */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line shrink-0">
          <div className="flex items-center gap-2">
            {jstRejected ? <AlertTriangle size={18} className="text-danger" /> : <CheckCircle2 size={18} className="text-ok" />}
            <span className="font-semibold text-sm">{jstRejected ? L("บันทึกบิลแล้ว · JST ยังไม่รับ", "Saved · JST rejected", "已保存 · JST 拒收") : L("ขายสำเร็จ · ตัวอย่างบิล", "Sale completed · Receipt preview", "交易完成 · 小票预览")}</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setMin(true)} title={L("ย่อ (เก็บไว้ดูทีหลัง)", "Minimize (keep for later)", "最小化（稍后查看）")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2"><ChevronDown size={17} /></button>
            <button onClick={onNewSale} title={L("ปิด / ขายใหม่", "Close / new sale", "关闭 / 新订单")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2"><X size={17} /></button>
          </div>
        </div>

        {/* สถานะบิลใน JST (สด) — JST ไม่รับ = ยังไม่ถือว่าขายสำเร็จ (ตามข้อกำหนด OW) */}
        {order.client_uuid ? <div className="px-4 pt-2 shrink-0"><OwSaleLive key={order.client_uuid} clientUuid={order.client_uuid} onStatus={setOw} /></div> : null}
        {order.client_uuid ? <div className="px-4 pt-2 shrink-0 flex justify-end gap-2 flex-wrap"><TaxRequestButton clientUuid={order.client_uuid} orderNo={order.order_no} /><OrderTraceButton clientUuid={order.client_uuid} orderNo={order.order_no} /></div> : null}

        {/* สถานะพิมพ์ */}
        {printStatus !== "idle" && (
          <div className="px-4 pt-2 shrink-0">
            {printStatus === "printing" && <p className="text-xs text-muted flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" /> {L("กำลังพิมพ์…", "Printing…", "打印中…")}</p>}
            {printStatus === "ok" && <p className="text-xs text-ok flex items-center gap-1.5"><Printer size={13} /> {L("พิมพ์แล้ว", "Printed", "已打印")}</p>}
            {printStatus === "failed" && (
              <div className="rounded-lg border border-danger/30 bg-danger/8 px-3 py-2">
                <p className="text-xs font-medium text-danger flex items-center gap-1.5"><AlertTriangle size={13} /> {L("พิมพ์ไม่สำเร็จ", "Print failed", "打印失败")}</p>
                {printError && <p className="text-[10px] text-muted mt-0.5 break-all">{printError}</p>}
              </div>
            )}
          </div>
        )}

        {/* บิลเสมือน (เลื่อนได้) — หน้าตาตามแม่แบบใบเสร็จของแบรนด์ (ตรงกับสลิปที่พิมพ์) */}
        <div className="flex-1 overflow-y-auto p-4 bg-surface2/50" data-guide="pos-receipt-paper">
          <div className="mx-auto" style={{ maxWidth: paperMm === 58 ? 230 : 300 }}>
          <ReceiptPaper
            id="shd-receipt"
            tpl={tpl}
            logoUrl={logoUrl}
            companyLogoUrl={companyLogoUrl}
            order={order}
            branch={branch}
            cashier={cashier ? cashier.nickname ?? cashier.first_name : null}
            salesperson={salesperson ? salesperson.nickname ?? salesperson.first_name : null}
            qrValue={qrValue}
            points={pointsEarned}
          />
          </div>
        </div>

        {/* ปุ่มล่างค้าง */}
        <div data-guide="pos-receipt-actions" className="shrink-0 border-t border-line p-3 grid grid-cols-2 gap-2">
          <button onClick={onPrint} className="h-11 rounded-xl bg-brand text-brandInk text-sm font-bold inline-flex items-center justify-center gap-1.5"><Printer size={16} /> {L("พิมพ์ใบเสร็จ", "Print receipt", "打印收据")}</button>
          <button onClick={onBrowserPrint} className="h-11 rounded-xl bg-surface2 text-ink text-sm font-semibold inline-flex items-center justify-center gap-1.5"><FileText size={16} /> {L("พิมพ์/PDF", "Print/PDF", "打印/PDF")}</button>
          <button onClick={onOpenDrawer} disabled={!canOpenDrawer} className="h-11 rounded-xl bg-surface2 text-ink text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"><Inbox size={16} /> {L("เปิดลิ้นชัก", "Open drawer", "打开钱箱")}</button>
          <button onClick={onNewSale} className="h-11 rounded-xl bg-ok text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"><CheckCircle2 size={16} /> {L("ขายใหม่", "New sale", "新订单")}</button>
        </div>
      </div>
    </div>
  );
}
