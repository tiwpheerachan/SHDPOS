"use client";
// =====================================================================
// สินค้าและราคา → แท็บ "ตั้งราคา": ตาราง Excel (หลัก) · ราคาช่วงเวลา/โปร · ประวัติราคา
//   ตั้งราคาที่เดียวคือ "ตาราง Excel" (ราคาปกติ/โปร · ร่าง · แชร์ · ตรวจกฎ+AI · ย้อนกลับทั้งชุดได้)
//   ดูราคาสินค้ารายตัวได้ที่แท็บ "สินค้า" (กดสินค้า = แผงตั้งราคา) · แท็บ "ราคาหลัก" เดิมเอาออกแล้วเพราะซ้ำกับตาราง Excel
//   ตาราง Excel ไม่ถูกทำลายเมื่อสลับแท็บย่อย — ค่าที่กรอก/ตำแหน่งเลื่อนยังอยู่
// =====================================================================
import { useEffect, useState } from "react";
import { History, TrendingDown, Sheet } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";

export type PP = { id: string; sku: string; name_th: string; name_en?: string | null; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; image_url: string | null;
  current_price: number; rule_id: string | null; rule_name: string | null; price_type: string | null; rule_ends_at: string | null; branch_rules: number };
type Sub = "sheet" | "period" | "history";

export function PricingWorkspace({ sub, onSub, sheetView, periodView, historyView }: {
  sub: Sub; onSub: (s: Sub) => void; sheetView: React.ReactNode; periodView: React.ReactNode; historyView: React.ReactNode;
}) {
  const { L } = useI18n();
  const [seenSheet, setSeenSheet] = useState(sub === "sheet");
  useEffect(() => { if (sub === "sheet") setSeenSheet(true); }, [sub]);
  const subBtn = (v: Sub, icon: React.ReactNode, label: string) => (
    <button onClick={() => onSub(v)} className={`h-9 px-4 rounded-[10px] text-[12.5px] inline-flex items-center gap-1.5 ${sub === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{icon}{label}</button>
  );
  return (
    <div className="space-y-3">
      <div data-guide="prod-pricing-subtabs" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
        {subBtn("sheet", <Sheet size={14} />, L("ตั้งราคา (ตาราง Excel)", "Set prices (Excel sheet)", "定价（Excel 表格）"))}
        {subBtn("period", <TrendingDown size={14} />, L("ราคาช่วงเวลา / โปร", "Period prices / promos", "时段价/促销"))}
        {subBtn("history", <History size={14} />, L("ประวัติราคา", "Price history", "价格历史"))}
      </div>
      {seenSheet ? <div className={sub === "sheet" ? "" : "hidden"}>{sheetView}</div> : null}
      {sub === "period" ? periodView : sub === "history" ? historyView : null}
    </div>
  );
}
