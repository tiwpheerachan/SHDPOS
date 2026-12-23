"use client";
// ภาพรวมยอดขาย (หน้า /admin/sales?tab=overview + ลิงก์แชร์ภาพนิ่ง) — รับ OverviewModel ที่สรุปแล้ว ไม่คำนวณยอดใหม่
//   สี: ชุด --viz-1..7 (ตรวจตาบอดสีแล้ว) · ตัวหนังสือใช้สีข้อความปกติเสมอ · ทุกสีมีชื่อ+ตัวเลขกำกับ
import { useMemo, useState, type ReactNode } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, X } from "lucide-react";
import { formatTHB, formatInt } from "@/lib/money";
import { tr } from "@/lib/i18n/tr";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Beam, BeamCanvas, BeamNode } from "@/components/ui/animated-beam";
import type { MetricId, OvPick } from "@/lib/overview-pick";
import type { OverviewModel } from "@/components/admin/sales-dashboard";

const baht = (n: number) => formatTHB(n, false);
const viz = (n: number, a?: number) => `rgb(var(--viz-${n})${a === undefined ? "" : ` / ${a}`})`;
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : a > 0 ? 100 : 0);
const share = (v: number, t: number) => (t > 0 ? (v / t) * 100 : 0);
const pc = (n: number) => `${n > 0 && n < 1 ? "<1" : Math.round(n)}%`;
const compact = (n: number) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : Math.abs(n) >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n)));
const DAYS = () => tr("อา|จ|อ|พ|พฤ|ศ|ส", "Sun|Mon|Tue|Wed|Thu|Fri|Sat", "日|一|二|三|四|五|六").split("|");
/** บรรทัดระบบเดิมที่ไม่มีรหัสสินค้า — ไม่นับเป็น "สินค้าขายดี" ในข้อสังเกต */
const NO_ITEM = /ไม่ระบุสินค้า/;
type Row = { label: string; value: number };
/** เกิน n รายการ → รวมที่เหลือเป็น "อื่น ๆ" (ยอดรวมต้องครบเสมอ) */
function fold(rows: Row[], n: number, total?: number): Row[] {
  const head = rows.slice(0, n), sum = total ?? rows.reduce((s, r) => s + r.value, 0), rest = sum - head.reduce((s, r) => s + r.value, 0);
  return rest > 0.5 ? [...head, { label: tr("ที่เหลือ", "Others", "其余"), value: rest }] : head;
}

