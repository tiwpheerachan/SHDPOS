"use client";
import { tx } from "@/lib/ai/studio/i18n";
// =====================================================================
// แถบตัวกรองละเอียดของแดชบอร์ด AI (โผล่ทันทีเมื่อสร้าง/เปิดแดชบอร์ด)
//   ดรอปดาวน์ทุกมิติที่มีจริงในชุดข้อมูลที่เปิด (สาขา · แบรนด์ · ช่องทาง · วิธีชำระ · พนักงาน · หมวด · ประเภทการขาย · แหล่งข้อมูล · ประเภทลูกค้า · วัน · ชั่วโมง ฯลฯ)
//   ติ๊กได้หลายค่า (พร้อมจำนวนแถว) · ค้นหาค่า · เลือกทั้งหมด/ล้าง · กรองทุกการ์ดที่มีฟิลด์นั้น (op "in")
// =====================================================================
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, X, SlidersHorizontal, Search } from "lucide-react";
import type { Dataset, Filter } from "@/lib/ai/studio/types";

type L3 = (th: string, en: string, zh: string) => string;
const ORDER = ["branch", "brand", "channel", "payment", "salesperson", "category", "sale_type", "source", "member", "weekday", "hour", "status", "segment", "recency_band", "tier"];
const clean = (v: string) => v.replace(/^\d-(?=\D)/, "");

export function dimsOf(datasets: Dataset[]) {
  const m = new Map<string, string>();
  for (const d of datasets) for (const f of d.fields) if (f.role === "dimension" && f.type !== "boolean" && f.key !== "sku" && f.key !== "product" && !m.has(f.key)) m.set(f.key, f.label);
  return [...m].sort((a, b) => (ORDER.indexOf(a[0]) + 1 || 99) - (ORDER.indexOf(b[0]) + 1 || 99));
}
export const filterMatch = (g: Filter, v: unknown) => g.op === "eq" ? String(v) === String(g.value) : g.op === "in" ? Array.isArray(g.value) && (g.value as unknown[]).map(String).includes(String(v ?? "")) : true;

