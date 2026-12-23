"use client";
// ภาพรวมยอดขาย (หน้า /admin/sales?tab=overview + ลิงก์แชร์ภาพนิ่ง) — รับ OverviewModel ที่สรุปแล้ว ไม่คำนวณยอดใหม่
//   สี: ชุด --viz-1..7 (ตรวจตาบอดสีแล้ว) · ตัวหนังสือใช้สีข้อความปกติเสมอ · ทุกสีมีชื่อ+ตัวเลขกำกับ
import { useMemo, useState, type ReactNode } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, BadgePercent, CalendarDays, Clock, Coins, CreditCard, Crown, Minus, Package, ReceiptText, RotateCcw, ShoppingBag, Sparkles, Store, TrendingDown, TrendingUp, Users, Wallet, Waypoints } from "lucide-react";
import { formatTHB, formatInt } from "@/lib/money";
import { tr } from "@/lib/i18n/tr";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Beam, BeamCanvas, BeamNode } from "@/components/ui/animated-beam";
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

function Delta({ v, show }: { v: number; show: boolean }) {
  if (!show) return null;
  const up = v > 0.5, down = v < -0.5, I = up ? TrendingUp : down ? TrendingDown : Minus;
  return <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full tnum shrink-0 ${up ? "bg-ok/12 text-ok" : down ? "bg-danger/10 text-danger" : "bg-surface2 text-muted"}`}><I size={11} />{Math.abs(v) >= 1000 ? ">999" : Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%</span>;
}
function Box({ title, icon, tone = 1, action, children, className = "", "data-guide": guide }: { title: string; icon: ReactNode; tone?: number; action?: ReactNode; children: ReactNode; className?: string; "data-guide"?: string }) {
  return (
    <section data-guide={guide} className={`card p-4 min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-[13px] font-semibold flex items-center gap-2 min-w-0"><span className="h-6 w-6 rounded-lg grid place-items-center shrink-0" style={{ background: viz(tone, 0.14), color: viz(tone) }}>{icon}</span><span className="truncate">{title}</span></h3>
        {action}
      </div>
      {children}
    </section>
  );
}
const Empty = ({ text }: { text?: string }) => <p className="text-xs text-muted py-6 text-center">{text ?? tr("ไม่มีข้อมูล", "No data", "暂无数据")}</p>;

function Kpi({ label, value, sub, delta, showDelta, tone, icon }: { label: string; value: ReactNode; sub: string; delta?: number; showDelta?: boolean; tone: number; icon: ReactNode }) {
  return (
    <div className="card relative overflow-hidden px-3.5 py-3 min-w-0 flex flex-col justify-center">
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: viz(tone) }} />
      <div className="flex items-center justify-between gap-1.5">
        <p className="text-[11.5px] text-muted flex items-center gap-1.5 min-w-0"><span className="shrink-0" style={{ color: viz(tone) }}>{icon}</span><span className="truncate">{label}</span></p>
        <Delta v={delta ?? 0} show={!!showDelta} />
      </div>
      <p className="text-xl font-bold tnum leading-tight mt-1.5 truncate">{value}</p>
      <p className="text-[11px] text-muted truncate mt-0.5" title={sub}>{sub}</p>
    </div>
  );
}

