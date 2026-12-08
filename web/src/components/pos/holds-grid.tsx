"use client";
// =====================================================================
// ตารางแบบ Excel สำหรับหน้าหน้าร้าน (พักบิล / คืนสินค้า) — มาตรฐานเดียวกับหลังบ้าน (xgrid)
//   • หัวตารางสีธีมแถวเดียว ติดด้านบน · เลขแถว · คลิกหัวคอลัมน์ = เรียง/กรอง/ซ่อน/พอดีเนื้อหา
//   • ปุ่ม ⋯ ทุกแถว + คลิกขวา = เมนูทำงาน · คอลัมน์ปุ่มหลักติดขวา (แตะง่าย ≥40px)
//   • แถวรวมท้ายตาราง · เลื่อนแนวนอนเฉพาะในตาราง · ดาวน์โหลด Excel ของแถวที่กรองอยู่
// =====================================================================
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Columns3, FilterX, MoreHorizontal } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { ExportShareBar } from "@/components/admin/export-share";
import { stampFilename } from "@/lib/export";

export interface GridCol<T> {
  key: string;
  label: string;
  w: number;
  type?: ColType;
  right?: boolean;
  /** ข้อความของช่อง (ใช้เรียง/กรอง/ส่งออก) */
  text: (r: T) => string;
  /** แสดงผลพิเศษ (ไม่ระบุ = ข้อความ) */
  render?: (r: T) => React.ReactNode;
  /** ไม่ส่งออก Excel (เช่น เบอร์โทรลูกค้า) */
  noExport?: boolean;
  /** ค่าในแถวรวม */
  total?: string;
  /** สีหัวคอลัมน์ (ค่าเริ่มต้น = สีธีม) */
  tone?: string;
}

