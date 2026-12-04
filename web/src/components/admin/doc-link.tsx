"use client";
// เลขเอกสารที่กดเปิดได้ — บิลขาย = รายละเอียดบิล (รายการ/SN/ชำระ + ลิงก์หน้ายอดขาย + ที่มาของบิล) · ใบโอน TF- = หน้าโอนย้าย (?doc=) · อื่น ๆ = ข้อความ
import { useState } from "react";
import { ExternalLink, Receipt, Truck } from "lucide-react";
import { BillDrawer } from "@/components/admin/bill-drawer";
import { tr } from "@/lib/i18n/tr";

const isTransfer = (no: string) => /^TF-/i.test(no);
const isOrder = (no: string, table?: string | null) => table === "orders" || /-\d{6}-\d{3,5}$/.test(no) && !isTransfer(no);

export function DocLink({ no, table, className = "", onSerial }: { no: string | null | undefined; table?: string | null; className?: string; onSerial?: (sn: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!no) return <span className="text-muted">—</span>;
  if (isTransfer(no)) return (
    <a href={`/admin/transfers?doc=${encodeURIComponent(no)}`} onClick={(e) => e.stopPropagation()} title={tr("เปิดใบโอน", "Open transfer", "打开调拨单")}
      className={`inline-flex items-center gap-1 font-mono text-[11.5px] text-brand hover:underline ${className}`}><Truck size={11} />{no}<ExternalLink size={10} className="opacity-60" /></a>);
  if (isOrder(no, table)) return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true); }} title={tr("เปิดรายละเอียดบิล", "Open bill details", "打开账单")}
        className={`inline-flex items-center gap-1 font-mono text-[11.5px] text-brand hover:underline ${className}`}><Receipt size={11} />{no}</button>
      {open ? <BillDrawer orderNo={no} onClose={() => setOpen(false)} onSerial={onSerial ? (sn) => { setOpen(false); onSerial(sn); } : undefined} /> : null}
    </>);
  return <span className={`font-mono text-[11.5px] ${className}`}>{no}</span>;
}
