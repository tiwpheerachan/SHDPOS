"use client";
// =====================================================================
// ตารางแบบ Excel สำหรับหน้าร้าน (โอนย้ายสินค้า · ตรวจนับสต๊อก) — มาตรฐานเดียวกับหลังบ้าน (xgrid)
//   • หัวตารางสีธีมแถวเดียว ติดด้านบน · เลขแถว · คลิกหัวคอลัมน์ = เรียง/กรอง/ซ่อน/พอดีเนื้อหา · ลากขอบหัวเพื่อปรับกว้าง
//   • ปุ่ม ⋯ ทุกแถว + คลิกขวา = เมนูทำงาน · แตะแถว = เปิดรายละเอียด · คอลัมน์ปุ่มหลักติดขวา (แตะง่าย ≥40px)
//   • แถวรวมท้ายตาราง · เลื่อนแนวนอนเฉพาะในตาราง · ดาวน์โหลด Excel ของแถวที่กรองอยู่ (คอลัมน์ที่แสดง)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Columns3, Download, FilterX, MoreHorizontal } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { downloadExcel, stampFilename, type ExcelCol } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

export interface StoreCol<T> {
  key: string;
  label: string;
  w: number;
  type?: ColType;
  right?: boolean;
  center?: boolean;
  /** ข้อความของช่อง (ใช้เรียง/กรอง/ส่งออก) */
  text: (r: T) => string;
  /** แสดงผลพิเศษ (ไม่ระบุ = ข้อความ) */
  render?: (r: T) => React.ReactNode;
  /** ไม่ส่งออก Excel */
  noExport?: boolean;
  /** ค่าในแถวรวม */
  total?: React.ReactNode;
  /** สีหัวคอลัมน์ (ค่าเริ่มต้น = สีธีม) */
  tone?: string;
  /** ช่องนี้มีปุ่ม/ช่องกรอก — ไม่ตัดข้อความ ไม่ใส่ title */
  interactive?: boolean;
  /** ชนิดคอลัมน์ตอน "เปิดใน Excel ของแอป" (คน = ป้าย @ · สาขา/วันที่ · ลิงก์) — ไฟล์ดาวน์โหลดได้ข้อความเดิม */
  sheet?: Pick<ExcelCol<T>, "type" | "ref">;
}

/** จอแคบ (มือถือ) — ใช้แสดงเป็นการ์ดแทนตาราง */
function useNarrow(): boolean {
  const [n, setN] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)");
    const f = () => setN(m.matches); f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return n;
}