// ── แนวโน้ม: ช่วงนี้ = พื้นที่ไล่สี · ช่วงก่อนหน้า = เส้นประ · จุด = สูงสุด ──
function Trend({ t }: { t: OverviewModel["trend"] }) {
  const data = useMemo(() => t.cur.map((v, i) => ({ label: t.labels[i], cur: v, prev: t.prev[i] ?? 0 })), [t]);
  const hasPrev = t.prev.some((v) => v > 0), used = t.cur.filter((v) => v > 0);
  const avg = used.length ? t.cur.reduce((s, v) => s + v, 0) / t.cur.length : 0, best = t.cur.indexOf(Math.max(...t.cur));
  return (
    <div className="h-[230px] sm:h-[270px] -ml-1">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 14, right: 10, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="ovFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={viz(7)} stopOpacity={0.34} /><stop offset="60%" stopColor={viz(1)} stopOpacity={0.1} /><stop offset="100%" stopColor={viz(1)} stopOpacity={0} /></linearGradient>
            <linearGradient id="ovLine" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stopColor={viz(1)} /><stop offset="100%" stopColor={viz(7)} /></linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={22} tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} dy={4} />
          <YAxis width={42} tickLine={false} axisLine={false} tickCount={4} tickFormatter={compact} tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} />
          <Tooltip cursor={{ stroke: "rgb(var(--c-muted))", strokeOpacity: 0.4 }} content={({ active, payload }) => {
            const p = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
            return p ? (
              <div className="rounded-xl bg-surface border border-line shadow-lg px-3 py-2 text-[12px] tnum">
                <p className="text-muted mb-1">{p.label}</p>
                <p className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: viz(7) }} />{tr("ช่วงนี้", "This period", "本期")}<b className="ml-auto pl-4">{baht(p.cur)}</b></p>
                {hasPrev ? <p className="flex items-center gap-2 text-muted"><span className="w-2.5 border-t-2 border-dashed border-muted" />{tr("ช่วงก่อนหน้า", "Previous", "上期")}<span className="ml-auto pl-4">{baht(p.prev)}</span></p> : null}
              </div>
            ) : null;
          }} />
          {avg > 0 && data.length > 2 ? <ReferenceLine y={avg} stroke={viz(2)} strokeOpacity={0.7} strokeDasharray="2 4" /> : null}
          {hasPrev ? <Line type="monotone" dataKey="prev" stroke="rgb(var(--c-muted))" strokeOpacity={0.6} strokeDasharray="4 4" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} /> : null}
          <Area type="monotone" dataKey="cur" stroke="url(#ovLine)" strokeWidth={2.5} fill="url(#ovFill)" dot={data.length === 1} activeDot={{ r: 5, fill: viz(7), stroke: "rgb(var(--c-surface))", strokeWidth: 2 }} animationDuration={500} />
          {best >= 0 && t.cur[best] > 0 ? <ReferenceDot x={data[best].label} y={t.cur[best]} r={5} fill={viz(2)} stroke="rgb(var(--c-surface))" strokeWidth={2} /> : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── เส้นทางเงิน: สาขา → ยอดขายรวม → วิธีรับชำระ (เส้นหนา = ยอดมาก) ──
function MoneyFlow({ m, onBranch }: { m: OverviewModel; onBranch?: () => void }) {
  const gross = m.kpi.gross;
  const left = fold(m.topBranches.map((b) => ({ label: b.name, value: b.value })), 5, gross), payTotal = m.pay.reduce((s, r) => s + r.value, 0), right = fold(m.pay, 5);
  const w = (v: number, t: number) => 1.5 + (share(v, t) / 100) * 6;
  const node = (id: string, r: Row, total: number, tone: number, side: "l" | "r") => (
    <div key={id} className="relative rounded-xl border border-line bg-surface shadow-sm px-2 sm:px-3 py-1.5 min-w-0">
      <span className="flex items-baseline gap-2 min-w-0"><span className="text-[12px] font-medium truncate flex-1" title={r.label}>{r.label}</span><b className="hidden sm:inline text-[11.5px] font-semibold tnum shrink-0">{pc(share(r.value, total))}</b></span>
      <span className="hidden sm:block text-[11px] text-muted tnum truncate">{baht(r.value)}</span>
      <span className="flex justify-between sm:hidden text-[11px] text-muted tnum"><b className="font-semibold text-ink">{pc(share(r.value, total))}</b>{compact(r.value)}</span>
      {/* จุดต่อเส้นอยู่ที่ขอบการ์ด — เส้นไม่ลอดหลังการ์ด */}
      <span className={`absolute top-1/2 -translate-y-1/2 ${side === "l" ? "-right-[5px]" : "-left-[5px]"}`}><BeamNode id={id} className="w-2.5 h-2.5 rounded-full ring-2 ring-surface" style={{ background: viz(tone) }}>{null}</BeamNode></span>
    </div>
  );
  return (
    <BeamCanvas className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-5 sm:gap-x-20 text-ink">
      <div className="space-y-2 min-w-0">{left.map((r, i) => node(`b${i}`, r, gross, 1, "l"))}</div>
      <BeamNode id="hub">
        <button type="button" disabled={!onBranch} onClick={onBranch} className="h-[76px] w-[76px] sm:h-[116px] sm:w-[116px] rounded-full text-white grid place-items-center text-center shadow-lg" style={{ background: "linear-gradient(135deg, #1b64be, #6a4ce2)" }}>
          <span><span className="block text-[10.5px] opacity-90">{tr("ยอดขายรวม", "Total sales", "总销售额")}</span><span className="block text-[15px] sm:text-xl font-bold tnum leading-tight">฿{compact(gross)}</span><span className="block text-[10.5px] opacity-90 tnum">{formatInt(m.kpi.bills)} {tr("บิล", "bills", "单")}</span></span>
        </button>
      </BeamNode>
      <div className="space-y-2 min-w-0">{right.map((r, i) => node(`p${i}`, r, payTotal, i + 1, "r"))}</div>
      {left.map((r, i) => <Beam key={`b${i}`} from={`b${i}`} to="hub" variant="curve" orientation="horizontal" thickness={w(r.value, gross)} trackOpacity={0.12} colorFrom={viz(1)} colorTo={viz(7)} duration={2.4} delay={i * 0.25} />)}
      {right.map((r, i) => <Beam key={`p${i}`} from="hub" to={`p${i}`} variant="curve" orientation="horizontal" thickness={w(r.value, payTotal)} trackOpacity={0.12} colorFrom={viz(7)} colorTo={viz(i + 1)} duration={2.4} delay={1.2 + i * 0.25} />)}
    </BeamCanvas>
  );
}

function Donut({ rows, center }: { rows: Row[]; center: string }) {
  const [hot, setHot] = useState<number | null>(null);
  const list = fold(rows, 5), total = list.reduce((s, r) => s + r.value, 0) || 1, R = 46, C = 2 * Math.PI * R;
  let acc = 0;
  const cur = hot === null ? null : list[hot];
  return (
    <div className="flex items-center gap-4">
      <div className="relative w-[128px] h-[128px] shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full" style={{ transform: "rotate(-90deg)" }}>
          {list.map((r, i) => { const len = (r.value / total) * C, off = -acc; acc += len; return <circle key={r.label} cx="60" cy="60" r={R} fill="none" stroke={viz(i + 1)} strokeWidth={hot === i ? 18 : 15} strokeOpacity={hot === null || hot === i ? 1 : 0.35} strokeDasharray={`${Math.max(len - (list.length > 1 ? 2 : 0), 0.5)} ${C}`} strokeDashoffset={off} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} />; })}
        </svg>
        <div className="absolute inset-0 grid place-items-center pointer-events-none text-center"><span><span className="block text-[15px] font-bold tnum leading-tight">{cur ? pc(share(cur.value, total)) : `฿${compact(total)}`}</span><span className="block text-[10px] text-muted max-w-[68px] truncate">{cur ? cur.label : center}</span></span></div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1">
        {list.map((r, i) => (
          <li key={r.label} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)} title={`${r.label} · ${baht(r.value)}`} className={`text-xs flex items-center gap-2 rounded-md px-1 py-0.5 ${hot === i ? "bg-surface2" : ""}`}><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: viz(i + 1) }} /><span className="truncate flex-1">{r.label}</span><b className="tnum font-semibold">{pc(share(r.value, total))}</b></li>
        ))}
      </ul>
    </div>
  );
}