function Box({ title, action, children, className = "", "data-guide": guide }: { title: string; action?: ReactNode; children: ReactNode; className?: string; "data-guide"?: string }) {
  return (
    <section data-guide={guide} className={`card p-4 min-w-0 flex flex-col ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-[13px] font-semibold flex items-center gap-2 min-w-0"><span className="truncate">{title}</span></h3>
        {action}
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </section>
  );
}
const Empty = ({ text }: { text?: string }) => <p className="text-xs text-muted py-6 text-center">{text ?? tr("ไม่มีข้อมูล", "No data", "暂无数据")}</p>;

// ── ตัวเลขสำคัญ: บรรทัดบัญชีในแผ่นเดียว (ไม่แยกเป็นกล่องสี) · กดบรรทัด = ที่มาของตัวเลข ──
function Spark({ v }: { v: number[] }) {
  if (v.length < 3 || !v.some((x) => x)) return <span className="hidden sm:block w-[72px]" />;
  const lo = Math.min(...v, 0), hi = Math.max(...v), y = (x: number) => 21 - ((x - lo) / (hi - lo || 1)) * 19, pts = v.map((x, i) => `${((i / (v.length - 1)) * 70 + 1).toFixed(1)},${y(x).toFixed(1)}`);
  return <svg aria-hidden viewBox="0 0 72 24" className="hidden sm:block w-[72px] h-6 shrink-0 text-muted/70"><polyline points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" /><circle cx={71 - 0} cy={y(v[v.length - 1])} r="1.8" className="text-ink" fill="currentColor" /></svg>;
}
type Fact = { id: MetricId; label: string; value: ReactNode; text: string; sub: string; delta?: number; showDelta?: boolean; spark?: number[] };
function Ledger({ rows, onPick }: { rows: Fact[]; onPick: (p: OvPick) => void }) {
  return (
    <ul className="divide-y divide-line flex-1 flex flex-col">
      {rows.map((r, i) => (
        <li key={r.id} className={i ? "flex-1" : "flex-[1.4]"}><button type="button" onClick={() => onPick({ k: "metric", id: r.id, title: r.label, facts: [[r.label, r.text], ...(r.showDelta ? [[tr("เทียบช่วงก่อนหน้า", "vs previous", "较上期"), `${(r.delta ?? 0) >= 0 ? "+" : ""}${(r.delta ?? 0).toFixed(1)}%`] as [string, string]] : []), ["", r.sub]] })}
          className={`group w-full h-full text-left flex items-center gap-3 px-4 sm:px-5 hover:bg-surface2/60 ${i ? "py-2.5" : "py-4"}`}>
          <span className="min-w-0 flex-1"><span className="block text-[13px]">{r.label}</span><span className="block text-[11.5px] text-muted truncate" title={r.sub}>{r.sub}</span></span>
          {r.spark ? <Spark v={r.spark} /> : null}
          <span className="text-right shrink-0"><span className={`block tnum font-semibold leading-tight tracking-tight ${i ? "text-[17px]" : "text-[25px]"}`}>{r.value}</span>{r.showDelta ? <Change v={r.delta ?? 0} /> : null}</span>
        </button></li>
      ))}
    </ul>
  );
}
const Change = ({ v }: { v: number }) => <span className={`block text-[11.5px] tnum ${v > 0.5 ? "text-ok" : v < -0.5 ? "text-danger" : "text-muted"}`}>{v > 0 ? "+" : v < 0 ? "−" : ""}{Math.abs(v) >= 1000 ? ">999" : Math.abs(v).toFixed(1)}%</span>;

// ── แนวโน้ม: เลือกดูได้ 4 ตัวเลข · แตะ/ชี้ = ครบทุกตัวเลขของจุดนั้น · กด = บิลของวันนั้น ──
type TM = "cur" | "bills" | "avg" | "disc";
function Trend({ t, onPick }: { t: OverviewModel["trend"]; onPick: (p: OvPick) => void }) {
  const [mode, setMode] = useState<TM>("cur"), rich = !!t.bills;
  const data = useMemo(() => t.cur.map((v, i) => {
    const bills = t.bills?.[i] ?? 0, pb = t.pBills?.[i] ?? 0, p = t.prev[i] ?? 0, avg = bills ? v / bills : 0, disc = t.disc?.[i] ?? 0;
    return { i, label: t.labels[i], cur: v, prev: p, bills, pb, avg, pavg: pb ? p / pb : 0, disc, v: mode === "cur" ? v : mode === "bills" ? bills : mode === "avg" ? avg : disc, p: mode === "cur" ? p : mode === "bills" ? pb : mode === "avg" ? (pb ? p / pb : 0) : 0 };
  }), [t, mode]);
  const hasPrev = data.some((d) => d.p > 0), vals = data.map((d) => d.v), live = data.filter((d) => d.v > 0), sum = vals.reduce((a, b) => a + b, 0), avg = live.length ? (mode === "avg" ? live.reduce((a, d) => a + d.v, 0) / live.length : sum / data.length) : 0;
  const best = vals.indexOf(Math.max(...vals)), low = live.length > 1 ? live.reduce((a, d) => (d.v < a.v ? d : a)) : null, f = (n: number) => (mode === "bills" ? formatInt(Math.round(n)) : baht(n));
  const facts = (d: (typeof data)[number]): [string, string][] => [[tr("ยอดขาย", "Sales", "销售额"), baht(d.cur)], ...(rich ? [[tr("จำนวนบิล", "Bills", "单据数"), formatInt(d.bills)], [tr("เฉลี่ยต่อบิล", "Avg per bill", "客单价"), baht(d.avg)], [tr("ส่วนลด", "Discounts", "折扣"), baht(d.disc)]] as [string, string][] : []), ...(d.prev ? [[tr("ช่วงก่อนหน้า", "Previous", "上期"), baht(d.prev)]] as [string, string][] : [])];
  const pick = (d?: (typeof data)[number]) => { if (d && (d.cur || d.bills)) onPick({ k: "slot", i: d.i, title: d.label, facts: facts(d) }); };
  const unit = t.hourly ? tr("ชั่วโมง", "hour", "小时") : t.monthly ? tr("เดือน", "month", "月") : tr("วัน", "day", "天");
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line text-[12.5px]">
        {rich ? <div role="tablist" className="flex gap-4">{([["cur", tr("ยอดขาย", "Sales", "销售额")], ["bills", tr("จำนวนบิล", "Bills", "单据数")], ["avg", tr("เฉลี่ยต่อบิล", "Avg per bill", "客单价")], ["disc", tr("ส่วนลด", "Discounts", "折扣")]] as [TM, string][]).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`py-2 -mb-px border-b-2 ${mode === k ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}>{l}</button>)}</div> : null}
        <span className="ml-auto py-1.5 text-[11.5px] text-muted flex flex-wrap gap-x-3">
          <span className="inline-flex items-center gap-1.5"><span className="w-4 h-[3px] rounded" style={{ background: viz(1) }} />{tr("ช่วงนี้", "This period", "本期")}</span>
          {hasPrev ? <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-muted" />{tr("ช่วงก่อนหน้า", "Previous", "上期")}</span> : null}
          <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted" style={{ borderColor: viz(2) }} />{tr("เฉลี่ย", "Average", "平均")}</span>
        </span>
      </div>
      <div className="h-[230px] sm:h-[270px] -ml-1 mt-3 cursor-pointer">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 18, right: 10, bottom: 0, left: 0 }} onClick={(e) => { const i = (e as { activeTooltipIndex?: number | string } | null)?.activeTooltipIndex; if (i !== undefined && i !== null) pick(data[Number(i)]); }}>
            <defs><linearGradient id="ovFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={viz(1)} stopOpacity={0.22} /><stop offset="100%" stopColor={viz(1)} stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={22} tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} dy={4} />
            <YAxis width={42} tickLine={false} axisLine={false} tickCount={5} tickFormatter={compact} tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} />
            <Tooltip cursor={{ stroke: "rgb(var(--c-ink))", strokeOpacity: 0.35 }} content={({ active, payload }) => {
              const d = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined; if (!d) return null;
              const ch = d.prev ? pct(d.cur, d.prev) : null, base = data.length > 1 && avg && mode === "cur" ? pct(d.v, avg) : null;
              return (
                <div className="rounded-xl bg-surface border border-line shadow-lg px-3 py-2.5 text-[12px] tnum min-w-[190px]">
                  <p className="font-semibold mb-1.5">{d.label}</p>
                  {facts(d).map(([k, v], i) => <p key={k} className={`flex justify-between gap-6 ${i ? "text-muted" : ""}`}><span>{k}</span><span className={i ? "" : "font-semibold"}>{v}</span></p>)}
                  {ch !== null || base !== null ? <p className="border-t border-line mt-1.5 pt-1.5 text-muted">{ch !== null ? <span className="block">{ch >= 0 ? "+" : "−"}{Math.abs(ch).toFixed(0)}% {tr("จากช่วงก่อนหน้า", "vs previous", "较上期")}</span> : null}{base !== null ? <span className="block">{base >= 0 ? tr(`สูงกว่าเฉลี่ย ${base.toFixed(0)}%`, `${base.toFixed(0)}% above average`, `高于平均 ${base.toFixed(0)}%`) : tr(`ต่ำกว่าเฉลี่ย ${Math.abs(base).toFixed(0)}%`, `${Math.abs(base).toFixed(0)}% below average`, `低于平均 ${Math.abs(base).toFixed(0)}%`)}</span> : null}</p> : null}
                </div>);
            }} />
            {avg > 0 && data.length > 2 ? <ReferenceLine y={avg} stroke={viz(2)} strokeOpacity={0.8} strokeDasharray="2 4" /> : null}
            {hasPrev ? <Line type="monotone" dataKey="p" stroke="rgb(var(--c-muted))" strokeOpacity={0.6} strokeDasharray="4 4" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} /> : null}
            <Area type="monotone" dataKey="v" stroke={viz(1)} strokeWidth={2.25} fill="url(#ovFill)" dot={data.length <= 35 ? { r: 2, fill: viz(1), strokeWidth: 0 } : false} activeDot={{ r: 5, fill: viz(1), stroke: "rgb(var(--c-surface))", strokeWidth: 2 }} animationDuration={400} />
            {best >= 0 && vals[best] > 0 ? <ReferenceDot x={data[best].label} y={vals[best]} r={4.5} fill={viz(2)} stroke="rgb(var(--c-surface))" strokeWidth={2} label={{ value: f(vals[best]), position: "top", fontSize: 11, fontWeight: 600, fill: "rgb(var(--c-ink))" }} /> : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {live.length > 1 ? <p className="mt-2 text-[12px] text-muted flex flex-wrap gap-x-5 gap-y-1 tnum">
        <button type="button" onClick={() => pick(data[best])} className="hover:text-ink">{tr("สูงสุด", "Highest", "最高")} <b className="text-ink font-semibold">{data[best].label}</b> {f(vals[best])}</button>
        <span>{tr(`เฉลี่ยต่อ${unit}`, `Average per ${unit}`, `每${unit}平均`)} <b className="text-ink font-semibold">{f(avg)}</b></span>
        {low ? <button type="button" onClick={() => pick(low)} className="hover:text-ink">{tr("ต่ำสุด", "Lowest", "最低")} <b className="text-ink font-semibold">{low.label}</b> {f(low.v)}</button> : null}
        <span>{tr(`มียอด ${live.length} จาก ${data.length} ${unit}`, `${live.length} of ${data.length} ${unit}s with sales`, `${data.length} ${unit}中 ${live.length} 有销售`)}</span>
      </p> : null}
    </>
  );
}