export function PosGrid<T>({
  id, cols, rows, rowKey, actions, onOpen, primary, rowClass, toolbar, exportName, exportTitle, share = false, empty, maxH = "max-h-[62vh]", firstGuide, openKey, defaultHidden = [],
}: {
  id: string;
  cols: GridCol<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  actions?: (r: T) => CtxItem[];
  onOpen?: (r: T) => void;
  /** คอลัมน์ปุ่มหลักติดขวา */
  primary?: { label: string; w: number; render: (r: T, index: number) => React.ReactNode };
  rowClass?: (r: T) => string;
  toolbar?: React.ReactNode;
  exportName: string;
  exportTitle?: string;
  share?: boolean;
  empty?: string;
  maxH?: string;
  /** data-guide บนช่องแรกที่กดเปิดได้ (ใส่ทุกแถว) */
  firstGuide?: string;
  /** คอลัมน์ที่กดเปิดรายการได้ (ค่าเริ่มต้น = คอลัมน์แรกที่แสดง) */
  openKey?: string;
  /** คอลัมน์ที่ซ่อนไว้ตั้งต้น (เปิดได้จากปุ่มคอลัมน์) */
  defaultHidden?: string[];
}) {
  const { L } = useI18n();
  const LS = `posgrid.${id}.hidden`;
  const [colFilters, setColFilters] = useState<ColFilters>({});
  const [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => { try { const v = localStorage.getItem(LS); return v ? JSON.parse(v) : defaultHidden; } catch { return defaultHidden; } });
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number; r: T } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const saveHidden = (h: string[]) => { setHidden(h); try { localStorage.setItem(LS, JSON.stringify(h)); } catch { /* ไม่มีที่เก็บ */ } };

  const byKey = useMemo(() => new Map(cols.map((c) => [c.key, c])), [cols]);
  const typeOf = (k: string): ColType => byKey.get(k)?.type ?? "text";
  const text = (r: T, k: string) => byKey.get(k)?.text(r) ?? "";
  const shownRows = useMemo(() => {
    let r = applyColFilters(rows, colFilters, text, typeOf);
    if (colSort) r = [...r].sort((a, b) => { const x = text(a, colSort.key), y = text(b, colSort.key); return (typeOf(colSort.key) === "number" ? Number(x) - Number(y) : x.localeCompare(y)) * colSort.dir; });
    return r;
  }, [rows, colFilters, colSort, byKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = cols.filter((c) => !hidden.includes(c.key));
  const W = (c: GridCol<T>) => widths[c.key] ?? c.w;
  const totalW = shown.reduce((s, c) => s + W(c), 0) + 36 + (actions ? 44 : 0) + (primary?.w ?? 0);
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });
  const hasTotals = cols.some((c) => c.total !== undefined);
  const exportCols = shown.filter((c) => !c.noExport).map((c) => ({ key: c.key, label: c.label, map: (r: T) => (c.type === "number" ? Number(c.text(r)) || 0 : c.text(r)) }));

  return (
    <div className="space-y-2 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
          <span className="relative">
            <button type="button" onClick={() => setColsOpen((x) => !x)} className="h-10 px-3 rounded-xl border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5"><Columns3 size={14} />{L("คอลัมน์", "Columns", "列")}</button>
            {colsOpen ? (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-line bg-surface shadow-xl p-1.5 max-h-80 overflow-auto" onMouseLeave={() => setColsOpen(false)}>
                {cols.map((c) => (
                  <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 text-[12.5px] rounded-md hover:bg-surface2 cursor-pointer">
                    <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />{c.label}
                  </label>
                ))}
              </div>
            ) : null}
          </span>
          <ExportShareBar filename={stampFilename(exportName)} title={exportTitle} columns={exportCols} rows={shownRows} share={share} />
        </span>
      </div>
      <FilterChips filters={colFilters} label={(k) => byKey.get(k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={shownRows.length} total={rows.length} />
      <div className={clsx("overflow-auto rounded-xl border border-line bg-surface", maxH)}>
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: "100%", minWidth: totalW }}>
          <colgroup>
            <col style={{ width: 36 }} />
            {actions ? <col style={{ width: 44 }} /> : null}
            {shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}
            {primary ? <col style={{ width: primary.w }} /> : null}
          </colgroup>
          <thead className="sticky top-0 z-10">
            <tr style={{ height: 38 }}>
              <th className="bg-brand text-white/60 text-[10px] font-normal border-b border-white/10 sticky left-0 z-20">#</th>
              {actions ? <th className="bg-brand border-b border-white/10 sticky left-[36px] z-20" /> : null}
              {shown.map((c) => (
                <th
                  key={c.key}
                  onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
                  className={clsx(c.tone ?? "bg-brand text-white", "relative border-b border-r border-white/10 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis", c.right ? "text-right" : "text-left")}
                  title={L("คลิกเพื่อเรียง / กรอง / ซ่อน", "Click to sort / filter / hide", "点击排序 / 筛选 / 隐藏")}
                >
                  {c.label}{isActive(colFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
                  <span
                    onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(56, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-white/25"
                  />
                </th>
              ))}
              {primary ? <th className="bg-brand text-white border-b border-white/10 px-2 text-left font-semibold text-[11.5px] sticky right-0 z-20">{primary.label}</th> : null}
            </tr>
          </thead>
          <tbody>
            {shownRows.map((r, ri) => (
              <tr
                key={rowKey(r)}
                onDoubleClick={() => onOpen?.(r)}
                onContextMenu={actions ? (e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, r }); } : undefined}
                className={clsx("group hover:bg-surface2/60", rowClass?.(r))}
                style={{ height: 44 }}
              >
                <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 bg-surface group-hover:bg-surface2">{ri + 1}</td>
                {actions ? (
                  <td className="border-b border-r border-line/50 text-center sticky left-[36px] bg-surface group-hover:bg-surface2">
                    <button type="button" onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: b.left, y: b.bottom + 2, r }); }} title={L("เมนู", "Actions", "操作")} aria-label={L("เมนู", "Actions", "操作")}
                      className="h-9 w-9 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={16} /></button>
                  </td>
                ) : null}
                {shown.map((c, ci) => (
                  <td key={c.key} title={c.text(r)} className={clsx("border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis", c.right && "text-right tnum")}>
                    {(openKey ? c.key === openKey : ci === 0) && onOpen ? (
                      <button type="button" data-guide={firstGuide} onClick={() => onOpen(r)} className="w-full text-left truncate hover:text-brand hover:underline">{c.render ? c.render(r) : c.text(r)}</button>
                    ) : c.render ? c.render(r) : c.text(r)}
                  </td>
                ))}
                {primary ? (
                  <td className="border-b border-line/50 px-1.5 sticky right-0 bg-surface group-hover:bg-surface2 shadow-[-6px_0_8px_-8px_rgb(0_0_0/0.25)]">{primary.render(r, ri)}</td>
                ) : null}
              </tr>
            ))}
          </tbody>
          {hasTotals && shownRows.length ? (
            <tfoot className="sticky bottom-0 z-10">
              <tr style={{ height: 38 }} className="font-semibold">
                <td className="bg-surface2 border-t border-line sticky left-0" />
                {actions ? <td className="bg-surface2 border-t border-line sticky left-[36px]" /> : null}
                {shown.map((c, ci) => (
                  <td key={c.key} className={clsx("bg-surface2 border-t border-line px-2 whitespace-nowrap overflow-hidden text-ellipsis", c.right && "text-right tnum")}>
                    {c.total ?? (ci === 0 ? L(`รวม ${shownRows.length} แถว`, `Total ${shownRows.length} rows`, `合计 ${shownRows.length} 行`) : "")}
                  </td>
                ))}
                {primary ? <td className="bg-surface2 border-t border-line sticky right-0" /> : null}
              </tr>
            </tfoot>
          ) : null}
        </table>
        {!shownRows.length ? (
          <p className="py-10 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5 px-4"><FilterX size={14} />{empty ?? L("ไม่มีรายการ", "No rows", "无数据")}</p>
        ) : null}
      </div>
      {menu ? (() => {
        const col = byKey.get(menu.key)!;
        return (
          <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type ?? "text"} values={rows.map((r) => col.text(r))} filter={colFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
            onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)} onFilter={(f) => setFilter(col.key, f)} onHide={() => saveHidden([...hidden, col.key])}
            onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(shownRows.map((r) => col.text(r)), col.label) }))} onClose={() => setMenu(null)} />
        );
      })() : null}
      {ctx && actions ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.r)} onClose={() => setCtx(null)} /> : null}
    </div>
  );
}

/** ป้าย "ขาดอะไร" แบบย่อในช่องตาราง */
export function MissingCell({ missing, okLabel }: { missing: string[]; okLabel: string }) {
  if (!missing.length) return <span className="inline-flex items-center gap-1 px-2 h-6 rounded-full bg-ok/12 text-ok text-[11px] font-medium">✓ {okLabel}</span>;
  return (
    <span className="inline-flex items-center gap-1 min-w-0">
      {missing.slice(0, 3).map((m) => <span key={m} className="px-1.5 h-6 inline-flex items-center rounded-full bg-danger/10 text-danger text-[11px] font-medium shrink-0">{m}</span>)}
      {missing.length > 3 ? <span className="text-[11px] text-muted">+{missing.length - 3}</span> : null}
    </span>
  );
}
