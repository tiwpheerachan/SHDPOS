"use client";
// =====================================================================
// ตารางแบบ Excel สำหรับหน้า "รอรับของ" และ "ใบเสนอราคา" (หน้าร้าน) — มาตรฐานเดียวกับหลังบ้าน (xgrid)
//   • หัวตารางสีธีมแถวเดียว ติดด้านบน · เลขแถว · คลิกหัวคอลัมน์ = เรียง/กรอง/ซ่อน/พอดีเนื้อหา · ลากขอบหัวเพื่อปรับกว้าง
//   • คลิกแถว = เปิดรายละเอียด · ปุ่ม ⋯ + คลิกขวา = เมนูทำงาน · คอลัมน์ปุ่มหลักติดขวา (แตะง่าย ≥40px)
//   • แถวรวมท้ายตาราง · เลื่อนแนวนอนเฉพาะในตาราง · ดาวน์โหลด Excel ของแถวที่กรองอยู่ + คอลัมน์ที่แสดง
//   (แยกจาก holds-grid เพื่อใส่ data-guide ของหน้าเหล่านี้ได้ตรงจุด — คู่มือในแอปชี้ที่ปุ่มส่งออก/แถว)
// =====================================================================
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Columns3, FilterX, MoreHorizontal } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { ExportShareBar } from "@/components/admin/export-share";
import { stampFilename } from "@/lib/export";

export interface SheetCol<T> {
  key: string;
  label: string;
  w: number;
  type?: ColType;
  right?: boolean;
  /** ข้อความของช่อง (ใช้เรียง/กรอง/ส่งออก) — วันที่เป็น YYYY-MM-DD */
  text: (r: T) => string;
  render?: (r: T) => React.ReactNode;
  /** ไม่ส่งออก Excel (เช่น เบอร์โทรลูกค้า) */
  noExport?: boolean;
  /** ค่าในแถวรวม */
  total?: string;
  /** ค่าที่ใช้เรียง (ถ้าต่างจากข้อความ) */
  sort?: (r: T) => number | string;
}