// ── เส้นทางเงิน: สาขา → ยอดขายรวม → วิธีรับชำระ (เส้นหนา = ยอดมาก) ──
function MoneyFlow({ m, onPick }: { m: OverviewModel; onPick: (p: OvPick) => void }) {
  const gross = m.kpi.gross;
  const top = m.topBranches.slice(0, 5), left = fold(m.topBranches.map((b) => ({ label: b.name, value: b.value })), 5, gross), payTotal = m.pay.reduce((s, r) => s + r.value, 0), right = fold(m.pay, 5);
  const w = (v: number, t: number) => 1.5 + (share(v, t) / 100) * 6;
  const pickOf = (i: number, r: Row, side: "l" | "r"): OvPick => { const facts: [string, string][] = [[side === "l" ? tr("ยอดขาย", "Sales", "销售额") : tr("รับชำระ", "Received", "收款"), baht(r.value)], [tr("สัดส่วน", "Share", "占比"), pc(share(r.value, side === "l" ? gross : payTotal))]];
    return side === "l" ? { k: "branch", title: r.label, facts, ...(top[i] ? { v: top[i].id } : { not: top.map((b) => b.id) }) } : { k: "pay", title: r.label, facts, ...(m.pay[i] && i < 5 ? { v: r.label } : { not: m.pay.slice(0, 5).map((p) => p.label) }) }; };
  const node = (id: string, r: Row, total: number, tone: number, side: "l" | "r") => (
    <button type="button" onClick={() => onPick(pickOf(Number(id.slice(1)), r, side))} key={id} className="relative block w-full text-left rounded-xl border border-line bg-surface hover:border-ink/40 px-2 sm:px-3 py-1.5 min-w-0">
      <span className="flex items-baseline gap-2 min-w-0"><span className="text-[12px] font-medium truncate flex-1" title={r.label}>{r.label}</span><b className="hidden sm:inline text-[11.5px] font-semibold tnum shrink-0">{pc(share(r.value, total))}</b></span>
      <span className="hidden sm:block text-[11px] text-muted tnum truncate">{baht(r.value)}</span>
      <span className="flex justify-between sm:hidden text-[11px] text-muted tnum"><b className="font-semibold text-ink">{pc(share(r.value, total))}</b>{compact(r.value)}</span>
      {/* จุดต่อเส้นอยู่ที่ขอบการ์ด — เส้นไม่ลอดหลังการ์ด */}
      <span className={`absolute top-1/2 -translate-y-1/2 ${side === "l" ? "-right-[5px]" : "-left-[5px]"}`}><BeamNode id={id} className="w-2.5 h-2.5 rounded-full ring-2 ring-surface" style={{ background: viz(tone) }}>{null}</BeamNode></span>
    </button>
  );
  return (
    <BeamCanvas className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-5 sm:gap-x-20 text-ink">
      <div className="space-y-2 min-w-0">{left.map((r, i) => node(`b${i}`, r, gross, 1, "l"))}</div>
      <BeamNode id="hub">
        <button type="button" onClick={() => onPick({ k: "metric", id: "gross", title: tr("ยอดขายรวม", "Total sales", "总销售额"), facts: [[tr("ยอดขาย", "Sales", "销售额"), baht(gross)], [tr("จำนวนบิล", "Bills", "单据数"), formatInt(m.kpi.bills)]] })} className="h-[76px] w-[76px] sm:h-[116px] sm:w-[116px] rounded-full bg-ink text-surface grid place-items-center text-center">
          <span><span className="block text-[10.5px] opacity-90">{tr("ยอดขายรวม", "Total sales", "总销售额")}</span><span className="block text-[15px] sm:text-xl font-bold tnum leading-tight">฿{compact(gross)}</span><span className="block text-[10.5px] opacity-90 tnum">{formatInt(m.kpi.bills)} {tr("บิล", "bills", "单")}</span></span>
        </button>
      </BeamNode>
      <div className="space-y-2 min-w-0">{right.map((r, i) => node(`p${i}`, r, payTotal, i + 1, "r"))}</div>
      {left.map((r, i) => <Beam key={`b${i}`} from={`b${i}`} to="hub" variant="curve" orientation="horizontal" thickness={w(r.value, gross)} trackOpacity={0.12} colorFrom={viz(1)} colorTo={viz(7)} duration={2.4} delay={i * 0.25} />)}
      {right.map((r, i) => <Beam key={`p${i}`} from="hub" to={`p${i}`} variant="curve" orientation="horizontal" thickness={w(r.value, payTotal)} trackOpacity={0.12} colorFrom={viz(7)} colorTo={viz(i + 1)} duration={2.4} delay={1.2 + i * 0.25} />)}
    </BeamCanvas>
  );
}

