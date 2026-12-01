"use client";
// =====================================================================
// การเงิน → เทียบผลประกอบการ: ช่วงก่อนหน้า · เดือนที่แล้ว · ปีที่แล้ว (ช่วงเดียวกัน) · กำหนดเอง
//   ตัวเลขเคียงกัน + ส่วนต่าง · ยอดสะสมรายวันซ้อนกัน · อะไรทำให้ต่าง (สาขา / วิธีรับเงิน / ช่องทาง)
// =====================================================================
import { useMemo, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { ArrowDownRight, ArrowUpRight, CalendarRange, GitCompareArrows } from "lucide-react";
import { Card } from "@/components/ui";
import { formatTHB, formatCompact, formatInt } from "@/lib/money";
import { BUCKETS, BUCKET_COLOR, type Bucket, type FinKpi, type PayRow, type RefundRow } from "@/lib/finance-calc";

export type CmpMode = "prev" | "month" | "year" | "custom";
export type Cmp = { mode: CmpMode; from?: string; to?: string };
type L3 = (th: string, en: string, zh: string) => string;

const bkk = (d: Date) => new Date(+d + 7 * 3600_000);
const ymd = (d: Date) => bkk(d).toISOString().slice(0, 10);
/** เลื่อนวันที่ถอยหลัง n เดือน (ตามเวลาไทย) — 31 มี.ค. − 1 เดือน = 28/29 ก.พ. */
function shiftMonths(d: Date, n: number): Date {
  const b = bkk(d), day = b.getUTCDate();
  const t = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() - n, 1, b.getUTCHours(), b.getUTCMinutes(), b.getUTCSeconds(), b.getUTCMilliseconds()));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(day, last));
  return new Date(+t - 7 * 3600_000);
}
export function compareRange(cur: { from: Date; to: Date }, c: Cmp): { from: Date; to: Date } {
  const span = +cur.to - +cur.from;
  if (c.mode === "month") return { from: shiftMonths(cur.from, 1), to: shiftMonths(cur.to, 1) };
  if (c.mode === "year") return { from: shiftMonths(cur.from, 12), to: shiftMonths(cur.to, 12) };
  if (c.mode === "custom" && c.from && c.to && c.from <= c.to) return { from: new Date(`${c.from}T00:00:00+07:00`), to: new Date(`${c.to}T23:59:59.999+07:00`) };
  return { from: new Date(+cur.from - span - 1), to: new Date(+cur.from - 1) };
}
export const rangeText = (r: { from: Date; to: Date }, locale: string) => {
  const f = (d: Date) => d.toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" });
  return `${f(r.from)} – ${f(r.to)}`;
};

type Side = { k: FinKpi; rows: PayRow[]; refunds: RefundRow[]; range: { from: Date; to: Date } };