export function DashFilterBar({ datasets, globals, setGlobals, L }: { datasets: Dataset[]; globals: Filter[]; setGlobals: (fs: Filter[]) => void; L: L3 }) {
  const dims = useMemo(() => dimsOf(datasets), [datasets]);
  const [open, setOpen] = useState<{ key: string; rect: DOMRect } | null>(null);
  const [more, setMore] = useState(false);
  const selOf = (k: string): string[] => { const g = globals.find((x) => x.field === k && !x.bucket && (x.op === "in" || x.op === "eq")); return g ? (g.op === "in" ? (g.value as unknown[]).map(String) : [String(g.value)]) : []; };
  const setSel = (k: string, vals: string[]) => setGlobals([...globals.filter((x) => !(x.field === k && !x.bucket)), ...(vals.length ? [{ field: k, op: "in" as const, value: vals }] : [])]);
  const shown = more ? dims : dims.slice(0, 6);
  const active = dims.filter(([k]) => selOf(k).length);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 text-[11.5px] text-muted mr-0.5"><SlidersHorizontal size={13} />{L("ตัวกรอง", "Filters", "筛选")}</span>
      {shown.map(([k, label]) => { const sel = selOf(k); return (
        <button key={k} onClick={(e) => setOpen({ key: k, rect: (e.currentTarget as HTMLElement).getBoundingClientRect() })}
          className={`h-8 pl-2.5 pr-2 rounded-xl border text-[12px] inline-flex items-center gap-1 transition ${sel.length ? "border-brand/50 bg-brand/[0.07] text-brand" : "border-line bg-surface text-ink/80 hover:border-ink/40"}`}>
          <span className={sel.length ? "" : "text-muted"}>{tx(label)}</span>
          {sel.length ? <b className="font-medium max-w-[120px] truncate">: {sel.length === 1 ? clean(sel[0]) : L(`${sel.length} รายการ`, `${sel.length}`, `${sel.length}`)}</b> : null}
          <ChevronDown size={12} className="opacity-60" />
        </button>); })}
      {dims.length > 6 ? <button onClick={() => setMore((v) => !v)} className="h-8 px-2.5 rounded-xl text-[11.5px] text-muted hover:text-ink">{more ? L("ย่อ", "Less", "收起") : L(`+ อีก ${dims.length - 6} ตัวกรอง`, `+${dims.length - 6} more`, `+${dims.length - 6}`)}</button> : null}
      {active.length || globals.length ? <button onClick={() => setGlobals([])} className="h-8 px-2 rounded-xl text-[11.5px] text-muted hover:text-danger inline-flex items-center gap-1"><X size={12} />{L("ล้างตัวกรอง", "Clear", "清除")}</button> : null}
      {open ? <ValuePicker datasets={datasets} field={open.key} label={dims.find((d) => d[0] === open.key)?.[1] ?? open.key} rect={open.rect} value={selOf(open.key)} L={L}
        onApply={(v) => { setSel(open.key, v); setOpen(null); }} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function ValuePicker({ datasets, field, label, rect, value, L, onApply, onClose }: { datasets: Dataset[]; field: string; label: string; rect: DOMRect; value: string[]; L: L3; onApply: (v: string[]) => void; onClose: () => void }) {
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of datasets) {
      if (!d.fields.some((f) => f.key === field)) continue;
      const inR = (r: Record<string, unknown>) => !d.timeField || !d.range || (String(r[d.timeField] ?? "") >= d.range.from && String(r[d.timeField] ?? "") <= d.range.to);
      for (const r of d.rows as Record<string, unknown>[]) { if (!inR(r)) continue; const v = r[field]; if (v == null || v === "") continue; const k = String(v); m.set(k, (m.get(k) ?? 0) + 1); }
      break; // ใช้ชุดแรกที่มีฟิลด์นี้ (กันนับซ้ำข้ามชุด)
    }
    return [...m].sort((a, b) => (field === "weekday" || field === "hour" ? a[0].localeCompare(b[0]) : b[1] - a[1]));
  }, [datasets, field]);
  const [sel, setSel] = useState<Set<string>>(new Set(value)), [s, setS] = useState("");
  const list = counts.filter(([k]) => !s || clean(k).toLowerCase().includes(s.toLowerCase()));
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - 300)), top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 440));
  return createPortal(
    <div className="fixed inset-0 z-[88]" onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} style={{ left, top }} className="fixed w-[290px] rounded-xl border border-line bg-surface shadow-pop p-2.5 text-[12px] animate-pop">
        <p className="font-semibold mb-2 px-0.5">{tx(label)}</p>
        <div className="relative mb-1.5"><Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" /><input autoFocus value={s} onChange={(e) => setS(e.target.value)} placeholder={L("ค้นหา…", "Search…", "搜索…")} className="w-full h-8 pl-7 pr-2 rounded-lg border border-line" /></div>
        <div className="flex gap-3 text-[11px] text-muted mb-1 px-0.5"><button onClick={() => setSel(new Set(list.map(([k]) => k)))} className="hover:text-ink">{L("เลือกทั้งหมด", "Select all", "全选")}</button><button onClick={() => setSel(new Set())} className="hover:text-ink">{L("ล้าง", "Clear", "清除")}</button><span className="ml-auto">{L(`${counts.length} ค่า`, `${counts.length} values`, `${counts.length}`)}</span></div>
        <div className="max-h-60 overflow-auto rounded-lg border border-line">
          {list.map(([k, n]) => { const on = sel.has(k); return (
            <button key={k} onClick={() => setSel((x) => { const y = new Set(x); if (on) y.delete(k); else y.add(k); return y; })} className="w-full px-2 py-1.5 hover:bg-surface2 flex items-center gap-2 text-left">
              <span className={`h-3.5 w-3.5 rounded border grid place-items-center shrink-0 ${on ? "bg-brand border-brand text-brandInk" : "border-line"}`}>{on ? <Check size={10} /> : null}</span>
              <span className="flex-1 truncate">{clean(k)}</span><span className="text-[10.5px] text-muted tnum">{n.toLocaleString()}</span>
            </button>); })}
          {!list.length ? <p className="px-2 py-4 text-center text-muted">{L("ไม่พบค่า", "No values", "无")}</p> : null}
        </div>
        <div className="flex gap-1.5 mt-2">
          <button onClick={() => onApply([])} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("ไม่กรอง", "All", "全部")}</button>
          <span className="flex-1" />
          <button onClick={() => onApply([...sel])} className="h-8 px-3.5 rounded-lg bg-brand text-brandInk text-[11.5px]">{L(sel.size ? `ใช้ (${sel.size})` : "ใช้", sel.size ? `Apply (${sel.size})` : "Apply", sel.size ? `应用 (${sel.size})` : "应用")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