function Donut({ rows, center, kind, onPick }: { rows: Row[]; center: string; kind: "pay" | "cat" | "brand"; onPick: (p: OvPick) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const list = fold(rows, 5), total = list.reduce((s, r) => s + r.value, 0) || 1, R = 46, C = 2 * Math.PI * R;
  let acc = 0;
  const cur = hot === null ? null : list[hot];
  const go = (i: number) => { const r = list[i], rest = i >= Math.min(5, rows.length); onPick({ k: kind, title: r.label, facts: [[center, baht(r.value)], [tr("สัดส่วน", "Share", "占比"), pc(share(r.value, total))], [tr("อันดับ", "Rank", "排名"), rest ? "—" : `${i + 1}/${rows.length}`]], ...(rest ? { not: rows.slice(0, 5).map((x) => x.label) } : { v: r.label }) }); };
  return (
    <div className="flex items-center gap-4">
      <div className="relative w-[128px] h-[128px] shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full" style={{ transform: "rotate(-90deg)" }}>
          {list.map((r, i) => { const len = (r.value / total) * C, off = -acc; acc += len; return <circle key={r.label} cx="60" cy="60" r={R} fill="none" stroke={viz(i + 1)} strokeWidth={hot === i ? 18 : 15} strokeOpacity={hot === null || hot === i ? 1 : 0.35} strokeDasharray={`${Math.max(len - (list.length > 1 ? 2 : 0), 0.5)} ${C}`} strokeDashoffset={off} onClick={() => go(i)} className="cursor-pointer" onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} />; })}
        </svg>
        <div className="absolute inset-0 grid place-items-center pointer-events-none text-center"><span><span className="block text-[15px] font-bold tnum leading-tight">{cur ? pc(share(cur.value, total)) : `฿${compact(total)}`}</span><span className="block text-[10px] text-muted max-w-[68px] truncate">{cur ? cur.label : center}</span></span></div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1">
        {list.map((r, i) => (
          <li key={r.label}><button type="button" onClick={() => go(i)} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} className={`w-full text-left text-xs flex items-start gap-2 rounded-md px-1 py-1 ${hot === i ? "bg-surface2" : ""}`}><span className="w-2.5 h-2.5 rounded-full shrink-0 mt-0.5" style={{ background: viz(i + 1) }} /><span className="min-w-0 flex-1"><span className="flex gap-2"><span className="truncate flex-1">{r.label}</span><b className="tnum font-semibold">{pc(share(r.value, total))}</b></span><span className="block text-[11px] text-muted tnum">{baht(r.value)}</span></span></button></li>
        ))}
      </ul>
    </div>
  );
}

function Columns({ rows, tone, fmt, onPick }: { rows: { label: string; value: number; prev?: number; tip?: string }[]; tone: number; fmt: (n: number) => string; onPick: (i: number) => void }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.value, r.prev ?? 0))), top = Math.max(...rows.map((r) => r.value)), sum = rows.reduce((s, r) => s + r.value, 0);
  return (
    <div className="flex items-end gap-1.5 h-full min-h-[172px]">
      {rows.map((r, i) => { const hi = r.value === top && top > 0; return (
        <button type="button" key={r.label} disabled={!r.value} onClick={() => onPick(i)} className="group flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1 rounded-lg enabled:hover:bg-surface2/70" title={[`${r.label}: ${fmt(r.value)} (${pc(share(r.value, sum))})`, r.prev !== undefined ? `${tr("ก่อนหน้า", "Previous", "上期")} ${fmt(r.prev)}` : "", r.tip ?? ""].filter(Boolean).join(" · ")}>
          <span className={`text-[10.5px] tnum whitespace-nowrap ${hi ? "font-semibold" : "text-muted"}`}>{r.value >= 1000 ? compact(r.value) : formatInt(r.value)}</span>
          <span className="w-full flex-1 min-h-0 flex items-end justify-center gap-[2px]">
            {r.prev !== undefined ? <span className="flex-1 max-w-[11px] rounded-t bg-muted/25" style={{ height: `${(r.prev / max) * 100}%` }} /> : null}
            <span className="flex-1 max-w-[24px] rounded-t" style={{ height: `${(r.value / max) * 100}%`, minHeight: r.value ? 3 : 0, background: viz(tone, hi ? 1 : 0.55) }} />
          </span>
          <span className="text-[10.5px] text-muted truncate max-w-full">{r.label}</span>
          <span className="text-[10px] text-muted tnum">{pc(share(r.value, sum))}</span>
        </button>); })}
    </div>
  );
}

type RankRow = { id: string; name: string; sub?: string; value: number };
function Rank({ rows, tone, onPick }: { rows: RankRow[]; tone: number; onPick: (id: string, r: RankRow, i: number) => void }) {
  if (!rows.length) return <Empty />;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="space-y-1">
      {rows.map((r, i) => { const inner = <>
        <span className={`w-4 text-[12px] tnum text-right shrink-0 ${i ? "text-muted" : "font-semibold"}`}>{i + 1}</span>
        <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><span className="truncate flex-1 font-medium" title={r.name} translate="no">{r.name}</span><b className="tnum font-semibold shrink-0">{baht(r.value)}</b></span>
          <span className="flex items-center gap-2 mt-1"><span className="h-1.5 flex-1 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: viz(tone) }} /></span>{r.sub ? <span className="text-[10.5px] text-muted tnum shrink-0 min-w-[46px] text-right">{r.sub}</span> : null}</span></span></>;
        return <li key={r.id} className="text-xs"><button type="button" onClick={() => onPick(r.id, r, i)} className="w-full text-left flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 -mx-1.5 hover:bg-surface2/70">{inner}</button></li>; })}
    </ol>
  );
}

