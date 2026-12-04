"use client";
import { tr, currentLocale } from "@/lib/i18n/tr";
import { tx } from "@/lib/ai/studio/i18n";
// =====================================================================
// AI Studio — แสดงการ์ดจากผลคำนวณจริง + กดเจาะข้อมูล (แท่ง/ชิ้นวงกลม/จุด/แถวตาราง/ช่องตารางไขว้ → onDrill)
//   KPI (เทียบช่วงก่อน) · KPI หมวดเด่น · เส้น/พื้นที่ · แท่ง/แท่งนอน (มีตัวเลข) · แท่งซ้อน · แท่ง 100% · วงกลม
//   ตาราง (แถบ % ในช่อง) · ตารางไขว้ (สีตามค่า + % ของแถว + ยอดรวม) · แผนที่ความร้อน · กระจาย
// =====================================================================
import { useMemo } from "react";
import { ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, Legend, LabelList } from "recharts";
import { TrendingUp, TrendingDown, Minus, AlertTriangle, MousePointerClick } from "lucide-react";
import { runQuery } from "@/lib/ai/studio/query";
import type { Dataset, Filter, QueryResult, ResultColumn, StudioWidget } from "@/lib/ai/studio/types";

export const COLORS = ["rgb(var(--chart-1))", "rgb(var(--chart-2))", "rgb(var(--chart-3))", "rgb(var(--chart-4))", "rgb(var(--chart-5))", "#8F959E", "#14C0C6", "#E43B95", "#5B65F5", "#2EA121"];
const nf = (n: number, d = 0) => n.toLocaleString("th-TH", { maximumFractionDigits: d, minimumFractionDigits: 0 });
export function fmtVal(v: unknown, unit?: ResultColumn["unit"], compact = false): string {
  const n = Number(v);
  if (v == null || v === "" || Number.isNaN(n)) return "—";
  if (unit === "pct") return `${nf(n, 1)}%`;
  if (unit === "days") return tr(`${nf(n, 1)} วัน`, `${nf(n, 1)} days`, `${nf(n, 1)} 天`);
  if (compact && Math.abs(n) >= 1_000_000) return `${unit === "thb" ? "฿" : ""}${nf(n / 1_000_000, 2)}M`;
  if (compact && Math.abs(n) >= 10_000) return `${unit === "thb" ? "฿" : ""}${nf(n / 1000, 1)}K`;
  if (unit === "thb") return `฿${nf(n, Math.abs(n) < 100 ? 2 : 0)}`;
  return nf(n, Number.isInteger(n) ? 0 : 2);
}
const tick = { fontSize: 11, fill: "rgb(var(--c-muted))" };
const short = (s: unknown, n = 14) => { const t = String(s ?? ""); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** ค่าที่แสดง (ตามภาษา): "0-อา" → "อา"/"Sun"/"周日" · "2026-11-05" → "5 พ.ย."/"5 Nov"/"11月5日" · "2026-11" → "พ.ย. 26" · ค่าไทยในข้อมูล (ช่องทาง/สถานะ) แปลผ่าน tx */
export const label = (v: unknown) => {
  const s = String(v ?? "");
  const l = currentLocale();
  if (/^\d-[^\d]/.test(s)) return tx(s);
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return l === "zh" ? `${+m[2]}月${+m[3]}日` : `${+m[3]} ${(l === "en" ? EN_M : TH_M)[+m[2] - 1]}`;
  m = /^(\d{4})-(\d{2})$/.exec(s);
  if (m) return l === "zh" ? `${m[1]}年${+m[2]}月` : `${(l === "en" ? EN_M : TH_M)[+m[2] - 1]} ${m[1].slice(2)}`;
  return tx(s);
};

/** ส่วนที่ถูกคลิก → ตัวกรอง (ค่าตามช่วงเวลาใช้ bucket) */
export type DrillSel = { filters: Filter[]; label: string };
export type Computed = { cur: QueryResult; prev: QueryResult | null } | { error: string };

export function computeWidget(w: StudioWidget, ds: Dataset | undefined, extra: Filter[] = []): Computed {
  if (!ds) return { error: tr(`ชุดข้อมูล ${w.query.dataset} ไม่มีในหน้านี้`, `Dataset ${w.query.dataset} is not on this page`, `本页没有数据集 ${w.query.dataset}`) };
  try {
    const fields = new Set(ds.fields.map((f) => f.key));
    const q = { ...w.query, filters: [...(w.query.filters ?? []), ...extra.filter((f) => fields.has(f.field))] };
    if (w.viz === "kpi_top") { q.sort = q.sort ?? { by: q.measures[0].as, dir: "desc" }; q.measures = q.measures.map((m, i) => (i === 0 ? { ...m, share: true } : m)); }
    const cur = runQuery(ds, q);
    const prev = (w.viz === "kpi" || w.viz === "kpi_top" || w.viz === "table") && w.compare && ds.prevRange ? runQuery(ds, { ...q, period: "previous", limit: undefined }) : null;
    return { cur, prev };
  } catch (e) { return { error: e instanceof Error ? e.message : String(e) }; }
}

export function WidgetView({ w, ds, extra, onDrill }: { w: StudioWidget; ds: Dataset | undefined; extra?: Filter[]; onDrill?: (s: DrillSel) => void }) {
  const data = useMemo(() => computeWidget(w, ds, extra), [w, ds, extra]);
  return <WidgetResult w={w} data={data} onDrill={onDrill} />;
}

export function WidgetResult({ w, data, onDrill }: { w: StudioWidget; data: Computed; onDrill?: (s: DrillSel) => void }) {
  if ("error" in data) return <p className="text-xs text-danger flex items-start gap-1.5 py-6"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{data.error}</p>;
  if (!data.cur.matched && w.viz !== "kpi") return <p className="text-xs text-muted text-center py-10">{tr("ไม่มีข้อมูลตามเงื่อนไข", "No data for these conditions", "没有符合条件的数据")}</p>;
  return <Body w={w} r={data.cur} prev={data.prev} onDrill={onDrill} />;
}

function Body({ w, r, prev, onDrill }: { w: StudioWidget; r: QueryResult; prev: QueryResult | null; onDrill?: (s: DrillSel) => void }) {
  const col = (k?: string) => r.columns.find((c) => c.key === k);
  const dimCols = r.columns.filter((c) => c.kind === "dim");
  const x = w.x ?? dimCols[0]?.key;
  const ys = (w.y?.length ? w.y : r.columns.filter((c) => c.kind === "measure").map((c) => c.key)).filter((k) => col(k));
  const y0 = ys[0];
  const rows: Record<string, unknown>[] = r.rows.map((row) => ({ ...row, __x: label(x ? row[x] : "") }));
  const yFmt = (k: string) => (v: unknown) => fmtVal(v, col(k)?.unit, true);
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 }, formatter: (v: unknown, n: unknown) => [fmtVal(v, r.columns.find((c) => c.key === n || c.label === n)?.unit), String(n)] as [string, string] };
  const gb = w.query.groupBy ?? [];
  // แถวผลลัพธ์ → ตัวกรองของกลุ่มนั้น (คอลัมน์มิติลำดับเดียวกับ groupBy)
  const drillOf = (row: Record<string, unknown>, upto = gb.length) => {
    if (!onDrill || row[dimCols[0]?.key] === "อื่น ๆ") return;
    const filters: Filter[] = gb.slice(0, upto).map((g, i) => {
      const v = row[dimCols[i]?.key];
      return v === "(ไม่ระบุ)" ? { field: g.field, op: "is_null" } : { field: g.field, op: "eq", value: v, ...(g.bucket ? { bucket: g.bucket } : {}) };
    });
    onDrill({ filters, label: gb.slice(0, upto).map((_, i) => label(row[dimCols[i]?.key])).join(" · ") });
  };
  const click = onDrill ? "cursor-pointer" : "";

  switch (w.viz) {
    case "kpi": {
      const v = Number(r.rows[0]?.[y0] ?? 0), p = prev ? Number(prev.rows[0]?.[y0] ?? 0) : null;
      return <Kpi value={fmtVal(v, col(y0)?.unit)} delta={p ? ((v - p) / Math.abs(p)) * 100 : null} prevText={p != null ? fmtVal(p, col(y0)?.unit, true) : ""} />;
    }
    case "kpi_top": {
      const top = r.rows[0]; if (!top) return <p className="text-xs text-muted py-6">—</p>;
      const share = Number(top[`${y0}_share`] ?? NaN);
      const ptop = prev?.rows.find((pr) => pr[dimCols[0].key] === top[dimCols[0].key]);
      return (
        <button type="button" disabled={!onDrill} onClick={() => drillOf(top)} className="text-left w-full py-1 disabled:cursor-default">
          <p className="text-[24px] font-semibold leading-tight truncate" title={label(top[dimCols[0].key])}>{label(top[dimCols[0].key])}</p>
          <p className="text-xs text-muted mt-1">{fmtVal(top[y0], col(y0)?.unit)}{Number.isFinite(share) ? tr(` · ${nf(share, 1)}% ของทั้งหมด`, ` · ${nf(share, 1)}% of total`, ` · 占总数 ${nf(share, 1)}%`) : ""}{ptop ? tr(` · ช่วงก่อน ${fmtVal(ptop[y0], col(y0)?.unit, true)}`, ` · prev ${fmtVal(ptop[y0], col(y0)?.unit, true)}`, ` · 上期 ${fmtVal(ptop[y0], col(y0)?.unit, true)}`) : ""}</p>
          {r.rows[1] ? <p className="text-[11px] text-muted mt-0.5">{tr("อันดับ 2", "#2", "第 2 名")}: {label(r.rows[1][dimCols[0].key])} ({fmtVal(r.rows[1][y0], col(y0)?.unit, true)})</p> : null}
        </button>
      );
    }
    case "line":
    case "area": {
      const Chart = w.viz === "line" ? LineChart : AreaChart;
      return (
        <ResponsiveContainer width="100%" height={240}>
          <Chart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} onClick={(e: { activePayload?: { payload: Record<string, unknown> }[] }) => { const p = e?.activePayload?.[0]?.payload; if (p) drillOf(p); }} className={click}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
            <XAxis dataKey="__x" tick={tick} tickLine={false} axisLine={false} minTickGap={18} tickFormatter={(v) => short(v, 10)} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={56} tickFormatter={yFmt(y0)} />
            <Tooltip {...tip} />
            {ys.length > 1 ? <Legend wrapperStyle={{ fontSize: 11 }} /> : null}
            {ys.map((k, i) => w.viz === "line"
              ? <Line key={k} type="monotone" dataKey={k} name={tx(col(k)?.label)} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
              : <Area key={k} type="monotone" dataKey={k} name={tx(col(k)?.label)} stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.15} strokeWidth={2} activeDot={{ r: 5 }} />)}
          </Chart>
        </ResponsiveContainer>
      );
    }
    case "bar":
    case "hbar": {
      const h = w.viz === "hbar";
      return (
        <ResponsiveContainer width="100%" height={h ? Math.max(200, rows.length * 30 + 30) : 250}>
          <BarChart data={rows} layout={h ? "vertical" : "horizontal"} margin={{ top: 18, right: h ? 56 : 8, left: h ? 4 : 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" horizontal={!h} vertical={h} />
            {h ? <><XAxis type="number" tick={tick} tickLine={false} axisLine={false} tickFormatter={yFmt(y0)} /><YAxis type="category" dataKey="__x" tick={tick} tickLine={false} axisLine={false} width={130} tickFormatter={(v) => short(v, 20)} /></>
              : <><XAxis dataKey="__x" tick={tick} tickLine={false} axisLine={false} interval={0} tickFormatter={(v) => short(v, 8)} /><YAxis tick={tick} tickLine={false} axisLine={false} width={56} tickFormatter={yFmt(y0)} /></>}
            <Tooltip {...tip} cursor={{ fill: "rgb(var(--c-ink) / 0.04)" }} />
            {ys.length > 1 ? <Legend wrapperStyle={{ fontSize: 11 }} /> : null}
            {ys.map((k, i) => (
              <Bar key={k} dataKey={k} name={tx(col(k)?.label)} fill={COLORS[i % COLORS.length]} radius={h ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={34} className={click} onClick={(d: { payload?: Record<string, unknown> }) => d?.payload && drillOf(d.payload)}>
                {ys.length === 1 ? <LabelList dataKey={k} position={h ? "right" : "top"} formatter={(v: unknown) => fmtVal(v, col(k)?.unit, true)} style={{ fontSize: 10.5, fill: "rgb(var(--c-ink))" }} /> : null}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      );
    }
    case "stacked_bar": {
      const s = w.series ?? dimCols[1]?.key;
      const xs = [...new Set(r.rows.map((row) => String(row[x!])))], ss = [...new Set(r.rows.map((row) => String(row[s!] ?? "")))].slice(0, 10);
      const pivot = xs.map((xv) => ({ __x: label(xv), __raw: xv, ...Object.fromEntries(ss.map((sv) => [sv, r.rows.filter((row) => String(row[x!]) === xv && String(row[s!]) === sv).reduce((a, row) => a + Number(row[y0] ?? 0), 0)])) }));
      return (
        <ResponsiveContainer width="100%" height={270}>
          <BarChart data={pivot} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
            <XAxis dataKey="__x" tick={tick} tickLine={false} axisLine={false} tickFormatter={(v) => short(v, 9)} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={56} tickFormatter={yFmt(y0)} />
            <Tooltip {...tip} formatter={(v: unknown, n: unknown) => [fmtVal(v, col(y0)?.unit), label(n)] as [string, string]} />
            <Legend wrapperStyle={{ fontSize: 11 }} formatter={(v) => label(v)} />
            {ss.map((sv, i) => <Bar key={sv} dataKey={sv} stackId="a" fill={COLORS[i % COLORS.length]} maxBarSize={40} className={click}
              onClick={(d: { payload?: Record<string, unknown> }) => d?.payload && drillOf({ [dimCols[0].key]: d.payload.__raw, [dimCols[1].key]: sv })} />)}
          </BarChart>
        </ResponsiveContainer>
      );
    }
    case "bar100": {
      const s = w.series ?? dimCols[1]?.key;
      const xs = [...new Set(r.rows.map((row) => String(row[x!])))], ss = [...new Set(r.rows.map((row) => String(row[s!] ?? "")))].slice(0, 8);
      return (
        <div className="space-y-2">
          {xs.map((xv) => {
            const parts = ss.map((sv) => ({ sv, v: r.rows.filter((row) => String(row[x!]) === xv && String(row[s!]) === sv).reduce((a, row) => a + Math.max(0, Number(row[y0] ?? 0)), 0) }));
            const tot = parts.reduce((a, p) => a + p.v, 0) || 1;
            return (
              <div key={xv} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-xs truncate" title={label(xv)}>{label(xv)}</span>
                <div className="flex-1 flex h-7 rounded-lg overflow-hidden bg-surface2">
                  {parts.map((p, i) => p.v ? (
                    <button key={p.sv} type="button" title={`${label(p.sv)}: ${fmtVal(p.v, col(y0)?.unit)} (${nf((p.v / tot) * 100, 0)}%)`} onClick={() => drillOf({ [dimCols[0].key]: xv, [dimCols[1].key]: p.sv })}
                      className={`h-full grid place-items-center text-[10.5px] font-medium text-white ${click}`} style={{ width: `${(p.v / tot) * 100}%`, background: COLORS[i % COLORS.length] }}>
                      {(p.v / tot) > 0.07 ? `${nf((p.v / tot) * 100, 0)}%` : ""}
                    </button>) : null)}
                </div>
                <span className="w-16 text-right text-xs tnum text-muted">{fmtVal(tot, col(y0)?.unit, true)}</span>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-muted">{ss.map((sv, i) => <span key={sv} className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />{label(sv)}</span>)}</div>
        </div>
      );
    }
    case "donut": {
      const total = rows.reduce((a, row) => a + Math.max(0, Number(row[y0] ?? 0)), 0) || 1;
      return (
        <div className="flex items-center gap-4">
          <ResponsiveContainer width="45%" height={200}>
            <PieChart><Pie data={rows} dataKey={y0} nameKey="__x" innerRadius="58%" outerRadius="90%" paddingAngle={1} stroke="none" className={click} onClick={(d: { payload?: Record<string, unknown> }) => d?.payload && drillOf(d.payload)}>
              {rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie><Tooltip {...tip} /></PieChart>
          </ResponsiveContainer>
          <ul className="flex-1 min-w-0 space-y-1.5 text-xs">
            {rows.map((row, i) => (
              <li key={i}><button type="button" onClick={() => drillOf(row)} disabled={!onDrill} className="w-full flex items-center gap-2 text-left hover:text-brand disabled:hover:text-current disabled:cursor-default">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                <span className="truncate flex-1" title={String(row.__x)}>{String(row.__x)}</span>
                <span className="tnum text-muted">{fmtVal(row[y0], col(y0)?.unit, true)}</span><span className="tnum w-10 text-right">{nf((Math.max(0, Number(row[y0] ?? 0)) / total) * 100, 0)}%</span>
              </button></li>
            ))}
          </ul>
        </div>
      );
    }
    case "pivot":
    case "heatmap": {
      const s = w.series ?? dimCols[1]?.key;
      const xs = [...new Set(r.rows.map((row) => String(row[x!])))], ss = [...new Set(r.rows.map((row) => String(row[s!])))];
      if (w.viz === "heatmap") { xs.sort(); ss.sort(); }
      else { // ตารางไขว้: เรียงแถว/คอลัมน์ตามยอดรวม
        const tx = (v: string) => r.rows.filter((row) => String(row[x!]) === v).reduce((a, row) => a + Number(row[y0] ?? 0), 0);
        const ts = (v: string) => r.rows.filter((row) => String(row[s!]) === v).reduce((a, row) => a + Number(row[y0] ?? 0), 0);
        xs.sort((a, b) => tx(b) - tx(a)); ss.sort((a, b) => ts(b) - ts(a)); ss.splice(12);
      }
      const val = (a: string, b: string) => r.rows.filter((row) => String(row[x!]) === a && String(row[s!]) === b).reduce((acc, row) => acc + Number(row[y0] ?? 0), 0);
      const max = Math.max(1, ...xs.flatMap((a) => ss.map((b) => val(a, b))));
      const rowTot = (a: string) => ss.reduce((acc, b) => acc + val(a, b), 0);
      const colTot = (b: string) => xs.reduce((acc, a) => acc + val(a, b), 0);
      const grand = xs.reduce((acc, a) => acc + rowTot(a), 0) || 1;
      if (w.viz === "heatmap") return (
        <div className="overflow-x-auto">
          <table className="text-[10.5px] border-separate border-spacing-[3px]">
            <thead><tr><th /> {ss.map((b) => <th key={b} className="font-medium text-muted px-0.5">{label(b)}</th>)}</tr></thead>
            <tbody>{xs.map((a) => (
              <tr key={a}><td className="text-muted pr-1 whitespace-nowrap">{label(a)}</td>
                {ss.map((b) => { const v = val(a, b); return <td key={b} onClick={() => v && drillOf({ [dimCols[0].key]: a, [dimCols[1].key]: b })} title={`${label(a)} × ${label(b)}: ${fmtVal(v, col(y0)?.unit)}`} className={`w-7 h-6 rounded ${v ? click : ""}`} style={{ background: `rgb(var(--chart-1) / ${v ? 0.08 + (v / max) * 0.85 : 0.03})` }} />; })}</tr>
            ))}</tbody>
          </table>
        </div>
      );
      return (
        <div className="overflow-auto max-h-[420px]">
          <table className="w-full text-xs border-separate border-spacing-0">
            <thead className="sticky top-0 bg-surface z-[1]"><tr>
              <th className="text-left font-medium text-muted py-1.5 pr-2 border-b border-line" />
              {ss.map((b) => <th key={b} className="font-medium text-muted px-1.5 py-1.5 border-b border-line whitespace-nowrap text-center">{short(label(b), 12)}</th>)}
              <th className="font-semibold px-2 py-1.5 border-b border-line text-right">{tr("รวม", "Total", "合计")}</th>
            </tr></thead>
            <tbody>
              {xs.map((a) => { const rt = rowTot(a) || 1; return (
                <tr key={a}>
                  <td className="py-1.5 pr-2 font-medium whitespace-nowrap border-b border-line/50">{short(label(a), 22)}</td>
                  {ss.map((b) => { const v = val(a, b); return (
                    <td key={b} onClick={() => v && drillOf({ [dimCols[0].key]: a, [dimCols[1].key]: b })} className={`px-1.5 py-1 text-center border-b border-line/50 ${v ? click : ""}`} style={{ background: v ? `rgb(var(--c-brand) / ${0.05 + (v / max) * 0.3})` : undefined }}>
                      {v ? <><span className="block tnum font-semibold">{fmtVal(v, col(y0)?.unit, true)}</span><span className="block text-[9.5px] text-muted tnum">{nf((v / rt) * 100, 0)}%</span></> : <span className="text-muted">–</span>}
                    </td>); })}
                  <td className="px-2 py-1 text-right tnum font-semibold border-b border-line/50">{fmtVal(rowTot(a), col(y0)?.unit, true)}</td>
                </tr>); })}
              <tr className="bg-surface2/60">
                <td className="py-1.5 pr-2 font-semibold">{tr("รวม", "Total", "合计")}</td>
                {ss.map((b) => <td key={b} className="px-1.5 py-1 text-center"><span className="block tnum font-semibold">{fmtVal(colTot(b), col(y0)?.unit, true)}</span><span className="block text-[9.5px] text-muted tnum">{nf((colTot(b) / grand) * 100, 0)}%</span></td>)}
                <td className="px-2 py-1 text-right tnum font-semibold">{fmtVal(grand, col(y0)?.unit, true)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      );
    }
    case "scatter": {
      const [a, b] = ys;
      return (
        <ResponsiveContainer width="100%" height={260}>
          <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" />
            <XAxis type="number" dataKey={a} name={tx(col(a)?.label)} tick={tick} tickFormatter={yFmt(a)} />
            <YAxis type="number" dataKey={b} name={tx(col(b)?.label)} tick={tick} width={56} tickFormatter={yFmt(b)} />
            <ZAxis range={[70, 70]} />
            <Tooltip cursor={{ strokeDasharray: "3 3" }} content={({ payload }) => { const p = payload?.[0]?.payload as Record<string, unknown> | undefined; return p ? <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-pop"><b>{String(p.__x)}</b><br />{col(a)?.label}: {fmtVal(p[a], col(a)?.unit)}<br />{col(b)?.label}: {fmtVal(p[b], col(b)?.unit)}</div> : null; }} />
            <Scatter data={rows} fill={COLORS[0]} className={click} onClick={(d: { payload?: Record<string, unknown> }) => d?.payload && drillOf(d.payload)} />
          </ScatterChart>
        </ResponsiveContainer>
      );
    }
    default: { // ตาราง: ค่าที่เป็น % (share) แสดงเป็นแถบ · เทียบช่วงก่อน = คอลัมน์ "ช่วงก่อน" + "เปลี่ยน" ของตัวชี้วัดแรก
      const bars = new Set(r.columns.filter((c) => c.unit === "pct").map((c) => c.key));
      const m0 = r.columns.find((c) => c.kind === "measure");
      const pv = prev && m0 ? new Map(prev.rows.map((row: Record<string, unknown>) => [dimCols.map((d) => String(row[d.key] ?? "")).join("|"), Number(row[m0.key] ?? 0)])) : null;
      const pOf = (row: Record<string, unknown>) => (pv ? pv.get(dimCols.map((d) => String(row[d.key] ?? "")).join("|")) ?? 0 : 0);
      return (
        <div className="overflow-auto max-h-[360px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface"><tr className="border-b border-line">{r.columns.map((c) => <th key={c.key} className={`py-1.5 px-2 font-medium text-muted whitespace-nowrap ${c.kind === "measure" ? "text-right" : "text-left"}`}>{c.label}</th>)}
              {pv && m0 ? <><th className="py-1.5 px-2 font-medium text-muted text-right whitespace-nowrap">{tx(m0.label)} {tr("ช่วงก่อน", "prev.", "上期")}</th><th className="py-1.5 px-2 font-medium text-muted text-right whitespace-nowrap">{tr("เปลี่ยน", "Change", "变化")}</th></> : null}</tr></thead>
            <tbody>{r.rows.map((row, i) => (
              <tr key={i} onClick={() => dimCols.length && drillOf(row)} className={`border-b border-line/50 ${dimCols.length && onDrill ? "cursor-pointer hover:bg-brand/[0.04]" : ""}`}>
                {r.columns.map((c) => (
                  <td key={c.key} className={`py-1.5 px-2 ${c.kind === "measure" ? "text-right tnum" : "max-w-[260px] truncate"}`} title={String(row[c.key] ?? "")}>
                    {bars.has(c.key) ? (
                      <span className="inline-flex items-center gap-2 justify-end w-full"><span className="w-20 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, Number(row[c.key] ?? 0)))}%`, background: Number(row[c.key] ?? 0) >= 90 ? "rgb(var(--c-ok))" : Number(row[c.key] ?? 0) >= 50 ? "rgb(var(--chart-1))" : "rgb(var(--c-warn))" }} /></span>{fmtVal(row[c.key], "pct")}</span>
                    ) : c.kind === "measure" ? fmtVal(row[c.key], c.unit) : label(row[c.key]) || "—"}
                  </td>
                ))}
                {pv && m0 ? (() => { const p = Number(pOf(row)), c = Number(row[m0.key] ?? 0), d = p ? ((c - p) / Math.abs(p)) * 100 : null; return <>
                  <td className="py-1.5 px-2 text-right tnum text-muted">{fmtVal(p, m0.unit)}</td>
                  <td className={`py-1.5 px-2 text-right tnum font-medium ${d === null ? "text-muted" : d >= 0 ? "text-ok" : "text-danger"}`}>{d === null ? (c ? tr("ใหม่", "New", "新") : "—") : `${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)}%`}</td>
                </>; })() : null}
              </tr>
            ))}</tbody>
          </table>
        </div>
      );
    }
  }
}

function Kpi({ value, delta, prevText }: { value: string; delta: number | null; prevText: string }) {
  return (
    <div className="py-1">
      <p className="text-[26px] font-semibold tnum leading-tight">{value}</p>
      {delta != null && Number.isFinite(delta) ? (
        <p className={`text-xs mt-1 inline-flex items-center gap-1 ${delta > 0.5 ? "text-ok" : delta < -0.5 ? "text-danger" : "text-muted"}`}>
          {delta > 0.5 ? <TrendingUp size={13} /> : delta < -0.5 ? <TrendingDown size={13} /> : <Minus size={13} />}{delta > 0 ? "+" : ""}{nf(delta, 1)}% <span className="text-muted">{tr(`เทียบช่วงก่อน (${prevText})`, `vs previous (${prevText})`, `对比上期 (${prevText})`)}</span>
        </p>
      ) : null}
    </div>
  );
}
export const DrillHint = () => <span className="inline-flex items-center gap-1 text-[10.5px] text-muted"><MousePointerClick size={11} />{tr("กดที่กราฟเพื่อเจาะดู", "Click the chart to drill down", "点击图表下钻")}</span>;
