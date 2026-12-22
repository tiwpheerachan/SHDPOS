"use client";
// แถวบอกว่า "กำลังกรองอะไรอยู่" ของหน้าสต๊อก — ขึ้นเฉพาะตอนมีตัวกรอง · กดกากบาทเอาออกทีละอัน · ใช้แบบเดียวกันทุกแท็บ
import { ListFilter, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";

export type FilterChip = { key: string; label: string; value: string; clear: () => void; open?: () => void; hint?: string };

export function StockFilterBar({ chips, count, onClear }: { chips: FilterChip[]; count?: string; onClear: () => void }) {
  const { L } = useI18n();
  if (!chips.length) return null;
  return (
    <div data-guide="stock-context" role="status" className="flex flex-wrap items-center gap-1.5 px-1 text-[12px]">
      <span className="inline-flex items-center gap-1.5 text-muted mr-0.5"><ListFilter size={13} />{L("กำลังกรอง", "Filtered by", "当前筛选")}</span>
      {chips.map((c) => (
        <span key={c.key} title={c.hint} className="inline-flex items-center h-7 max-w-full rounded-full border border-line bg-surface pl-2.5">
          <span className="text-muted whitespace-nowrap mr-1.5">{c.label}</span>
          {c.open ? <button onClick={c.open} className="font-medium truncate max-w-[300px] hover:underline" translate="no">{c.value}</button> : <span className="font-medium truncate max-w-[300px]">{c.value}</span>}
          <button onClick={c.clear} aria-label={L(`เอาตัวกรอง${c.label}ออก`, `Remove ${c.label} filter`, `移除${c.label}筛选`)} className="h-7 w-7 grid place-items-center rounded-full text-muted hover:text-ink"><X size={12} /></button>
        </span>))}
      {count ? <span className="text-muted tnum ml-1">{count}</span> : null}
      {chips.length > 1 ? <button onClick={onClear} className="h-7 px-2 text-muted hover:text-ink hover:underline">{L("ล้างทั้งหมด", "Clear all", "全部清除")}</button> : null}
    </div>
  );
}