// จากยอดก่อนลด → สุทธิ
function Net({ k, onPick }: { k: OverviewModel["kpi"]; onPick: (p: OvPick) => void }) {
  const before = k.gross + k.disc, max = Math.max(1, before);
  const rows = [
    { id: "gross" as MetricId, label: tr("ยอดก่อนส่วนลด", "Before discount", "折扣前金额"), start: 0, v: before, minus: false },
    { id: "disc" as MetricId, label: tr("ส่วนลด", "Discounts", "折扣"), start: k.gross, v: k.disc, minus: true },
    { id: "gross" as MetricId, label: tr("ยอดขาย", "Sales", "销售额"), start: 0, v: k.gross, minus: false },
    { id: "net" as MetricId, label: tr("คืนเงิน", "Refunds", "退款"), start: Math.max(0, k.gross - k.refunds), v: k.refunds, minus: true },
    { id: "net" as MetricId, label: tr("ใบลดหนี้", "Credit notes", "红字发票"), start: Math.max(0, k.net), v: k.cn, minus: true },
    { id: "net" as MetricId, label: tr("ยอดสุทธิ", "Net sales", "净销售额"), start: 0, v: Math.max(0, k.net), minus: false },
  ];
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <button type="button" key={r.label} onClick={() => onPick({ k: "metric", id: r.id, title: r.label, facts: [[r.label, `${r.minus && r.v ? "−" : ""}${baht(r.v)}`], [tr("เทียบยอดก่อนลด", "Of pre-discount", "占折前"), `${share(r.v, before).toFixed(1)}%`]] })} className="block w-full text-left text-[12px] rounded-lg px-1.5 -mx-1.5 py-1 hover:bg-surface2/70">
          <span className="flex justify-between gap-2"><span className={r.minus ? "text-muted" : "font-medium"}>{r.minus ? "− " : ""}{r.label}</span><span className={`tnum ${r.minus ? "text-muted" : "font-semibold"}`}>{r.minus && r.v ? "−" : ""}{baht(r.v)}<span className="inline-block w-12 text-right text-[11px] font-normal text-muted">{r.v ? `${share(r.v, before).toFixed(1)}%` : ""}</span></span></span>
          <span className="block relative h-2 rounded-full bg-surface2/70 mt-1 overflow-hidden"><span className="absolute inset-y-0 rounded-full" style={{ left: `${(r.start / max) * 100}%`, width: `${r.v ? Math.max((r.v / max) * 100, 0.8) : 0}%`, background: viz(r.minus ? 2 : 1, r.minus ? 1 : r.id === "net" ? 1 : 0.6) }} /></span>
        </button>
      ))}
    </div>
  );
}

function Heat({ h, onPick }: { h: OverviewModel["heat"]; onPick: (p: OvPick) => void }) {
  const a = h.hours[0], n = h.hours[1] - a + 1, [hot, setHot] = useState<[number, number] | null>(null), all = h.g.flat().reduce((s, v) => s + v, 0);
  const day = h.g.map((r) => r.reduce((s, v) => s + v, 0)), hour = Array.from({ length: n }, (_, i) => h.g.reduce((s, r) => s + r[a + i], 0)), hm = Math.max(1, ...hour), hh = (x: number) => `${String(x).padStart(2, "0")}:00`;
  const facts = (d: number, x: number): [string, string][] => { const v = h.g[d][x], b = h.n?.[d][x]; return [[tr("ยอดขาย", "Sales", "销售额"), baht(v)], ...(b !== undefined ? [[tr("จำนวนบิล", "Bills", "单据数"), formatInt(b)], [tr("เฉลี่ยต่อบิล", "Avg per bill", "客单价"), baht(b ? v / b : 0)]] as [string, string][] : []), [tr("สัดส่วน", "Share", "占比"), pc(share(v, all))]]; };
  return (
    <div className="overflow-x-auto" onMouseLeave={() => setHot(null)}>
      <div className="grid gap-[3px] min-w-[520px]" style={{ gridTemplateColumns: `28px repeat(${n}, minmax(0,1fr)) 46px` }}>
        <span />{hour.map((v, i) => <span key={i} title={`${hh(a + i)} · ${baht(v)}`} className="h-8 flex items-end justify-center"><span className="w-full max-w-[18px] rounded-t bg-muted/35" style={{ height: `${(v / hm) * 100}%` }} /></span>)}<span className="self-end text-[10.5px] text-muted text-right">{tr("รวม", "Total", "合计")}</span>
        {h.g.map((row, d) => [<span key={`d${d}`} className="text-[11px] text-muted self-center">{DAYS()[d]}</span>,
          ...row.slice(a, h.hours[1] + 1).map((v, i) => <button type="button" key={`${d}-${i}`} disabled={!v} aria-label={`${DAYS()[d]} ${hh(a + i)} ${baht(v)}`} onMouseEnter={() => setHot([d, a + i])} onFocus={() => setHot([d, a + i])} onClick={() => onPick({ k: "hour", d, h: a + i, title: `${DAYS()[d]} ${hh(a + i)}`, facts: facts(d, a + i) })} className="h-[24px] rounded-md enabled:hover:ring-2 enabled:hover:ring-ink/40" style={{ background: v ? viz(1, 0.14 + (v / h.max) * 0.86) : "rgb(var(--c-surface-2))" }} />),
          <button type="button" key={`t${d}`} disabled={!day[d]} onClick={() => onPick({ k: "weekday", d, title: DAYS()[d], facts: [[tr("ยอดขาย", "Sales", "销售额"), baht(day[d])], [tr("สัดส่วน", "Share", "占比"), pc(share(day[d], all))]] })} className="text-[11px] tnum text-right self-center enabled:hover:underline">{day[d] ? compact(day[d]) : "—"}</button>])}
        <span />{Array.from({ length: n }, (_, i) => <span key={i} className="text-[10px] text-muted text-center tnum">{(a + i) % 2 === 0 ? a + i : ""}</span>)}<span />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] min-h-[18px]">
        <p className="tnum">{(() => { const [d, x] = hot ?? [h.peak.d, h.peak.h]; return <><b className="font-semibold">{hot ? "" : `${tr("พีคสุด", "Peak", "高峰")} `}{DAYS()[d]} {hh(x)}</b><span className="text-muted">{facts(d, x).map(([k, v]) => ` · ${k} ${v}`).join("")}</span></>; })()}</p>
        <p className="ml-auto flex items-center gap-1.5 text-[10.5px] text-muted">{tr("น้อย", "Low", "少")}{[0.2, 0.4, 0.6, 0.8, 1].map((x) => <span key={x} className="w-4 h-2 rounded-sm" style={{ background: viz(1, x) }} />)}{tr("มาก", "High", "多")}</p>
      </div>
    </div>
  );
}

