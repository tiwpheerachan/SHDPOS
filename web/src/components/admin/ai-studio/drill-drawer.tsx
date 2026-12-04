"use client";
import { tx } from "@/lib/ai/studio/i18n";
import { tr } from "@/lib/i18n/tr";
// =====================================================================
// AI Studio — ลิ้นชักเจาะข้อมูล: กดส่วนไหนของกราฟ → ดูข้อมูลของส่วนนั้น
//   KPI ของส่วนนั้น · แยกย่อยตามมิติอื่น (กดเจาะลึกต่อได้) · แนวโน้ม · รายการจริง (บิล/สินค้า/สต๊อก) · กรองทั้งแดชบอร์ด
// =====================================================================
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, Filter as FilterIcon, ChevronRight, ExternalLink, Layers } from "lucide-react";
import { runQuery, matches } from "@/lib/ai/studio/query";
import type { Dataset, Filter, Measure, Row } from "@/lib/ai/studio/types";
import { fmtVal, label, COLORS } from "./widget-view";

const PRIMARY: Record<string, string[]> = { sales_bills: ["net", "units", "discount"], sales_lines: ["amount", "qty", "discount"], stock: ["available", "retail_value", "sold_30d"], customers: ["spend", "orders"] };

export function DrillDrawer({ ds, base, crumbs, onClose, onApplyGlobal }: {
  ds: Dataset; base: Filter[]; crumbs: string[]; onClose: () => void; onApplyGlobal: (f: Filter[]) => void;
}) {
  const [stack, setStack] = useState<{ filters: Filter[]; label: string }[]>([]);
  const filters = useMemo(() => [...base, ...stack.flatMap((s) => s.filters)], [base, stack]);
  const path = [...crumbs, ...stack.map((s) => s.label)];
  const used = new Set(filters.map((f) => f.field));
  const meas = useMemo(() => {
    const order = PRIMARY[ds.id] ?? [];
    return ds.fields.filter((f) => f.role === "measure").sort((a, b) => (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99)).slice(0, 3);
  }, [ds]);
  const idf = ds.fields.find((f) => f.role === "id");
  const saleF: Filter[] = ds.fields.some((f) => f.key === "is_sale") ? [{ field: "is_sale", op: "eq", value: true }] : [];
  const mainM: Measure = meas[0] ? { as: "v", agg: meas[0].unit === "days" ? "median" : "sum", field: meas[0].key, unit: meas[0].unit } : { as: "v", agg: "count" };

  const kpis = useMemo(() => {
    try {
      const ms: Measure[] = [...meas.map((m) => ({ as: m.key, agg: (m.unit === "days" ? "median" : "sum") as Measure["agg"], field: m.key, label: m.label, unit: m.unit })), ...(idf ? [{ as: "__n", agg: "count_distinct" as const, field: idf.key, label: tr(`จำนวน${idf.label}`, `Count of ${tx(idf.label)}`, `${tx(idf.label)}数量`), unit: "count" as const }] : [{ as: "__n", agg: "count" as const, label: tr("จำนวนแถว", "Row count", "行数"), unit: "count" as const }])];
      const r = runQuery(ds, { dataset: ds.id, filters: [...filters, ...saleF], measures: ms });
      const all = runQuery(ds, { dataset: ds.id, filters: saleF, measures: ms });
      return ms.map((m) => ({ label: m.label ?? m.as, v: Number(r.rows[0]?.[m.as] ?? 0), share: Number(all.rows[0]?.[m.as]) ? (Number(r.rows[0]?.[m.as] ?? 0) / Number(all.rows[0]?.[m.as])) * 100 : null, unit: m.unit }));
    } catch { return []; }
  }, [ds, filters, meas, idf]); // eslint-disable-line react-hooks/exhaustive-deps

  // มิติที่น่าแยกย่อย: ยังไม่ได้กรอง · มีหลายค่า (2–40)
  const breakdowns = useMemo(() => ds.fields.filter((f) => f.role === "dimension" && f.type !== "boolean" && !used.has(f.key)).map((f) => {
    try {
      const r = runQuery(ds, { dataset: ds.id, filters: [...filters, ...saleF], groupBy: [{ field: f.key }], measures: [mainM], limit: 8, others: true });
      return r.rowCount >= 2 && r.rowCount <= 40 ? { f, r } : null;
    } catch { return null; }
  }).filter((x): x is NonNullable<typeof x> => !!x).slice(0, 4), [ds, filters, used, mainM]); // eslint-disable-line react-hooks/exhaustive-deps

  const trend = useMemo(() => {
    if (!ds.timeField || used.has(ds.timeField)) return null;
    try {
      const days = ds.range ? (+new Date(ds.range.to) - +new Date(ds.range.from)) / 86400_000 : 30;
      return runQuery(ds, { dataset: ds.id, filters: [...filters, ...saleF], groupBy: [{ field: ds.timeField, bucket: days > 120 ? "month" : days > 45 ? "week" : "day" }], measures: [mainM] });
    } catch { return null; }
  }, [ds, filters, used, mainM]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    const fs = ds.fields;
    const ok = (r: Row) => filters.every((f) => { try { return matches(r, f); } catch { return false; } });
    const inRange = (r: Row) => !ds.timeField || !ds.range || (String(r[ds.timeField]) >= ds.range.from && String(r[ds.timeField]) <= ds.range.to + "￿");
    const list = ds.rows.filter((r) => inRange(r) && ok(r));
    const m0 = meas[0]?.key;
    if (m0) list.sort((a, b) => Number(b[m0] ?? 0) - Number(a[m0] ?? 0));
    const cols = [ds.timeField, fs.find((f) => f.key === "order_no")?.key, ...fs.filter((f) => f.role === "dimension" && f.type !== "boolean" && !used.has(f.key)).slice(0, 3).map((f) => f.key), ...meas.map((m) => m.key)].filter((k): k is string => !!k);
    return { list: list.slice(0, 100), total: list.length, cols: cols.map((k) => fs.find((f) => f.key === k)!).filter(Boolean) };
  }, [ds, filters, used, meas]);

  const push = (field: string, value: unknown, lbl: string) => setStack((s) => [...s, { filters: [value === "(ไม่ระบุ)" ? { field, op: "is_null" } : { field, op: "eq", value }], label: lbl }]);

  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/20" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div data-guide="ai-drill" className="w-full max-w-[680px] h-full bg-surface border-l border-line shadow-pop flex flex-col">
        <div className="px-5 pt-4 pb-3 border-b border-line">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-muted flex items-center gap-1 flex-wrap"><Layers size={11} />{ds.label}</p>
              <p className="text-base font-semibold flex items-center gap-1 flex-wrap">
                {path.map((p, i) => <span key={i} className="inline-flex items-center gap-1">{i ? <ChevronRight size={13} className="text-muted" /> : null}
                  {i >= crumbs.length ? <button onClick={() => setStack((s) => s.slice(0, i - crumbs.length + 1))} className="hover:text-brand">{p}</button> : p}</span>)}
              </p>
            </div>
            <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <button data-guide="ai-drill-apply" onClick={() => { onApplyGlobal(filters); onClose(); }} className="h-8 px-3 rounded-lg bg-brand text-brandInk text-xs font-medium inline-flex items-center gap-1.5"><FilterIcon size={12} />{tr("กรองทั้งแดชบอร์ดด้วยค่านี้", "Filter the whole dashboard by this", "以此值筛选整个仪表盘")}</button>
            {stack.length ? <button onClick={() => setStack((s) => s.slice(0, -1))} className="h-8 px-3 rounded-lg border border-line text-xs">{tr("ย้อนกลับ 1 ชั้น", "Back one level", "返回上一层")}</button> : null}
          </div>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-xl border border-line p-3">
                <p className="text-[11px] text-muted truncate">{tx(k.label)}</p>
                <p className="text-lg font-semibold tnum">{fmtVal(k.v, k.unit, true)}</p>
                {k.share != null && k.share < 99.95 ? <p className="text-[10.5px] text-muted tnum">{tr(`${k.share.toFixed(1)}% ของทั้งหมด`, `${k.share.toFixed(1)}% of total`, `占总数 ${k.share.toFixed(1)}%`)}</p> : null}
              </div>
            ))}
          </div>
          {trend && trend.rowCount > 1 ? (
            <div>
              <p className="text-xs font-semibold mb-1.5">{tr("แนวโน้ม", "Trend", "趋势")}</p>
              <div className="flex items-end gap-[2px] h-20">
                {(() => { const mx = Math.max(1, ...trend.rows.map((r) => Number(r.v ?? 0))); return trend.rows.map((r, i) => <div key={i} title={`${label(r[trend.columns[0].key])}: ${fmtVal(r.v, mainM.unit)}`} className="flex-1 rounded-t bg-[rgb(var(--chart-1))]/70 hover:bg-[rgb(var(--chart-1))]" style={{ height: `${Math.max(2, (Number(r.v ?? 0) / mx) * 100)}%` }} />); })()}
              </div>
            </div>
          ) : null}
          {breakdowns.length ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {breakdowns.map(({ f, r }) => {
                const mx = Math.max(1, ...r.rows.map((x) => Number(x.v ?? 0)));
                return (
                  <div key={f.key}>
                    <p className="text-xs font-semibold mb-1.5">{tr("แยกตาม", "By ", "按")}{tx(f.label)} <span className="font-normal text-muted">{tr("· กดเพื่อเจาะต่อ", "· click to drill down", "· 点击继续下钻")}</span></p>
                    <ul className="space-y-1">
                      {r.rows.map((x, i) => (
                        <li key={i}><button type="button" disabled={x[f.key] === "อื่น ๆ"} onClick={() => push(f.key, x[f.key], label(x[f.key]))} className="w-full text-left group disabled:cursor-default">
                          <span className="flex justify-between text-[11.5px]"><span className="truncate group-hover:text-brand">{label(x[f.key])}</span><span className="tnum text-muted">{fmtVal(x.v, mainM.unit, true)}</span></span>
                          <span className="block h-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(Number(x.v ?? 0) / mx) * 100}%`, background: COLORS[i % COLORS.length] }} /></span>
                        </button></li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : null}
          <div>
            <p className="text-xs font-semibold mb-1.5">{tr("รายการจริง", "Actual rows", "明细")} <span className="font-normal text-muted">({rows.total.toLocaleString()} {tr("รายการ", "rows", "条")}{rows.total > 100 ? tr(" · แสดง 100 อันดับแรก", " · showing first 100", " · 显示前 100 条") : ""})</span></p>
            <div data-guide="ai-drill-rows" className="overflow-auto rounded-xl border border-line max-h-[420px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-surface2"><tr>{rows.cols.map((c) => <th key={c.key} className={`px-2 py-1.5 font-medium text-muted whitespace-nowrap ${c.role === "measure" ? "text-right" : "text-left"}`}>{c.label}</th>)}</tr></thead>
                <tbody>{rows.list.map((r, i) => (
                  <tr key={i} className="border-t border-line/60">
                    {rows.cols.map((c) => (
                      <td key={c.key} className={`px-2 py-1.5 ${c.role === "measure" ? "text-right tnum" : "max-w-[180px] truncate"}`} title={String(r[c.key] ?? "")}>
                        {c.key === "order_no" && r.order_no ? <a href={`/admin/sales?tab=bills&bill=${encodeURIComponent(String(r.order_no))}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline font-mono">{String(r.order_no)}<ExternalLink size={10} /></a>
                          : c.role === "measure" ? fmtVal(r[c.key], c.unit) : label(r[c.key]) || "—"}
                      </td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