export function FinanceCompare({ L, locale, cur, cmp, mode, onMode, loading, bucketLabel, branchName, chanLabel, onDrill }: {
  L: L3; locale: string; cur: Side; cmp: Side; mode: Cmp; onMode: (c: Cmp) => void; loading: boolean;
  bucketLabel: (b: string) => string; branchName: (id: string) => string; chanLabel: (c: string) => string;
  onDrill: (title: string, f: (r: PayRow) => boolean) => void;
}) {
  const [dim, setDim] = useState<"branch" | "bucket" | "channel">("branch");
  const [cf, setCf] = useState(mode.from ?? ymd(cmp.range.from));
  const [ct, setCt] = useState(mode.to ?? ymd(cmp.range.to));
  const a = cur.k, b = cmp.k;

  const metrics: { label: string; a: number; b: number; fmt: (n: number) => string; invert?: boolean; pct?: boolean }[] = [
    { label: L("รับชำระตามบิล", "Collected", "收款"), a: a.received, b: b.received, fmt: (n) => formatTHB(n, false) },
    { label: L("จำนวนบิล", "Bills", "单数"), a: a.bills, b: b.bills, fmt: formatInt },
    { label: L("เฉลี่ยต่อบิล", "Avg per bill", "客单价"), a: a.avgBill, b: b.avgBill, fmt: (n) => formatTHB(n, false) },
    { label: L("คืนเงิน / ยกเลิก", "Refunds / voids", "退款 / 作废"), a: a.refunds, b: b.refunds, fmt: (n) => formatTHB(n, false), invert: true },
    { label: L("สุทธิหลังคืนเงิน", "Net after refunds", "退款后净额"), a: a.net, b: b.net, fmt: (n) => formatTHB(n, false) },
    { label: L("รอเงินเข้า (ไม่ใช่เงินสด)", "Non-cash", "非现金"), a: a.nonCash, b: b.nonCash, fmt: (n) => formatTHB(n, false) },
    { label: L("เงินสด", "Cash", "现金"), a: a.cash, b: b.cash, fmt: (n) => formatTHB(n, false) },
    { label: L("อัตราคืนเงิน", "Refund rate", "退款率"), a: a.received ? (a.refunds / a.received) * 100 : 0, b: b.received ? (b.refunds / b.received) * 100 : 0, fmt: (n) => `${n.toFixed(2)}%`, invert: true, pct: true },
  ];

  // ยอดสะสมรายวัน (วันที่ 1..N ของแต่ละช่วง) ซ้อนกัน
  const cum = useMemo(() => {
    const days = (s: Side) => {
      const start = new Date(`${ymd(s.range.from)}T00:00:00+07:00`);
      const n = Math.max(1, Math.round((+s.range.to - +start) / 86400_000));
      const arr = new Array(n).fill(0) as number[];
      for (const r of s.rows) { const i = Math.floor((+new Date(`${r.day}T12:00:00+07:00`) - +start) / 86400_000); if (i >= 0 && i < n) arr[i] += r.amount; }
      let acc = 0; return arr.map((v) => (acc += v));
    };
    const x = days(cur), y = days(cmp), n = Math.max(x.length, y.length);
    return Array.from({ length: n }, (_, i) => ({ d: i + 1, cur: i < x.length ? x[i] : null, cmp: i < y.length ? y[i] : null }));
  }, [cur, cmp]);

  // อะไรทำให้ต่าง: ส่วนต่างรายกลุ่ม เรียงตามขนาด
  const drivers = useMemo(() => {
    const key = (r: PayRow) => (dim === "branch" ? r.branch : dim === "bucket" ? r.bucket : r.channel);
    const m = new Map<string, { a: number; b: number }>();
    for (const r of cur.rows) { const x = m.get(key(r)) ?? { a: 0, b: 0 }; x.a += r.amount; m.set(key(r), x); }
    for (const r of cmp.rows) { const x = m.get(key(r)) ?? { a: 0, b: 0 }; x.b += r.amount; m.set(key(r), x); }
    return [...m.entries()].map(([k, v]) => ({ k, ...v, d: v.a - v.b })).filter((x) => Math.abs(x.d) > 0.5).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 10);
  }, [cur.rows, cmp.rows, dim]);
  const maxD = Math.max(1, ...drivers.map((x) => Math.abs(x.d)));
  const nameOf = (k: string) => (dim === "branch" ? branchName(k) : dim === "bucket" ? bucketLabel(k) : chanLabel(k));
  const total = a.received - b.received;
  const up = drivers.filter((x) => x.d > 0).reduce((s, x) => s + x.d, 0), down = drivers.filter((x) => x.d < 0).reduce((s, x) => s + x.d, 0);

  const modes: { v: CmpMode; label: string }[] = [
    { v: "prev", label: L("ช่วงก่อนหน้า", "Previous period", "上一期") }, { v: "month", label: L("เดือนที่แล้ว", "Last month", "上月") },
    { v: "year", label: L("ปีที่แล้ว", "Last year", "去年同期") }, { v: "custom", label: L("กำหนดเอง", "Custom", "自定义") },
  ];
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 } };
  const dpct = (x: number, y: number) => (y ? ((x - y) / Math.abs(y)) * 100 : null);

  return (
    <Card className="p-4 sm:p-5 space-y-5 relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/10 blur-3xl" />
      {/* หัว + เลือกช่วงเทียบ */}
      <div className="relative flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <p className="font-semibold text-[15px] flex items-center gap-1.5"><GitCompareArrows size={16} className="text-brand" />{L("เทียบผลประกอบการ", "Performance comparison", "经营对比")}</p>
          <p className="text-[12px] text-muted mt-0.5 flex flex-wrap items-center gap-x-2">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-brand" />{rangeText(cur.range, locale)}</span>
            <span>vs</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]" />{rangeText(cmp.range, locale)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
            {modes.map((m) => (
              <button key={m.v} onClick={() => onMode(m.v === "custom" ? { mode: "custom", from: cf, to: ct } : { mode: m.v })}
                className={`h-8 px-3 rounded-[10px] text-[12px] whitespace-nowrap transition ${mode.mode === m.v ? "bg-surface shadow-sm font-semibold text-ink" : "text-muted hover:text-ink"}`}>{m.label}</button>
            ))}
          </div>
          {mode.mode === "custom" ? (
            <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface px-2 h-9 text-[12px]">
              <CalendarRange size={13} className="text-muted" />
              <input type="date" value={cf} max={ct} onChange={(e) => { setCf(e.target.value); onMode({ mode: "custom", from: e.target.value, to: ct }); }} className="bg-transparent outline-none tnum" />
              <span className="text-muted">–</span>
              <input type="date" value={ct} min={cf} onChange={(e) => { setCt(e.target.value); onMode({ mode: "custom", from: cf, to: e.target.value }); }} className="bg-transparent outline-none tnum" />
            </div>
          ) : null}
        </div>
      </div>

      {/* ตัวเลขเคียงกัน */}
      <div className="relative grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {metrics.map((m) => {
          const d = m.pct ? m.a - m.b : dpct(m.a, m.b);
          const good = d == null ? null : m.invert ? d <= 0 : d >= 0;
          const mx = Math.max(Math.abs(m.a), Math.abs(m.b), 1);
          return (
            <div key={m.label} className="rounded-2xl border border-line bg-surface/80 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] text-muted">{m.label}</p>
                {d == null ? <span className="text-[11px] text-muted">—</span> : (
                  <span className={`text-[11.5px] font-semibold tnum inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full ${good ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>
                    {d >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(d).toFixed(m.pct ? 2 : 1)}{m.pct ? " pt" : "%"}</span>
                )}
              </div>
              <p className="text-[19px] font-semibold tnum mt-1 leading-tight">{loading ? "…" : m.fmt(m.a)}</p>
              <p className="text-[11px] text-muted tnum">{L("เทียบ", "vs", "对比")} {loading ? "…" : m.fmt(m.b)}{!m.pct && !loading ? <span className={good ? "text-ok" : "text-danger"}> · {m.a - m.b >= 0 ? "+" : "−"}{m.fmt(Math.abs(m.a - m.b))}</span> : null}</p>
              <div className="mt-2 space-y-1">
                <div className="h-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${(Math.abs(m.a) / mx) * 100}%` }} /></div>
                <div className="h-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-[#94A3B8] transition-all duration-700" style={{ width: `${(Math.abs(m.b) / mx) * 100}%` }} /></div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative grid grid-cols-1 xl:grid-cols-5 gap-4">
        {/* ยอดสะสม */}
        <div className="xl:col-span-3 rounded-2xl border border-line p-3.5">
          <p className="text-[13px] font-semibold">{L("ยอดรับชำระสะสม วันต่อวัน", "Cumulative collections, day by day", "逐日累计收款")}</p>
          <p className="text-[11.5px] text-muted mb-2">{L("วันที่ 1 ของแต่ละช่วงเริ่มพร้อมกัน — เส้นม่วงอยู่เหนือเทา = นำหน้าช่วงที่เทียบ", "Day 1 of each period aligned — purple above grey = ahead", "两期第 1 天对齐 — 紫线高于灰线 = 领先")}</p>
          <div className="h-[220px]">
            <ResponsiveContainer>
              <LineChart data={cum} margin={{ left: 0, right: 8, top: 6 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
                <XAxis dataKey="d" tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(n: number) => L(`ว.${n}`, `D${n}`, `第${n}天`)} minTickGap={16} />
                <YAxis tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(n: number) => formatCompact(n)} width={52} />
                <Tooltip {...tip} labelFormatter={(n: number) => L(`วันที่ ${n} ของช่วง`, `Day ${n}`, `第 ${n} 天`)} formatter={(v: number, name: string) => [formatTHB(v, false), name === "cur" ? L("ช่วงนี้", "This period", "本期") : L("ช่วงที่เทียบ", "Compared", "对比期")]} />
                <Legend formatter={(v: string) => (v === "cur" ? L("ช่วงนี้", "This period", "本期") : L("ช่วงที่เทียบ", "Compared", "对比期"))} wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="cmp" stroke="#94A3B8" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="cur" stroke="rgb(var(--c-brand))" strokeWidth={2.5} dot={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        {/* อะไรทำให้ต่าง */}
        <div className="xl:col-span-2 rounded-2xl border border-line p-3.5">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-[13px] font-semibold mr-auto">{L("อะไรทำให้ต่าง", "What drove the change", "差异来源")}</p>
            <div className="inline-flex rounded-lg border border-line p-0.5 text-[11px]">
              {([["branch", L("สาขา", "Branch", "门店")], ["bucket", L("วิธีรับเงิน", "Method", "方式")], ["channel", L("ช่องทาง", "Channel", "渠道")]] as const).map(([v, lb]) => (
                <button key={v} onClick={() => setDim(v)} className={`h-6 px-2 rounded-md ${dim === v ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}>{lb}</button>
              ))}
            </div>
          </div>
          <p className="text-[11.5px] text-muted mb-2.5 tnum">{L("ต่างกันรวม", "Total change", "合计差异")} <b className={total >= 0 ? "text-ok" : "text-danger"}>{total >= 0 ? "+" : "−"}{formatTHB(Math.abs(total), false)}</b>
            {" · "}{L("เพิ่ม", "up", "增")} <span className="text-ok">+{formatCompact(up)}</span> {L("ลด", "down", "减")} <span className="text-danger">−{formatCompact(Math.abs(down))}</span></p>
          <div className="space-y-1.5">
            {drivers.map((x) => (
              <button key={x.k} onClick={() => onDrill(nameOf(x.k), (r) => (dim === "branch" ? r.branch : dim === "bucket" ? r.bucket : r.channel) === x.k)} className="w-full grid grid-cols-[minmax(0,1fr)_1fr] items-center gap-2 text-left group">
                <span className="text-[11.5px] truncate flex items-center gap-1.5" translate="no">
                  {dim === "bucket" ? <span className="w-2 h-2 rounded-full shrink-0" style={{ background: BUCKET_COLOR[x.k as Bucket] ?? "#94A3B8" }} /> : null}{nameOf(x.k)}</span>
                <span className="relative h-5 flex items-center">
                  <span className="absolute left-1/2 top-0 bottom-0 w-px bg-line" />
                  <span className={`absolute h-3 rounded ${x.d >= 0 ? "left-1/2 bg-ok/70 group-hover:bg-ok" : "right-1/2 bg-danger/70 group-hover:bg-danger"} transition-all duration-500`} style={{ width: `${(Math.abs(x.d) / maxD) * 50}%` }} />
                  <span className={`absolute text-[10.5px] tnum font-medium ${x.d >= 0 ? "right-0 text-ok" : "left-0 text-danger"}`}>{x.d >= 0 ? "+" : "−"}{formatCompact(Math.abs(x.d))}</span>
                </span>
              </button>
            ))}
            {!drivers.length ? <p className="text-sm text-muted text-center py-6">{loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("ไม่มีส่วนต่าง", "No change", "无差异")}</p> : null}
          </div>
        </div>
      </div>

      {/* วิธีรับเงิน: สัดส่วนสองช่วง */}
      <div className="relative rounded-2xl border border-line p-3.5">
        <p className="text-[13px] font-semibold mb-2">{L("สัดส่วนวิธีรับเงิน: ช่วงนี้ vs ช่วงที่เทียบ", "Payment mix: this vs compared", "收款方式占比：本期 vs 对比期")}</p>
        {[{ s: a, lb: L("ช่วงนี้", "This period", "本期") }, { s: b, lb: L("ช่วงที่เทียบ", "Compared", "对比期") }].map(({ s, lb }) => (
          <div key={lb} className="flex items-center gap-3 mb-1.5">
            <span className="w-24 shrink-0 text-[11.5px] text-muted">{lb}</span>
            <div className="flex-1 h-4 rounded-full overflow-hidden flex bg-surface2">
              {BUCKETS.filter((x) => s.byBucket[x] > 0).map((x) => <span key={x} title={`${bucketLabel(x)} ${s.received ? ((s.byBucket[x] / s.received) * 100).toFixed(1) : 0}% · ${formatTHB(s.byBucket[x], false)}`} style={{ width: `${s.received ? (s.byBucket[x] / s.received) * 100 : 0}%`, background: BUCKET_COLOR[x] }} className="transition-all duration-700" />)}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[11px] text-muted">
          {BUCKETS.filter((x) => a.byBucket[x] > 0 || b.byBucket[x] > 0).map((x) => {
            const pa = a.received ? (a.byBucket[x] / a.received) * 100 : 0, pb = b.received ? (b.byBucket[x] / b.received) * 100 : 0;
            return <span key={x} className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: BUCKET_COLOR[x] }} />{bucketLabel(x)} <span className="tnum text-ink">{pa.toFixed(1)}%</span><span className={`tnum ${pa - pb >= 0 ? "text-ok" : "text-danger"}`}>({pa - pb >= 0 ? "+" : ""}{(pa - pb).toFixed(1)})</span></span>;
          })}
        </div>
      </div>
    </Card>
  );
}