export function StoreGrid<T>({
  id, cols, rows, rowKey, actions, onRowClick, "data-guide": rowGuide, primary, rowClass, toolbar, extraRight, exportName, exportTitle, empty, maxH = "max-h-[calc(100dvh-16rem)]", defaultHidden = [], rowH = 44, sortable = true,
}: {
  id: string;
  cols: StoreCol<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  actions?: (r: T) => CtxItem[];
  /** แตะแถว (นอกปุ่ม/ช่องกรอก) */
  onRowClick?: (r: T) => void;
  /** data-guide บนทุกแถว/การ์ด (ไม่ใช่ตัวกรอบตาราง) */
  "data-guide"?: string;
  /** คอลัมน์ปุ่มหลักติดขวา */
  primary?: { label: string; w: number; render: (r: T, index: number) => React.ReactNode };
  rowClass?: (r: T) => string;
  toolbar?: React.ReactNode;
  extraRight?: React.ReactNode;
  /** ไม่ระบุ = ไม่มีปุ่มดาวน์โหลดของตาราง */
  exportName?: string;
  exportTitle?: string;
  empty?: React.ReactNode;
  maxH?: string;
  defaultHidden?: string[];
  rowH?: number;
  sortable?: boolean;
}) {
  const { L } = useI18n();
  const LS = `storegrid.${id}.hidden`;
  const [colFilters, setColFilters] = useState<ColFilters>({});
  const [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => { try { const v = localStorage.getItem(LS); return v ? JSON.parse(v) : defaultHidden; } catch { return defaultHidden; } });
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number; r: T } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const narrow = useNarrow();
  const saveHidden = (h: string[]) => { setHidden(h); try { localStorage.setItem(LS, JSON.stringify(h)); } catch { /* ไม่มีที่เก็บ */ } };

  const byKey = useMemo(() => new Map(cols.map((c) => [c.key, c])), [cols]);
  const typeOf = (k: string): ColType => byKey.get(k)?.type ?? "text";
  const text = (r: T, k: string) => byKey.get(k)?.text(r) ?? "";
  // ตัวกรองของคอลัมน์ที่ไม่มีแล้ว (เช่น Blind ซ่อนคอลัมน์ระบบ) ไม่ถูกนำมาใช้
  const liveFilters = useMemo(() => Object.fromEntries(Object.entries(colFilters).filter(([k]) => byKey.has(k))), [colFilters, byKey]);
  const shownRows = useMemo(() => {
    let r = applyColFilters(rows, liveFilters, text, typeOf);
    if (colSort && byKey.has(colSort.key)) r = [...r].sort((a, b) => { const x = text(a, colSort.key), y = text(b, colSort.key); return (typeOf(colSort.key) === "number" ? Number(x) - Number(y) : x.localeCompare(y)) * colSort.dir; });
    return r;
  }, [rows, liveFilters, colSort, byKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = cols.filter((c) => !hidden.includes(c.key));
  const W = (c: StoreCol<T>) => widths[c.key] ?? c.w;
  const totalW = shown.reduce((s, c) => s + W(c), 0) + 36 + (actions ? 44 : 0) + (primary?.w ?? 0);
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });
  const hasTotals = cols.some((c) => c.total !== undefined);
  const exportCols: ExcelCol<T>[] = shown.filter((c) => !c.noExport).map((c) => ({ key: c.key, label: c.label, map: (r: T) => (c.type === "number" ? Number(c.text(r)) || 0 : c.text(r)), ...(c.sheet ?? {}) }));

  return (
    <div className="space-y-2 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
          {extraRight}
          <span className="relative">
            <button type="button" onClick={() => setColsOpen((x) => !x)} className="h-10 px-3 rounded-xl border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5 hover:bg-surface2"><Columns3 size={14} />{L("คอลัมน์", "Columns", "列")}</button>
            {colsOpen ? (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setColsOpen(false)} />
                <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-line bg-surface shadow-xl p-1.5 max-h-80 overflow-auto">
                  {cols.map((c) => (
                    <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 text-[12.5px] rounded-md hover:bg-surface2 cursor-pointer">
                      <input type="checkbox" checked={!hidden.includes(c.key)} onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />{c.label}
                    </label>
                  ))}
                  {hidden.length ? <button type="button" onClick={() => saveHidden([])} className="w-full mt-1 px-2 py-1.5 text-left text-[12px] text-brand rounded-md hover:bg-surface2">{L("แสดงทุกคอลัมน์", "Show all columns", "显示全部列")}</button> : null}
                </div>
              </>
            ) : null}
          </span>
          {/* ดาวน์โหลด Excel ของแถวที่กรองอยู่ (คอลัมน์ที่แสดง) — หน้าร้านไม่มีลิงก์แชร์ (ข้อมูลภายในสาขา) */}
          {exportName ? <OpenInSheetButton title={exportTitle ?? exportName} columns={exportCols} rows={shownRows} /> : null}
          {exportName ? (
            <button type="button" onClick={() => downloadExcel(stampFilename(exportName), exportCols, shownRows, exportTitle)} disabled={!shownRows.length}
              className="h-10 px-3 rounded-xl bg-ink text-surface text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity">
              <Download size={15} /> {L("ดาวน์โหลด Excel", "Export Excel", "导出 Excel")}
            </button>
          ) : null}
        </span>
      </div>
      <FilterChips filters={liveFilters} label={(k) => byKey.get(k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={shownRows.length} total={rows.length} />
      {narrow ? (
        // มือถือ: การ์ดต่อแถว (คอลัมน์แรก = หัวการ์ด · ที่เหลือ = ป้าย/ค่า) — ไม่ต้องเลื่อนแนวนอน
        <div className="space-y-2">
          {shownRows.map((r, ri) => (
            <div key={rowKey(r)} data-guide={rowGuide}
              onClick={onRowClick ? (e) => { if ((e.target as HTMLElement).closest("button,a,input,select,textarea,label")) return; onRowClick(r); } : undefined}
              onContextMenu={actions ? (e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, r }); } : undefined}
              className={clsx("rounded-xl border border-line bg-surface p-3 space-y-2", onRowClick && "cursor-pointer active:bg-surface2", rowClass?.(r))}>
              <div className="flex items-start gap-2">
                <span className="text-[10.5px] text-muted tnum pt-0.5">{ri + 1}</span>
                <div className="flex-1 min-w-0 text-[13px] font-medium">{shown[0] ? (shown[0].render ? shown[0].render(r) : shown[0].text(r)) : null}</div>
                {actions ? <button type="button" onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: b.left, y: b.bottom + 2, r }); }} aria-label={L("เมนู", "Actions", "操作")} className="h-9 w-9 -mt-1 -mr-1 grid place-items-center rounded-lg text-muted hover:bg-surface2 shrink-0"><MoreHorizontal size={16} /></button> : null}
              </div>
              <dl className="grid grid-cols-3 gap-x-3 gap-y-1.5 text-[12px]">
                {shown.slice(1).map((c) => (
                  <div key={c.key} className={clsx("min-w-0", c.interactive || c.w >= 200 ? "col-span-3" : c.w >= 150 && "col-span-2")}>
                    <dt className="text-[10.5px] text-muted">{c.label}</dt>
                    <dd className="min-w-0 break-words">{c.render ? c.render(r) : (c.text(r) || <span className="text-muted/60">—</span>)}</dd>
                  </div>
                ))}
              </dl>
              {primary ? <div>{primary.render(r, ri)}</div> : null}
            </div>
          ))}
          {!shownRows.length ? <div className="py-8 text-center text-sm text-muted flex w-full justify-center items-center gap-1.5 px-4 rounded-xl border border-line bg-surface">{empty ?? <><FilterX size={14} />{L("ไม่มีรายการ", "No rows", "无数据")}</>}</div> : null}
          {hasTotals && shownRows.length ? (
            <div className="rounded-xl bg-surface2 px-3 py-2 text-[12px] flex flex-wrap gap-x-4 gap-y-1">
              <b>{L(`รวม ${shownRows.length} แถว`, `Total ${shownRows.length} rows`, `合计 ${shownRows.length} 行`)}</b>
              {shown.filter((c) => c.total !== undefined && c.total !== "").map((c) => <span key={c.key}><span className="text-muted">{c.label}:</span> <b className="tnum">{c.total}</b></span>)}
            </div>
          ) : null}
        </div>
      ) : (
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
                  className={clsx(c.tone ?? "bg-brand text-white", "relative border-b border-r border-white/10 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis", c.right ? "text-right" : c.center ? "text-center" : "text-left")}
                  title={L("คลิกเพื่อเรียง / กรอง / ซ่อน", "Click to sort / filter / hide", "点击排序 / 筛选 / 隐藏")}
                >
                  {c.label}{isActive(liveFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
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
                data-guide={rowGuide}
                onClick={onRowClick ? (e) => { if ((e.target as HTMLElement).closest("button,a,input,select,textarea,label")) return; onRowClick(r); } : undefined}
                onContextMenu={actions ? (e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, r }); } : undefined}
                className={clsx("group hover:bg-surface2/60", onRowClick && "cursor-pointer", rowClass?.(r))}
                style={{ height: rowH }}
              >
                <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 bg-surface group-hover:bg-surface2">{ri + 1}</td>
                {actions ? (
                  <td className="border-b border-r border-line/50 text-center sticky left-[36px] bg-surface group-hover:bg-surface2">
                    <button type="button" onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: b.left, y: b.bottom + 2, r }); }} title={L("เมนู", "Actions", "操作")} aria-label={L("เมนู", "Actions", "操作")}
                      className="h-9 w-9 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={16} /></button>
                  </td>
                ) : null}
                {shown.map((c) => (
                  <td key={c.key} title={c.interactive ? undefined : c.text(r)} className={clsx("border-b border-r border-line/40 px-2", c.interactive ? "py-1" : "whitespace-nowrap overflow-hidden text-ellipsis", c.right && "text-right tnum", c.center && "text-center")}>
                    {c.render ? c.render(r) : c.text(r)}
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
                  <td key={c.key} className={clsx("bg-surface2 border-t border-line px-2 whitespace-nowrap overflow-hidden text-ellipsis", c.right && "text-right tnum", c.center && "text-center")}>
                    {c.total ?? (ci === 0 ? L(`รวม ${shownRows.length} แถว`, `Total ${shownRows.length} rows`, `合计 ${shownRows.length} 行`) : "")}
                  </td>
                ))}
                {primary ? <td className="bg-surface2 border-t border-line sticky right-0" /> : null}
              </tr>
            </tfoot>
          ) : null}
        </table>
        {!shownRows.length ? (
          <div className="py-10 text-center text-sm text-muted flex w-full justify-center items-center gap-1.5 px-4">{empty ?? <><FilterX size={14} />{L("ไม่มีรายการ", "No rows", "无数据")}</>}</div>
        ) : null}
      </div>
      )}
      {menu ? (() => {
        const col = byKey.get(menu.key);
        if (!col) return null;
        return (
          <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type ?? "text"} values={rows.map((r) => col.text(r))} filter={liveFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
            onSort={sortable ? (d) => setColSort(d ? { key: col.key, dir: d } : null) : undefined} onFilter={(f) => setFilter(col.key, f)} onHide={() => saveHidden([...hidden, col.key])}
            onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(shownRows.map((r) => col.text(r)), col.label) }))} onClose={() => setMenu(null)} />
        );
      })() : null}
      {ctx && actions ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.r)} onClose={() => setCtx(null)} /> : null}
    </div>
  );
}