function Columns({ rows, tone, fmt }: { rows: { label: string; value: number; prev?: number }[]; tone: number; fmt: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.value, r.prev ?? 0))), top = Math.max(...rows.map((r) => r.value));
  return (
    <div className="flex items-end gap-2 h-[150px]">
      {rows.map((r) => { const hi = r.value === top && top > 0; return (
        <div key={r.label} className="group flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1" title={`${r.label}: ${fmt(r.value)}${r.prev !== undefined ? ` · ${tr("ก่อนหน้า", "Previous", "上期")} ${fmt(r.prev)}` : ""}`}>
          <span className={`text-[10.5px] tnum whitespace-nowrap ${hi ? "font-semibold" : "opacity-0 group-hover:opacity-100 text-muted"}`}>{r.value >= 1000 ? compact(r.value) : formatInt(r.value)}</span>
          <div className="w-full flex-1 min-h-0 flex items-end justify-center gap-[2px]">
            {r.prev !== undefined ? <div className="flex-1 max-w-[12px] rounded-t bg-muted/25" style={{ height: `${(r.prev / max) * 100}%` }} /> : null}
            <div className="flex-1 max-w-[26px] rounded-t" style={{ height: `${(r.value / max) * 100}%`, minHeight: r.value ? 3 : 0, background: viz(tone, hi ? 1 : 0.5) }} />
          </div>
          <span className="text-[10.5px] text-muted truncate max-w-full">{r.label}</span>
        </div>); })}
    </div>
  );
}

