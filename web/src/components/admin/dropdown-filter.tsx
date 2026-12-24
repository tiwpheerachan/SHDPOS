"use client";
import { tr } from "@/lib/i18n/tr";
// =====================================================================
// ตัวกรองแบบดรอปดาวน์ (เลือกได้หลายค่า) — ปุ่มบอกค่าที่เลือก · ค้นหาได้ · แต่ละตัวเลือกบอกยอด/สัดส่วนจากข้อมูลจริง
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Check, X } from "lucide-react";
import { formatCompact } from "@/lib/money";

export type DdOpt = { value: string; label: string; amount?: number; count?: number; avatar?: React.ReactNode };

export function DropdownFilter({ label, icon, options, selected, onChange, single, quiet, allLabel = tr("ทั้งหมด", "All", "全部"), width = 300 }: {
  label: string; icon?: React.ReactNode; options: DdOpt[]; selected: string[]; onChange: (v: string[]) => void;
  /** เลือกได้ค่าเดียว (เช่น แหล่งข้อมูล) */ single?: boolean; /** ปุ่มเรียบ ไม่มีกรอบ (วางบนพื้นการ์ด) */ quiet?: boolean; allLabel?: string; width?: number;
}) {
  const [open, setOpen] = useState(false), [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  const total = useMemo(() => options.reduce((s, o) => s + Math.max(0, o.amount ?? 0), 0), [options]);
  const max = useMemo(() => Math.max(1, ...options.map((o) => o.amount ?? 0)), [options]);
  const list = useMemo(() => (q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options), [options, q]);
  const on = selected.length > 0;
  const first = options.find((o) => o.value === selected[0])?.label ?? selected[0];
  const pick = (v: string) => { if (single) { onChange(selected[0] === v ? [] : [v]); setOpen(false); return; } onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]); };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)}
        className={`h-9 pl-3 pr-2 border inline-flex items-center gap-1.5 max-w-[260px] transition-colors ${quiet ? "rounded-full text-[12.5px]" : "rounded-xl text-xs"} ${on ? "border-ink bg-ink text-surface" : quiet ? "border-transparent hover:bg-surface2" : "border-line bg-surface hover:border-ink/40"}`}>
        {icon ? <span className={on ? "text-surface/80" : "text-muted"}>{icon}</span> : null}
        {on ? <><span className="text-surface/70">{label}</span><span className="font-medium truncate">{first}</span></> : <span title={allLabel}>{label}</span>}
        {selected.length > 1 ? <span className="px-1.5 rounded-full bg-surface/20 text-[10px] tnum">+{selected.length - 1}</span> : null}
        {on ? <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); onChange([]); }} className="h-5 w-5 grid place-items-center rounded-full hover:bg-surface/20"><X size={11} /></span>
          : <ChevronDown size={13} className="text-muted" />}
      </button>
      {open ? (
        <div className="absolute left-0 top-full mt-1.5 z-50 bg-surface border border-line rounded-2xl shadow-pop p-1.5" style={{ width }}>
          {options.length > 7 ? (
            <div className="relative p-1">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหา…", "Search…", "搜索…")} className="w-full h-8 pl-7 pr-2 rounded-lg border border-line bg-surface text-xs" />
            </div>
          ) : null}
          <ul className="max-h-[320px] overflow-auto py-1">
            {list.map((o) => {
              const sel = selected.includes(o.value);
              return (
                <li key={o.value}>
                  <button type="button" onClick={() => pick(o.value)} className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2 ${sel ? "bg-brand/[0.07]" : "hover:bg-surface2"}`}>
                    <span className={`h-4 w-4 shrink-0 grid place-items-center border ${single ? "rounded-full" : "rounded"} ${sel ? "bg-ink border-ink text-surface" : "border-line"}`}>{sel ? <Check size={11} /> : null}</span>
                    {o.avatar}
                    <span className="flex-1 min-w-0">
                      <span className="flex items-baseline justify-between gap-2 text-xs"><span className="truncate">{o.label}</span>
                        {o.amount == null && o.count != null ? <span className="tnum text-muted shrink-0">{o.count}</span> : null}
                        {o.amount != null ? <span className="tnum text-muted shrink-0">฿{formatCompact(o.amount)}{total ? <span className="text-[10px]"> · {((Math.max(0, o.amount) / total) * 100).toFixed(0)}%</span> : null}</span> : null}</span>
                      {o.amount != null ? <span className="block h-1 mt-1 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-[rgb(var(--chart-1))]/60" style={{ width: `${(Math.max(0, o.amount) / max) * 100}%` }} /></span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
            {!list.length ? <li className="px-3 py-3 text-xs text-muted text-center">{tr("ไม่พบ", "Not found", "未找到")}</li> : null}
          </ul>
          {!single && selected.length ? <div className="border-t border-line pt-1.5 px-1 flex justify-between text-[11px]"><span className="text-muted">{tr(`เลือก ${selected.length}`, `${selected.length} selected`, `已选 ${selected.length}`)}</span><button type="button" onClick={() => onChange([])} className="text-muted hover:text-ink">{tr("ล้าง", "Clear", "清除")}</button></div> : null}
        </div>
      ) : null}
    </div>
  );
}