/** แถบ KPI แถวเดียวแบบย่อ (แตะเพื่อกรองได้) */
export function KpiStrip({ items, "data-guide": guide, className }: {
  items: { key: string; label: string; value: React.ReactNode; icon?: React.ReactNode; tone?: "neutral" | "brand" | "ok" | "warn" | "danger" | "info"; active?: boolean; onClick?: () => void; hint?: string }[];
  "data-guide"?: string;
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "bg-surface2 text-muted",
    brand: "bg-brand/12 text-brand",
    ok: "bg-ok/12 text-ok",
    warn: "bg-warn/15 text-warn",
    danger: "bg-danger/12 text-danger",
    info: "bg-info/12 text-info",
  };
  return (
    <div data-guide={guide} className={clsx("grid gap-2", className)}>
      {items.map((k) => {
        const Tag = k.onClick ? "button" : "div";
        return (
          <Tag key={k.key} type={k.onClick ? "button" : undefined} onClick={k.onClick} title={k.hint}
            className={clsx("card px-3 py-2 flex items-center gap-2.5 min-w-0 text-left transition", k.onClick && "hover:border-brand/40", k.active && "!border-brand ring-1 ring-brand/30")}>
            {k.icon ? <span className={clsx("hidden sm:grid w-8 h-8 rounded-lg place-items-center shrink-0", tones[k.tone ?? "neutral"])}>{k.icon}</span> : null}
            <span className="min-w-0 flex flex-wrap items-baseline gap-x-2">
              <span className="text-[11px] text-muted truncate">{k.label}</span>
              <span className={clsx("text-lg font-semibold tnum leading-tight truncate", k.tone && k.tone !== "neutral" && k.tone !== "brand" ? tones[k.tone].split(" ")[1] : "")}>{k.value}</span>
            </span>
          </Tag>
        );
      })}
    </div>
  );
}