type RankRow = { id: string; name: string; sub?: string; value: number };
function Rank({ rows, tone, onPick }: { rows: RankRow[]; tone: number; onPick?: (id: string) => void }) {
  if (!rows.length) return <Empty />;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="space-y-1">
      {rows.map((r, i) => { const inner = <>
        <span className="w-6 h-6 rounded-lg grid place-items-center text-[11px] font-bold shrink-0" style={i === 0 ? { background: viz(tone, 0.18), color: "rgb(var(--c-ink))" } : { background: "rgb(var(--c-surface-2))", color: "rgb(var(--c-muted))" }}>{i === 0 ? <Crown size={13} style={{ color: viz(tone) }} /> : i + 1}</span>
        <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><span className="truncate flex-1 font-medium" title={r.name} translate="no">{r.name}</span><b className="tnum font-semibold shrink-0">{baht(r.value)}</b></span>
          <span className="flex items-center gap-2 mt-1"><span className="h-1.5 flex-1 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: viz(tone) }} /></span>{r.sub ? <span className="text-[10.5px] text-muted tnum shrink-0 min-w-[46px] text-right">{r.sub}</span> : null}</span></span></>;
        return <li key={r.id} className="text-xs">{onPick ? <button type="button" onClick={() => onPick(r.id)} className="w-full text-left flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 -mx-1.5 hover:bg-surface2/70">{inner}</button> : <div className="flex items-center gap-2.5 py-1.5">{inner}</div>}</li>; })}
    </ol>
  );
}

// จากยอดก่อนลด → สุทธิ
function Net({ k }: { k: OverviewModel["kpi"] }) {
  const before = k.gross + k.disc, max = Math.max(1, before);
  const rows = [
    { label: tr("ยอดก่อนส่วนลด", "Before discount", "折扣前金额"), start: 0, v: before, tone: 1, minus: false },
    { label: tr("ส่วนลด", "Discounts", "折扣"), start: k.gross, v: k.disc, tone: 4, minus: true },
    { label: tr("ยอดขาย", "Sales", "销售额"), start: 0, v: k.gross, tone: 7, minus: false },
    { label: tr("คืนเงิน", "Refunds", "退款"), start: Math.max(0, k.gross - k.refunds), v: k.refunds, tone: 2, minus: true },
    { label: tr("ใบลดหนี้", "Credit notes", "红字发票"), start: Math.max(0, k.net), v: k.cn, tone: 5, minus: true },
    { label: tr("ยอดสุทธิ", "Net sales", "净销售额"), start: 0, v: Math.max(0, k.net), tone: 3, minus: false },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} className="text-[12px]">
          <div className="flex justify-between gap-2"><span className={r.minus ? "text-muted" : "font-medium"}>{r.minus ? "− " : ""}{r.label}</span><span className={`tnum ${r.minus ? "text-muted" : "font-semibold"}`}>{r.minus && r.v ? "−" : ""}{baht(r.v)}</span></div>
          <div className="relative h-2.5 rounded-full bg-surface2/70 mt-1 overflow-hidden"><div className="absolute inset-y-0 rounded-full" style={{ left: `${(r.start / max) * 100}%`, width: `${r.v ? Math.max((r.v / max) * 100, 0.8) : 0}%`, background: viz(r.tone) }} /></div>
        </div>
      ))}
    </div>
  );
}