/** ข้อสังเกตจากตัวเลขชุดเดียวกับกราฟ (ไม่ใช้ AI) — กดแล้วไปที่มา */
function insights(m: OverviewModel): { key: string; text: ReactNode; pick: OvPick }[] {
  const k = m.kpi, out: ReturnType<typeof insights> = []; if (!k.bills) return out;
  const sales = tr("ยอดขาย", "Sales", "销售额"), sh = tr("สัดส่วน", "Share", "占比");
  // บิลส่วนใหญ่ไม่มีเวลาขาย (Lark) → ไม่สรุปช่วงพีคจากไม่กี่บิล
  const timed = m.heat.n?.flat().reduce((a, b) => a + b, 0) ?? k.bills;
  if (m.heat.peak.v && timed >= k.bills / 2) { const { d, h, v } = m.heat.peak, t = `${DAYS()[d]} ${String(h).padStart(2, "0")}:00`; out.push({ key: "peak", text: <>{tr("ช่วงขายดีสุด", "Busiest time", "最旺时段")} <b>{t}</b></>, pick: { k: "hour", d, h, title: t, facts: [[sales, baht(v)]] } }); }
  const b = m.topBranches[0]; if (b && m.topBranches.length > 1) out.push({ key: "branch", text: <><b>{b.name}</b> {tr("ทำยอด", "made", "占")} {pc(share(b.value, k.gross))}</>, pick: { k: "branch", v: b.id, title: b.name, facts: [[sales, baht(b.value)], [sh, pc(share(b.value, k.gross))]] } });
  const p = m.topProducts.find((x) => !NO_ITEM.test(x.name)); if (p) out.push({ key: "item", text: <span className="inline-flex min-w-0 max-w-[280px] gap-1"><span className="shrink-0">{tr("ขายดี", "Top item", "畅销")}</span><b className="truncate">{p.name}</b></span>, pick: { k: "product", v: p.sku, title: p.name, facts: [[sales, baht(p.sales)], [tr("จำนวน", "Quantity", "数量"), formatInt(p.qty)]] } });
  return out;
}

/** ลิงก์แชร์ (ไม่มีรายการบิล): กดแล้วเห็นตัวเลขของจุดนั้น */
function Peek({ p, onClose }: { p: OvPick; onClose: () => void }) {
  return (
    <div role="dialog" aria-label={p.title} className="fixed z-[80] inset-x-3 bottom-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[340px] rounded-2xl border border-line bg-surface shadow-2xl p-4">
      <div className="flex items-start gap-2 mb-2"><p className="text-[14px] font-semibold min-w-0 flex-1 break-words">{p.title}</p><button type="button" aria-label={tr("ปิด", "Close", "关闭")} onClick={onClose} className="h-8 w-8 -mt-1 -mr-1 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={15} /></button></div>
      <dl className="divide-y divide-line text-[13px]">{p.facts.map(([k, v], i) => (k ? <div key={i} className="flex justify-between gap-4 py-1.5"><dt className="text-muted">{k}</dt><dd className="tnum font-medium text-right">{v}</dd></div> : <p key={i} className="py-1.5 text-muted text-[12px]">{v}</p>))}</dl>
    </div>
  );
}
const LIMITS = [0, 500, 1000, 3000, 5000, 10000, 20000, Infinity];