/** ปุ่มทำต่อในคอลัมน์ขวา — งานของฉัน = ปุ่มเด่น · อื่น ๆ = ปุ่มเบา */
export function RowAction({ strong, onClick, children }: { strong: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={clsx("h-10 w-full px-2 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap",
        strong ? "bg-brand text-brandInk font-semibold hover:opacity-90" : "text-muted hover:text-brand hover:bg-surface2")}>
      {children}
    </button>
  );
}

/** ปุ่มตัวกรองแบบชิป + ตัวนับ */
export function CountChip({ active, onClick, label, n, alert, tone = "danger", guide }: { active: boolean; onClick: () => void; label: React.ReactNode; n?: number; alert?: boolean; tone?: "danger" | "brand"; guide?: string }) {
  const al = tone === "brand" ? { box: "border-line bg-surface text-ink hover:border-brand/50 font-semibold", n: "bg-brand text-white" } : { box: "border-danger/40 text-danger bg-danger/5 hover:bg-danger/10", n: "bg-danger text-white" };
  return (
    <button type="button" data-guide={guide} onClick={onClick} aria-pressed={active}
      className={clsx("h-10 px-3 rounded-xl border text-[12.5px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0",
        active ? "bg-brand text-white border-brand" : alert && n ? al.box : "border-line bg-surface text-ink hover:border-brand/50")}>
      {label}
      {n !== undefined ? <span className={clsx("min-w-[20px] h-5 px-1.5 rounded-full grid place-items-center text-[10.5px] font-semibold tnum", active ? "bg-white/25 text-white" : alert && n ? al.n : n ? "bg-surface2 text-ink" : "bg-surface2 text-muted")}>{n}</span> : null}
    </button>
  );
}