export function SheetGrid<T>({
  id, cols, rows, rowKey, actions, onOpen, primary, rowClass, rowTone, toolbar, exportName, exportTitle, exportWrap, rowGuide, empty, maxH = "max-h-[calc(100dvh-16rem)]", defaultHidden = [],
}: {
  id: string;
  cols: SheetCol<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  actions?: (r: T) => CtxItem[];
  onOpen?: (r: T) => void;
  primary?: { label: string; w: number; render: (r: T, index: number) => React.ReactNode };
  rowClass?: (r: T) => string;
  /** สีพื้นแถว (ทึบ — ใช้กับช่องที่ติดซ้าย/ขวาได้) */
  rowTone?: (r: T) => "danger" | "warn" | "ok" | null | undefined;
  toolbar?: React.ReactNode;
  exportName: string;
  exportTitle?: string;
  /** ห่อปุ่มดาวน์โหลด (เช่น ใส่ data-guide ของหน้า) */
  exportWrap?: (node: React.ReactNode) => React.ReactNode;
  /** data-guide บนทุกแถว */
  rowGuide?: string;
  empty?: string;
  maxH?: string;
  defaultHidden?: string[];
}) {
  const { L } = useI18n();
  const LS = `sheetgrid.${id}.hidden`;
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
    if (colSort) {
      const c = byKey.get(colSort.key);
      const val = (x: T) => (c?.sort ? c.sort(x) : typeOf(colSort.key) === "number" ? Number(text(x, colSort.key)) || 0 : text(x, colSort.key));
      r = [...r].sort((a, b) => { const x = val(a), y = val(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * colSort.dir; });
    }
    return r;
  }, [rows, colFilters, colSort, byKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = cols.filter((c) => !hidden.includes(c.key));
  const W = (c: SheetCol<T>) => widths[c.key] ?? c.w;
  const totalW = shown.reduce((s, c) => s + W(c), 0) + 40 + (actions ? 44 : 0) + (primary?.w ?? 0);
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });
  const hasTotals = cols.some((c) => c.total !== undefined);
  const exportCols = shown.filter((c) => !c.noExport).map((c) => ({ key: c.key, label: c.label, map: (r: T) => (c.type === "number" ? Number(c.text(r)) || 0 : c.text(r)) }));
  const hiddenCount = cols.filter((c) => hidden.includes(c.key)).length;

  return (
    <div className="space-y-2 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
          <span className="relative">
            <button type="button" onClick={() => setColsOpen((x) => !x)} className="h-10 px-3 rounded-xl border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5 hover:bg-surface2">
              <Columns3 size={14} />{L("คอลัมน์", "Columns", "列")}{hiddenCount ? <span className="text-[10.5px] text-muted tnum">−{hiddenCount}</span> : null}
            </button>
            {colsOpen ? (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setColsOpen(false)} />
                <div className="absolute right-0 top-11 z-30 w-60 rounded-xl border border-line bg-surface shadow-pop p-1.5 max-h-80 overflow-auto">
                  {cols.map((c) => (
                    <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 text-[12.5px] rounded-md hover:bg-surface2 cursor-pointer">
                      <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />{c.label}
                    </label>
                  ))}
                  {hiddenCount ? <button type="button" onClick={() => saveHidden([])} className="w-full text-left px-2 py-1.5 text-[12px] text-brand hover:underline">{L("แสดงทุกคอลัมน์", "Show all columns", "显示全部列")}</button> : null}
                </div>
              </>
            ) : null}
          </span>
          {(exportWrap ?? ((n: React.ReactNode) => n))(<ExportShareBar filename={stampFilename(exportName)} title={exportTitle} columns={exportCols} rows={shownRows} share={false} />)}
        </span>
      </div>
      <FilterChips filters={colFilters} label={(k) => byKey.get(k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={shownRows.length} total={rows.length} />
      <div className={clsx("overflow-auto rounded-xl border border-line bg-surface", maxH)}>
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: "100%", minWidth: totalW }}>
          <colgroup>
            <col style={{ width: 40 }} />
            {actions ? <col style={{ width: 44 }} /> : null}
            {shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}
            {primary ? <col style={{ width: primary.w }} /> : null}
          </colgroup>
          <thead className="sticky top-0 z-10">
            <tr style={{ height: 38 }}>
              <th className="bg-brand text-white/60 text-[10px] font-normal border-b border-white/10 sm:sticky left-0 z-20">#</th>
              {actions ? <th className="bg-brand border-b border-white/10 sm:sticky left-[40px] z-20" /> : null}
              {shown.map((c) => (
                <th
                  key={c.key}
                  onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
                  onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, key: c.key }); }}
                  className={clsx("bg-brand text-white relative border-b border-r border-white/10 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis", c.right ? "text-right" : "text-left")}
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
              {primary ? <th className="bg-brand text-white border-b border-white/10 px-2 text-left font-semibold text-[11.5px] sm:sticky right-0 z-20">{primary.label}</th> : null}
            </tr>
          </thead>
          <tbody>
            {shownRows.map((r, ri) => { const tone = rowTone?.(r); const bg = tone ? { background: `linear-gradient(rgb(var(--c-${tone}) / 0.08), rgb(var(--c-${tone}) / 0.08)), rgb(var(--c-surface))` } : undefined; const cell = tone ? "group-hover:brightness-95 dark:group-hover:brightness-125" : "bg-surface group-hover:bg-surface2"; return (
              <tr
                key={rowKey(r)}
                data-guide={rowGuide}
                onClick={(e) => { if (onOpen && !(e.target as HTMLElement).closest("button,a,input,select,label")) onOpen(r); }}
                onContextMenu={actions ? (e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, r }); } : undefined}
                className={clsx("group", onOpen && "cursor-pointer", rowClass?.(r))}
                style={{ height: 46 }}
              >
                <td style={bg} className={clsx("border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sm:sticky left-0", cell, tone && "font-semibold", tone === "danger" && "!text-danger", tone === "warn" && "!text-warn")}>{ri + 1}</td>
                {actions ? (
                  <td style={bg} className={clsx("border-b border-r border-line/50 text-center sm:sticky left-[40px]", cell)}>
                    <button type="button" onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: b.left, y: b.bottom + 2, r }); }} title={L("เมนู", "Actions", "操作")} aria-label={L("เมนู", "Actions", "操作")}
                      className="h-9 w-9 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={16} /></button>
                  </td>
                ) : null}
                {shown.map((c) => (
                  <td key={c.key} style={bg} title={c.text(r)} className={clsx(cell, "border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis", c.right && "text-right tnum")}>
                    {c.render ? c.render(r) : c.text(r) || <span className="text-muted">—</span>}
                  </td>
                ))}
                {primary ? (
                  <td style={bg} className={clsx("border-b border-line/50 px-1.5 sm:sticky right-0 shadow-[-6px_0_8px_-8px_rgb(0_0_0/0.25)]", cell)}>{primary.render(r, ri)}</td>
                ) : null}
              </tr>
            ); })}
          </tbody>
          {hasTotals && shownRows.length ? (
            <tfoot className="sticky bottom-0 z-10">
              <tr style={{ height: 38 }} className="font-semibold">
                <td className="bg-surface2 border-t border-line sm:sticky left-0" />
                {actions ? <td className="bg-surface2 border-t border-line sm:sticky left-[40px]" /> : null}
                {shown.map((c, ci) => (
                  <td key={c.key} className={clsx("bg-surface2 border-t border-line px-2 whitespace-nowrap overflow-hidden text-ellipsis", c.right && "text-right tnum")}>
                    {c.total ?? (ci === 0 ? L(`รวม ${shownRows.length} แถว`, `Total ${shownRows.length} rows`, `合计 ${shownRows.length} 行`) : "")}
                  </td>
                ))}
                {primary ? <td className="bg-surface2 border-t border-line sm:sticky right-0" /> : null}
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

/** แถบ KPI ย่อแถวเดียว (เลื่อนแนวนอนเองบนมือถือ ไม่ดันทั้งหน้า) */
export function KpiStrip({ items, guide }: { items: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "danger" | "warn" | "ok" | "brand"; icon?: React.ReactNode; onClick?: () => void; active?: boolean }[]; guide?: string }) {
  return (
    <div data-guide={guide} className="flex gap-2 overflow-x-auto pb-0.5 -mb-0.5 [scrollbar-width:none]">
      {items.map((k) => {
        const toneText = k.tone === "danger" ? "text-danger" : k.tone === "warn" ? "text-warn" : k.tone === "ok" ? "text-ok" : k.tone === "brand" ? "text-brand" : "";
        const toneBg = k.tone === "danger" ? "bg-danger/12 text-danger" : k.tone === "warn" ? "bg-warn/15 text-warn" : k.tone === "ok" ? "bg-ok/12 text-ok" : "bg-lavender/25 text-ink";
        const Tag = k.onClick ? "button" : "div";
        return (
          <Tag key={k.label} type={k.onClick ? "button" : undefined} onClick={k.onClick}
            className={clsx("card shrink-0 sm:shrink sm:flex-1 min-w-[150px] px-3 py-2 flex items-center gap-2.5 text-left", k.onClick && "hover:border-brand/40", k.active && "!border-brand ring-1 ring-brand/30", k.tone === "danger" && "!border-danger/35")}>
            {k.icon ? <span className={clsx("w-8 h-8 rounded-lg grid place-items-center shrink-0", toneBg)}>{k.icon}</span> : null}
            <span className="min-w-0">
              <span className="block text-[11px] text-muted truncate">{k.label}</span>
              <span className={clsx("block text-lg font-semibold tnum leading-tight truncate", toneText)}>{k.value}{k.sub ? <span className="text-[11px] font-normal text-muted ml-1.5">{k.sub}</span> : null}</span>
            </span>
          </Tag>
        );
      })}
    </div>
  );
}

/** ปุ่มกรองแบบชิปพร้อมจำนวน */
export function CountChips<V extends string>({ value, onChange, options, guide }: { value: V; onChange: (v: V) => void; options: { value: V; label: string; count?: number; tone?: "danger" | "warn" | "ok" }[]; guide?: string }) {
  return (
    <div data-guide={guide} className="inline-flex flex-wrap items-center gap-1">
      {options.map((o) => {
        const on = o.value === value;
        const badge = o.tone === "danger" ? "bg-danger/15 text-danger" : o.tone === "warn" ? "bg-warn/18 text-warn" : o.tone === "ok" ? "bg-ok/15 text-ok" : "bg-surface2 text-muted";
        return (
          <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={on}
            className={clsx("h-10 px-3 rounded-xl border text-[12.5px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors", on ? "border-brand bg-brand/10 text-brand font-semibold" : "border-line bg-surface hover:bg-surface2")}>
            {o.label}
            {o.count !== undefined ? <span className={clsx("min-w-[20px] h-5 px-1.5 rounded-full grid place-items-center text-[10.5px] font-semibold tnum", on ? "bg-brand text-white" : o.count ? badge : "bg-surface2 text-muted")}>{o.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