export function OverviewView({ m, onDrill, onPick }: { m: OverviewModel; onDrill?: (tab: "branch" | "staff" | "bills", patch?: Record<string, unknown>) => void; /** หน้ายอดขาย: เปิดที่มาพร้อมบิล · ไม่ส่งมา (ลิงก์แชร์) = แสดงเฉพาะตัวเลขของจุดนั้น */ onPick?: (p: OvPick) => void }) {
  const k = m.kpi, tips = insights(m), t = m.trend, [peek, setPeek] = useState<OvPick | null>(null), pick = onPick ?? setPeek;
  const link = (to: "branch" | "staff", text: string) => (onDrill ? <button type="button" onClick={() => onDrill(to)} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-0.5 shrink-0">{text}<ArrowUpRight size={12} /></button> : null);
  const gpBase = k.gpGross ?? k.gross, gpPct = gpBase ? ((k.gp / (gpBase / 1.07)) * 100).toFixed(1) : "0";
  // ต้นทุนยังไม่ถูกกรอก = กำไรเท่ายอดขาย → บอกตรง ๆ แทนการโชว์ GP 100%
  const noCost = gpBase > 0 && k.gp >= (gpBase / 1.07) * 0.99, part = k.gpGross !== undefined && k.gpGross < k.gross;
  const gpSub = noCost ? tr("สินค้ายังไม่กรอกต้นทุน", "Product costs not entered yet", "商品成本尚未录入") : part ? tr(`GP ${gpPct}% · เฉพาะบิล POS`, `GP ${gpPct}% · POS bills only`, `毛利率 ${gpPct}% · 仅 POS`) : `GP ${gpPct}% ${tr("ของยอดก่อน VAT", "of pre-VAT", "占税前金额")}`;
  const perBill = k.bills ? (k.units / k.bills).toFixed(1) : "0", bill = tr("บิล", "bills", "单"), sales = tr("ยอดขาย", "Sales", "销售额"), sh = tr("สัดส่วน", "Share", "占比"), memRate = share(k.members, k.bills);
  const facts: Fact[] = [
    { id: "net", label: tr("ยอดสุทธิ", "Net sales", "净销售额"), value: <AnimatedNumber value={k.net} money />, text: baht(k.net), sub: k.refunds || k.cn ? tr(`หักคืน ${baht(k.refunds)} · ลดหนี้ ${baht(k.cn)}`, `less refunds ${baht(k.refunds)} · credits ${baht(k.cn)}`, `扣退款 ${baht(k.refunds)} · 红字 ${baht(k.cn)}`) : tr("ไม่มีคืนเงินหรือลดหนี้", "No refunds or credits", "无退款或红字") },
    { id: "bills", label: tr("จำนวนบิล", "Bills", "单据数"), value: <AnimatedNumber value={k.bills} />, text: formatInt(k.bills), delta: pct(k.bills, k.pBills), showDelta: k.hasPrev, spark: t.bills, sub: k.voids ? tr(`ยกเลิก ${k.voids} บิล ${baht(k.voidAmt)}`, `${k.voids} voided ${baht(k.voidAmt)}`, `作废 ${k.voids} 张 ${baht(k.voidAmt)}`) : tr("ไม่มีบิลยกเลิก", "No voided bills", "无作废单据") },
    { id: "avg", label: tr("เฉลี่ยต่อบิล", "Avg per bill", "客单价"), value: <AnimatedNumber value={k.avg} money />, text: baht(k.avg), delta: pct(k.avg, k.pAvg), showDelta: k.hasPrev && k.pBills > 0, spark: t.bills?.map((n, i) => (n ? t.cur[i] / n : 0)), sub: tr(`${formatInt(k.units)} ชิ้น · ${perBill} ชิ้นต่อบิล`, `${formatInt(k.units)} units · ${perBill} per bill`, `${formatInt(k.units)} 件 · 每单 ${perBill} 件`) },
    { id: "disc", label: tr("ส่วนลด", "Discounts", "折扣"), value: <AnimatedNumber value={k.disc} money />, text: baht(k.disc), spark: t.disc, sub: `${share(k.disc, k.gross + k.disc).toFixed(1)}% ${tr("ของยอดก่อนลด", "of pre-discount", "占折前金额")}` },
    ...(k.showCost ? [{ id: "gp" as const, label: tr("กำไรขั้นต้น", "Gross profit", "毛利"), value: <AnimatedNumber value={k.gp} money />, text: baht(k.gp), spark: t.gp, sub: gpSub }] : []),
    { id: "members", label: tr("บิลที่ผูกลูกค้า", "Bills with a customer", "关联客户的单据"), value: <AnimatedNumber value={memRate} decimals={memRate > 0 && memRate < 10 ? 1 : 0} suffix="%" />, text: `${memRate.toFixed(1)}%`, spark: t.members, sub: tr(`${formatInt(k.members)} จาก ${formatInt(k.bills)} บิล`, `${formatInt(k.members)} of ${formatInt(k.bills)} bills`, `${formatInt(k.bills)} 单中 ${formatInt(k.members)} 单`) },
  ];
  return (
    <div className="space-y-4">
      <div className="grid xl:grid-cols-[minmax(0,1fr)_420px] gap-4">
        <section data-guide="sales-overview-trend" className="card p-4 sm:p-5 min-w-0">
          <button type="button" onClick={() => pick({ k: "metric", id: "gross", title: sales, facts: [[sales, baht(k.gross)], [tr("ช่วงก่อนหน้า", "Previous", "上期"), baht(k.pGross)]] })} className="block text-left rounded-lg -mx-1.5 px-1.5 hover:bg-surface2/60">
            <span className="block text-[13px] text-muted">{sales}</span>
            <span className="flex flex-wrap items-baseline gap-x-3"><AnimatedNumber value={k.gross} money className="text-[32px] sm:text-[40px] font-semibold tnum leading-none tracking-tight" />{k.hasPrev ? <span className="text-[13px] text-muted tnum"><span className={pct(k.gross, k.pGross) >= 0 ? "text-ok" : "text-danger"}>{pct(k.gross, k.pGross) >= 0 ? "+" : "−"}{Math.abs(pct(k.gross, k.pGross)).toFixed(1)}%</span> {tr(`จาก ${baht(k.pGross)}`, `from ${baht(k.pGross)}`, `上期 ${baht(k.pGross)}`)}</span> : <span className="text-[12.5px] text-muted">{tr("ไม่มีช่วงก่อนหน้าให้เทียบ", "No previous period to compare", "无上期数据可比")}</span>}</span>
          </button>
          <div className="mt-3">{k.bills ? <Trend t={t} onPick={pick} /> : <Empty text={tr("ไม่มียอดขายในช่วงนี้", "No sales in this period", "此期间暂无销售")} />}</div>
          {tips.length ? <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 pt-3 border-t border-line text-[12.5px] text-muted">{tips.map((x) => <button key={x.key} type="button" onClick={() => pick(x.pick)} className="min-w-0 text-left hover:text-ink [&_b]:font-semibold [&_b]:text-ink">{x.text}</button>)}</div> : null}
        </section>
        <section data-guide="sales-overview-kpi" className="card overflow-hidden min-w-0 flex flex-col"><Ledger rows={facts} onPick={pick} /></section>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Box data-guide="sales-overview-flow" className="lg:col-span-2" title={tr("เงินมาจากสาขาไหน รับเข้าทางไหน", "Where money comes from and how it's paid", "资金来源与收款方式")} action={<span className="text-[11px] text-muted hidden sm:inline">{tr("เส้นหนา = ยอดมาก", "Thicker = larger", "线越粗金额越大")}</span>}>
          {k.bills ? <MoneyFlow m={m} onPick={pick} /> : <Empty />}
        </Box>
        <Box title={tr("จากยอดก่อนลดถึงยอดสุทธิ", "Pre-discount to net", "折前金额至净额")}><Net k={k} onPick={pick} /></Box>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Box title={tr("วิธีรับชำระ", "Payment methods", "付款方式")}>{m.pay.length ? <Donut kind="pay" onPick={pick} rows={m.pay} center={tr("รับชำระ", "Received", "收款")} /> : <Empty />}</Box>
        <Box title={m.catKind === "brand" ? tr("สัดส่วนตามแบรนด์", "Share by brand", "品牌占比") : tr("หมวดสินค้า", "Categories", "商品类别")} action={m.catKind === "brand" ? <span className="text-[10.5px] text-muted text-right">{tr("ยังไม่ตั้งหมวด", "No categories", "未设类别")}</span> : null}>{m.categories.length ? <Donut kind={m.catKind === "brand" ? "brand" : "cat"} onPick={pick} rows={m.categories} center={m.catKind === "brand" ? tr("ตามแบรนด์", "By brand", "按品牌") : tr("ยอดสินค้า", "Product sales", "商品销售")} /> : <Empty />}</Box>
        <Box title={tr("ช่องทางขาย", "Sales channels", "销售渠道")}><Rank tone={3} onPick={(id, r, i) => pick({ k: "ch", title: r.name, facts: [[sales, baht(r.value)], [sh, r.sub ?? ""]], ...(i >= Math.min(4, m.ch.length) ? { not: m.ch.slice(0, 4).map((c) => c.label) } : { v: id }) })} rows={fold(m.ch, 4).map((r) => ({ id: r.label, name: r.label, value: r.value, sub: pc(share(r.value, k.gross)) }))} /></Box>
        <Box title={tr("ขนาดบิล", "Bill size", "单据金额分布")} action={<span className="text-[11px] text-muted">{tr("จำนวนบิล", "bill count", "单数")}</span>}><Columns tone={5} rows={m.basket} fmt={(n) => `${formatInt(n)} ${bill}`} onPick={(i) => pick({ k: "basket", min: LIMITS[i], max: LIMITS[i + 1], title: `${tr("บิลขนาด", "Bills of", "单据金额")} ${m.basket[i].label}`, facts: [[tr("จำนวนบิล", "Bills", "单据数"), formatInt(m.basket[i].value)], [sh, pc(share(m.basket[i].value, k.bills))]] })} /></Box>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Box data-guide="sales-overview-heat" className="lg:col-span-2" title={tr("ขายดีวันไหน เวลาไหน", "Busy days and hours", "旺销日与时段")} action={m.heat.noTimeLark ? <span className="text-[11px] text-muted text-right">{tr("ไม่รวมบิล Lark (ระบบเดิมไม่มีเวลาขาย)", "Excludes Lark bills (no sale time)", "不含 Lark 单据（无销售时间）")}</span> : null}>{m.heat.peak.v ? <Heat h={m.heat} onPick={pick} /> : <Empty />}</Box>
        <Box title={tr("รายวันในสัปดาห์", "By weekday", "按星期")} action={k.hasPrev ? <span className="text-[11px] text-muted">{tr("เทา = ช่วงก่อนหน้า", "Grey = previous", "灰色 = 上期")}</span> : null}><Columns tone={1} rows={m.weekday.map((w) => ({ label: w.label, value: w.cur, prev: k.hasPrev ? w.prev : undefined, tip: w.bills !== undefined ? `${formatInt(w.bills)} ${bill}` : undefined }))} fmt={baht} onPick={(d) => { const w = m.weekday[d]; pick({ k: "weekday", d, title: w.label, facts: [[sales, baht(w.cur)], ...(w.bills !== undefined ? [[tr("จำนวนบิล", "Bills", "单据数"), formatInt(w.bills)]] as [string, string][] : []), ...(k.hasPrev ? [[tr("ช่วงก่อนหน้า", "Previous", "上期"), baht(w.prev)]] as [string, string][] : [])] }); }} /></Box>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Box title={tr("สินค้าขายดี", "Top products", "畅销商品")}><Rank tone={2} onPick={(id, r) => pick({ k: "product", v: id, title: r.name, facts: [[sales, baht(r.value)], [tr("จำนวน", "Quantity", "数量"), r.sub ?? ""], ["SKU", id]] })} rows={m.topProducts.map((p) => ({ id: p.sku, name: p.name, value: p.sales, sub: `${formatInt(p.qty)} ${tr("ชิ้น", "pcs", "件")}` }))} /></Box>
        <Box title={tr("สาขาท็อป", "Top branches", "门店排行")} action={link("branch", tr("ดูทุกสาขา", "All branches", "全部门店"))}><Rank tone={3} onPick={(id, r) => pick({ k: "branch", v: id, title: r.name, facts: [[sales, baht(r.value)], [tr("รายละเอียด", "Details", "详情"), r.sub ?? ""]] })} rows={m.topBranches.map((b) => ({ ...b, sub: `${b.bills !== undefined ? `${formatInt(b.bills)} ${bill} · ` : ""}${pc(share(b.value, k.gross))}` }))} /></Box>
        <Box title={tr("พนักงานท็อป", "Top staff", "员工排行")} action={link("staff", tr("ผลงานทั้งหมด", "All performance", "全部业绩"))}><Rank tone={7} onPick={(id, r) => pick({ k: "staff", v: id, title: r.name, facts: [[sales, baht(r.value)], [tr("จำนวนบิล", "Bills", "单据数"), r.sub ?? ""]] })} rows={m.topStaff.map((x) => ({ id: x.id, name: x.name, value: x.value, sub: `${formatInt(x.bills)} ${bill} · ${tr("เฉลี่ย", "avg", "均")} ${compact(x.bills ? x.value / x.bills : 0)}` }))} /></Box>
      </div>
      {k.refunds || k.cn || k.voids ? <p className="text-[11.5px] text-muted">{tr("ยอดสุทธิ = ยอดขาย − คืนเงินจากใบรับคืน − ใบลดหนี้ส่วนลด (ลงตามวันที่เกิด) · บิลยกเลิกไม่นับในยอดขาย", "Net = sales − return refunds − discount credit notes (by occurrence date) · voided bills excluded", "净额 = 销售额 − 退货退款 − 折扣红字发票（按发生日期）· 作废单据不计入")}</p> : null}
      {peek ? <Peek p={peek} onClose={() => setPeek(null)} /> : null}
    </div>
  );
}