function Heat({ h }: { h: OverviewModel["heat"] }) {
  const n = h.hours[1] - h.hours[0] + 1;
  return (
    <div className="overflow-x-auto">
      <div className="grid gap-[3px] min-w-[440px]" style={{ gridTemplateColumns: `28px repeat(${n}, minmax(0,1fr))` }}>
        <span />{Array.from({ length: n }, (_, i) => <span key={i} className="text-[10px] text-muted text-center tnum">{(h.hours[0] + i) % 2 === 0 ? h.hours[0] + i : ""}</span>)}
        {h.g.map((row, d) => [<span key={`d${d}`} className="text-[11px] text-muted self-center">{DAYS()[d]}</span>,
          ...row.slice(h.hours[0], h.hours[1] + 1).map((v, i) => <span key={`${d}-${i}`} title={`${DAYS()[d]} ${h.hours[0] + i}:00 · ${baht(v)}`} className="h-[22px] rounded-md hover:ring-2 hover:ring-ink/30" style={{ background: v ? viz(7, 0.18 + (v / h.max) * 0.82) : "rgb(var(--c-surface-2))" }} />)])}
      </div>
      <p className="mt-2 flex items-center justify-end gap-1.5 text-[10.5px] text-muted">{tr("น้อย", "Low", "少")}{[0.2, 0.4, 0.6, 0.8, 1].map((a) => <span key={a} className="w-4 h-2 rounded-sm" style={{ background: viz(7, a) }} />)}{tr("มาก", "High", "多")}</p>
    </div>
  );
}

/** ข้อสังเกตอัตโนมัติจากตัวเลขชุดเดียวกับกราฟ (ไม่ใช้ AI) */
function insights(m: OverviewModel): { icon: ReactNode; tone: number; text: ReactNode }[] {
  const k = m.kpi, out: { icon: ReactNode; tone: number; text: ReactNode }[] = [];
  if (!k.bills) return out;
  const bi = m.trend.cur.indexOf(Math.max(...m.trend.cur));
  if (m.trend.cur.length > 1 && m.trend.cur[bi] > 0) out.push({ icon: <CalendarDays size={13} />, tone: 2, text: <>{tr("ขายดีสุด", "Best", "最佳")} <b>{m.trend.labels[bi]}</b> · {baht(m.trend.cur[bi])}</> });
  if (m.heat.peak.v) out.push({ icon: <Clock size={13} />, tone: 7, text: <>{tr("ช่วงพีค", "Peak", "高峰")} <b>{DAYS()[m.heat.peak.d]} {String(m.heat.peak.h).padStart(2, "0")}:00</b></> });
  const b = m.topBranches[0]; if (b && m.topBranches.length > 1) out.push({ icon: <Store size={13} />, tone: 1, text: <><b>{b.name}</b> {tr("ทำยอด", "made", "占")} {pc(share(b.value, k.gross))}</> });
  const p = m.topProducts.find((x) => !NO_ITEM.test(x.name)); if (p) out.push({ icon: <Package size={13} />, tone: 3, text: <span className="inline-flex min-w-0 max-w-[260px] gap-1"><span className="shrink-0">{tr("ขายดี", "Top item", "畅销")}</span><b className="truncate">{p.name}</b></span> });
  if (k.disc > 0) out.push({ icon: <BadgePercent size={13} />, tone: 4, text: <>{tr("ให้ส่วนลด", "Discounts", "折扣")} <b>{share(k.disc, k.gross + k.disc).toFixed(1)}%</b></> });
  return out;
}

