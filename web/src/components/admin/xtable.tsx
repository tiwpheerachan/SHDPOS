"use client";
// =====================================================================
// ตารางคอลัมน์มาตรฐานหลังบ้าน (กะทัดรัด · หัวสีตามธีมแถวเดียว) — ใช้ชุดเครื่องมือ xgrid เดียวกับทุกตาราง
//   หัวคอลัมน์: เรียง · กรองตามเงื่อนไข/ค่า · ซ่อน · พอดีเนื้อหา · ลากปรับกว้าง · แถบตัวกรองที่ใช้อยู่ · ยกเลิกซ่อน
//   แถว: คลิก = เจาะดู (onRow) · คลิกขวา = เมนู (ctx) · คอลัมน์ actions ปักขวา
// =====================================================================
import { useMemo, useState } from "react";
import { Eye, FilterX } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";

export type XCol<T> = { key: string; label: string; type?: ColType; right?: boolean; width?: number; text: (r: T) => string; render?: (r: T) => React.ReactNode; hidden?: boolean };

export function XTable<T>({ rows, cols, rowKey, onRow, ctx, actions, empty, guide, maxH = "68vh", footer, totals, pageSize }: {
  rows: T[]; cols: XCol<T>[]; rowKey: (r: T) => string; onRow?: (r: T) => void; ctx?: (r: T) => CtxItem[]; actions?: (r: T) => React.ReactNode;
  empty?: React.ReactNode; guide?: string; maxH?: string; footer?: React.ReactNode;
  /** แถวรวมท้ายตาราง ตามคอลัมน์ที่แสดงอยู่ (ซ่อนคอลัมน์แล้วยังตรง) — รับแถวที่ผ่านตัวกรองหัวคอลัมน์ คืนค่าต่อคอลัมน์ */
  totals?: (view: T[]) => Record<string, React.ReactNode>;
  /** ตารางใหญ่: แสดงทีละ N แถว + ปุ่มแสดงเพิ่ม (ตัวกรอง/เรียงยังคิดจากทุกแถว) */
  pageSize?: number;
}) {
  const { L } = useI18n();
  const [filters, setFilters] = useState<ColFilters>({}), [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => cols.filter((c) => c.hidden).map((c) => c.key)), [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null), [cm, setCm] = useState<{ x: number; y: number; r: T } | null>(null);
  const shown = cols.filter((c) => !hidden.includes(c.key));
  const typeOf = (k: string) => cols.find((c) => c.key === k)?.type ?? "text";
  const textOf = (r: T, k: string) => cols.find((c) => c.key === k)?.text(r) ?? "";
  const view = useMemo(() => {
    const f = applyColFilters(rows, filters, textOf, typeOf);
    if (!sort) return f;
    const num = typeOf(sort.key) === "number";
    return [...f].sort((a, b) => { const x = textOf(a, sort.key), y = textOf(b, sort.key); return (num ? Number(x || 0) - Number(y || 0) : x.localeCompare(y)) * sort.dir; });
  }, [rows, filters, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const [limit, setLimit] = useState(pageSize ?? 0);
  const page = pageSize && limit < view.length ? view.slice(0, limit) : view;
  const tot = totals && view.length ? totals(view) : null;
  const W = (c: XCol<T>) => widths[c.key] ?? c.width ?? 120;
  const total = 36 + shown.reduce((a, c) => a + W(c), 0) + (actions ? 120 : 0);
  const setFilter = (k: string, f: ColFilter | null) => setFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <FilterChips filters={filters} label={(k) => cols.find((c) => c.key === k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setFilters({})} count={view.length} total={rows.length} />
        {hidden.length ? <button onClick={() => setHidden([])} className="text-[11.5px] text-brand inline-flex items-center gap-1 hover:underline"><Eye size={12} />{L(`แสดงคอลัมน์ที่ซ่อน (${hidden.length})`, `Show hidden columns (${hidden.length})`, `显示隐藏列 (${hidden.length})`)}</button> : null}
      </div>
      <div data-guide={guide} className="overflow-auto rounded-xl border border-line bg-surface" style={{ maxHeight: maxH }}>
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: total, minWidth: "100%" }}>
          <colgroup><col style={{ width: 36 }} />{shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}{actions ? <col style={{ width: 120 }} /> : null}</colgroup>
          <thead className="sticky top-0 z-10"><tr style={{ height: 34 }}>
            <th className="bg-brand border-b border-white/10 sticky left-0 z-20 text-white/70 text-[10.5px]">#</th>
            {shown.map((c) => <th key={c.key} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }} onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, key: c.key }); }}
              className={`bg-brand text-white relative border-b border-r border-white/10 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right" : "text-left"}`}>
              {c.label}{isActive(filters[c.key]) ? " ⏷" : ""}{sort?.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
              <span onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(60, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-white/25" /></th>)}
            {actions ? <th className="bg-brand border-b border-white/10 sticky right-0 z-20" /> : null}
          </tr></thead>
          <tbody>
            {page.map((r, i) => (
              <tr key={rowKey(r)} tabIndex={onRow ? 0 : undefined} onClick={onRow ? () => onRow(r) : undefined} onKeyDown={onRow ? (e) => { if (e.key === "Enter") onRow(r); } : undefined}
                onContextMenu={ctx ? (e) => { e.preventDefault(); setCm({ x: e.clientX, y: e.clientY, r }); } : undefined}
                className={`group ${onRow ? "cursor-pointer" : ""} hover:bg-surface2/60`} style={{ height: 36 }}>
                <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 bg-surface group-hover:bg-surface2">{i + 1}</td>
                {shown.map((c) => <td key={c.key} title={c.text(r)} className={`border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""}`}>{c.render ? c.render(r) : c.text(r)}</td>)}
                {actions ? <td className="border-b border-line/40 px-1 sticky right-0 bg-surface group-hover:bg-surface2" onClick={(e) => e.stopPropagation()}><div className="flex justify-end gap-1">{actions(r)}</div></td> : null}
              </tr>))}
          </tbody>
          {footer ? <tfoot className="sticky bottom-0">{footer}</tfoot> : tot ? <tfoot className="sticky bottom-0 z-10"><tr style={{ height: 34 }} className="font-semibold">
            <td className="bg-surface2 border-t border-line sticky left-0 text-center text-[10.5px] text-muted">Σ</td>
            {shown.map((c) => <td key={c.key} className={`bg-surface2 border-t border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""}`}>{tot[c.key] ?? ""}</td>)}
            {actions ? <td className="bg-surface2 border-t border-line sticky right-0" /> : null}
          </tr></tfoot> : null}
        </table>
        {page.length < view.length ? <button onClick={() => setLimit((n) => n + (pageSize ?? 200))} className="w-full py-2 text-[12px] text-brand hover:bg-surface2 border-t border-line">{L(`แสดงเพิ่ม (${page.length.toLocaleString()} จาก ${view.length.toLocaleString()} แถว)`, `Show more (${page.length.toLocaleString()} of ${view.length.toLocaleString()} rows)`, `显示更多（${page.length.toLocaleString()} / ${view.length.toLocaleString()} 行）`)}</button> : null}
        {!view.length ? (rows.length ? <p className="py-10 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5"><FilterX size={14} />{L("ไม่พบแถวตามตัวกรอง", "No rows match the filters", "没有符合筛选的行")}</p> : empty ?? null) : null}
      </div>
      {menu ? (() => { const c = cols.find((x) => x.key === menu.key)!; return (
        <ColumnMenu x={menu.x} y={menu.y} label={c.label} type={c.type ?? "text"} values={rows.map((r) => c.text(r))} filter={filters[c.key]} sortDir={sort?.key === c.key ? sort.dir : null}
          onSort={(d) => setSort(d ? { key: c.key, dir: d } : null)} onFilter={(f) => setFilter(c.key, f)} onHide={() => setHidden((h) => [...h, c.key])}
          onAutoFit={() => setWidths((w) => ({ ...w, [c.key]: fitWidth(view.map((r) => c.text(r)), c.label) }))} onClose={() => setMenu(null)} />); })() : null}
      {cm && ctx ? <ContextMenu x={cm.x} y={cm.y} items={ctx(cm.r)} onClose={() => setCm(null)} /> : null}
    </div>
  );
}