export function OverviewView({ m, onDrill }: { m: OverviewModel; onDrill?: (tab: "branch" | "staff" | "bills", patch?: Record<string, unknown>) => void }) {
  const k = m.kpi, tips = insights(m);
  const link = (to: "branch" | "staff", text: string) => (onDrill ? <button type="button" onClick={() => onDrill(to)} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-0.5 shrink-0">{text}<ArrowUpRight size={12} /></button> : null);
  const gpBase = k.gpGross ?? k.gross, gpPct = gpBase ? ((k.gp / (gpBase / 1.07)) * 100).toFixed(1) : "0";
  // ต้นทุนยังไม่ถูกกรอก = กำไรเท่ายอดขาย → บอกตรง ๆ แทนการโชว์ GP 100%
  const noCost = gpBase > 0 && k.gp >= (gpBase / 1.07) * 0.99, part = k.gpGross !== undefined && k.gpGross < k.gross;
  const gpSub = noCost ? tr("สินค้ายังไม่กรอกต้นทุน", "Product costs not entered yet", "商品成本尚未录入") : part ? tr(`GP ${gpPct}% · เฉพาะบิล POS`, `GP ${gpPct}% · POS bills only`, `毛利率 ${gpPct}% · 仅 POS`) : `GP ${gpPct}% ${tr("ของยอดก่อน VAT", "of pre-VAT", "占税前金额")}`;
  const perBill = k.bills ? (k.units / k.bills).toFixed(1) : "0";
  return (
    <div className="space-y-4">
      <div className="grid xl:grid-cols-[minmax(0,1fr)_430px] gap-4">
        <section data-guide="sales-overview-trend" className="card p-4 sm:p-5 min-w-0 relative overflow-hidden" style={{ backgroundImage: `radial-gradient(90% 120% at 0% 0%, ${viz(7, 0.13)}, transparent 55%), radial-gradient(70% 100% at 100% 0%, ${viz(1, 0.12)}, transparent 60%)` }}>
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div>
              <p className="text-[12.5px] text-muted flex items-center gap-1.5"><Coins size={14} style={{ color: viz(7) }} />{tr("ยอดขาย", "Sales", "销售额")}</p>
              <div className="flex items-center gap-2.5 mt-0.5"><AnimatedNumber value={k.gross} money className="text-[30px] sm:text-[36px] font-bold tnum leading-none" /><Delta v={pct(k.gross, k.pGross)} show={k.hasPrev} /></div>
              <p className="text-[12px] text-muted mt-1.5 tnum">{k.hasPrev ? tr(`ช่วงก่อนหน้า ${baht(k.pGross)}`, `Previous period ${baht(k.pGross)}`, `上期 ${baht(k.pGross)}`) : tr("ไม่มีข้อมูลช่วงก่อนหน้าให้เทียบ", "No previous period to compare", "无上期数据可比")}</p>
            </div>
            <div className="text-[11.5px] text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-ink">{m.trend.hourly ? tr("รายชั่วโมง", "Hourly", "每小时") : m.trend.monthly ? tr("รายเดือน", "Monthly", "每月") : tr("รายวัน", "Daily", "每日")}</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-1 rounded" style={{ background: viz(7) }} />{tr("ช่วงนี้", "This period", "本期")}</span>
              {k.hasPrev ? <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-muted" />{tr("ช่วงก่อนหน้า", "Previous", "上期")}</span> : null}
              <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted" style={{ borderColor: viz(2) }} />{tr("เฉลี่ย", "Average", "平均")}</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: viz(2) }} />{tr("สูงสุด", "Highest", "最高")}</span>
            </div>
          </div>
          <div className="mt-3">{k.bills ? <Trend t={m.trend} /> : <Empty text={tr("ไม่มียอดขายในช่วงนี้", "No sales in this period", "此期间暂无销售")} />}</div>
          {tips.length ? <div className="flex flex-wrap gap-2 mt-3"><span className="inline-flex items-center gap-1 text-[11.5px] text-muted"><Sparkles size={12} />{tr("ข้อสังเกต", "Highlights", "要点")}</span>{tips.map((x, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-2.5 py-1 text-[11.5px] min-w-0"><span className="shrink-0" style={{ color: viz(x.tone) }}>{x.icon}</span>{x.text}</span>)}</div> : null}
        </section>
        <div data-guide="sales-overview-kpi" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-2 gap-3 xl:auto-rows-fr">
          <Kpi tone={3} icon={<Wallet size={14} />} label={tr("ยอดสุทธิ (หลังคืน/ลดหนี้)", "Net (after refunds/credits)", "净额（扣除退款/红字）")} value={<AnimatedNumber value={k.net} money />} sub={k.refunds || k.cn ? tr(`คืน ${baht(k.refunds)} · ลดหนี้ ${baht(k.cn)}`, `Refunds ${baht(k.refunds)} · credits ${baht(k.cn)}`, `退款 ${baht(k.refunds)} · 红字 ${baht(k.cn)}`) : tr("ไม่มีคืนเงิน/ลดหนี้", "No refunds/credits", "无退款/红字")} />
          <Kpi tone={1} icon={<ReceiptText size={14} />} label={tr("จำนวนบิล", "Bills", "单据数")} value={<AnimatedNumber value={k.bills} />} delta={pct(k.bills, k.pBills)} showDelta={k.hasPrev} sub={k.voids ? tr(`ยกเลิก ${k.voids} บิล · ${baht(k.voidAmt)}`, `${k.voids} voided · ${baht(k.voidAmt)}`, `作废 ${k.voids} 张 · ${baht(k.voidAmt)}`) : tr("ไม่มีบิลยกเลิก", "No voided bills", "无作废单据")} />
          <Kpi tone={7} icon={<ShoppingBag size={14} />} label={tr("เฉลี่ยต่อบิล", "Avg per bill", "客单价")} value={<AnimatedNumber value={k.avg} money />} delta={pct(k.avg, k.pAvg)} showDelta={k.hasPrev && k.pBills > 0} sub={tr(`${formatInt(k.units)} ชิ้น · ${perBill} ชิ้น/บิล`, `${formatInt(k.units)} units · ${perBill} per bill`, `${formatInt(k.units)} 件 · ${perBill} 件/单`)} />
          <Kpi tone={4} icon={<BadgePercent size={14} />} label={tr("ส่วนลด", "Discounts", "折扣")} value={<AnimatedNumber value={k.disc} money />} sub={`${share(k.disc, k.gross + k.disc).toFixed(1)}% ${tr("ของยอดก่อนลด", "of pre-discount", "占折前金额")}`} />
          {k.showCost ? <Kpi tone={6} icon={<TrendingUp size={14} />} label={tr("กำไรขั้นต้น", "Gross profit", "毛利")} value={<AnimatedNumber value={k.gp} money />} sub={gpSub} /> : null}
          <Kpi tone={5} icon={<Users size={14} />} label={tr("บิลที่มีสมาชิก", "Member bills", "会员单据")} value={<AnimatedNumber value={share(k.members, k.bills)} suffix="%" />} sub={tr(`${formatInt(k.members)} จาก ${formatInt(k.bills)} บิล`, `${formatInt(k.members)} of ${formatInt(k.bills)} bills`, `${formatInt(k.bills)} 单中 ${formatInt(k.members)} 单`)} />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Box data-guide="sales-overview-flow" className="lg:col-span-2" tone={7} icon={<Waypoints size={14} />} title={tr("เส้นทางเงิน: สาขา → ยอดขาย → วิธีรับชำระ", "Money flow: branch → sales → payment", "资金流向：门店 → 销售 → 付款")} action={<span className="text-[11px] text-muted hidden sm:inline">{tr("เส้นหนา = ยอดมาก", "Thicker = larger", "线越粗金额越大")}</span>}>
          {k.bills ? <MoneyFlow m={m} onBranch={onDrill ? () => onDrill("branch") : undefined} /> : <Empty />}
        </Box>
        <Box tone={3} icon={<Wallet size={14} />} title={tr("จากยอดก่อนลด → ยอดสุทธิ", "Pre-discount → net", "折前金额 → 净额")}><Net k={k} /></Box>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Box tone={1} icon={<CreditCard size={14} />} title={tr("วิธีรับชำระ", "Payment methods", "付款方式")}>{m.pay.length ? <Donut rows={m.pay} center={tr("รับชำระ", "Received", "收款")} /> : <Empty />}</Box>
        <Box tone={2} icon={<Package size={14} />} title={m.catKind === "brand" ? tr("สัดส่วนตามแบรนด์", "Share by brand", "品牌占比") : tr("หมวดสินค้า", "Categories", "商品类别")} action={m.catKind === "brand" ? <span className="text-[10.5px] text-muted text-right">{tr("ยังไม่ตั้งหมวด", "No categories", "未设类别")}</span> : null}>{m.categories.length ? <Donut rows={m.categories} center={m.catKind === "brand" ? tr("ตามแบรนด์", "By brand", "按品牌") : tr("ตามหมวด", "By category", "按类别")} /> : <Empty />}</Box>
        <Box tone={3} icon={<Store size={14} />} title={tr("ช่องทางขาย", "Sales channels", "销售渠道")}><Rank tone={3} rows={fold(m.ch, 4).map((r) => ({ id: r.label, name: r.label, value: r.value, sub: pc(share(r.value, k.gross)) }))} /></Box>
        <Box tone={5} icon={<ReceiptText size={14} />} title={tr("ขนาดบิล (จำนวนบิล)", "Bill size (bill count)", "单据金额分布（单数）")}><Columns tone={5} rows={m.basket} fmt={(n) => `${formatInt(n)} ${tr("บิล", "bills", "单")}`} /></Box>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Box className="lg:col-span-2" tone={7} icon={<Clock size={14} />} title={tr("ช่วงเวลาขายดี (วัน × ชั่วโมง)", "Peak times (day × hour)", "销售高峰（日 × 时）")} action={m.heat.noTimeLark ? <span className="text-[11px] text-muted text-right">{tr("ไม่รวมบิล Lark (ระบบเดิมไม่มีเวลาขาย)", "Excludes Lark bills (no sale time)", "不含 Lark 单据（无销售时间）")}</span> : null}>{m.heat.peak.v ? <Heat h={m.heat} /> : <Empty />}</Box>
        <Box tone={1} icon={<CalendarDays size={14} />} title={tr("รายวันในสัปดาห์", "By weekday", "按星期")} action={k.hasPrev ? <span className="text-[11px] text-muted">{tr("เทา = ช่วงก่อนหน้า", "Grey = previous", "灰色 = 上期")}</span> : null}><Columns tone={1} rows={m.weekday.map((w) => ({ label: w.label, value: w.cur, prev: k.hasPrev ? w.prev : undefined }))} fmt={baht} /></Box>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Box tone={2} icon={<Package size={14} />} title={tr("สินค้าขายดี", "Top products", "畅销商品")}><Rank tone={2} rows={m.topProducts.map((p) => ({ id: p.sku, name: p.name, value: p.sales, sub: `${formatInt(p.qty)} ${tr("ชิ้น", "pcs", "件")}` }))} /></Box>
        <Box tone={3} icon={<Store size={14} />} title={tr("สาขาท็อป", "Top branches", "门店排行")} action={link("branch", tr("ดูทุกสาขา", "All branches", "全部门店"))}><Rank tone={3} rows={m.topBranches.map((b) => ({ ...b, sub: pc(share(b.value, k.gross)) }))} /></Box>
        <Box tone={7} icon={<Users size={14} />} title={tr("พนักงานท็อป", "Top staff", "员工排行")} action={link("staff", tr("ผลงานทั้งหมด", "All performance", "全部业绩"))}><Rank tone={7} onPick={onDrill ? (id) => onDrill("staff", { person: id }) : undefined} rows={m.topStaff.map((s) => ({ id: s.id, name: s.name, value: s.value, sub: `${formatInt(s.bills)} ${tr("บิล", "bills", "单")}` }))} /></Box>
      </div>
      {k.refunds || k.cn || k.voids ? <p className="text-[11.5px] text-muted flex items-center gap-1.5"><RotateCcw size={12} />{tr("ยอดสุทธิ = ยอดขาย − คืนเงินจากใบรับคืน − ใบลดหนี้ส่วนลด (ลงตามวันที่เกิด) · บิลยกเลิกไม่นับในยอดขาย", "Net = sales − return refunds − discount credit notes (by occurrence date) · voided bills excluded", "净额 = 销售额 − 退货退款 − 折扣红字发票（按发生日期）· 作废单据不计入")}</p> : null}
    </div>
  );
}
