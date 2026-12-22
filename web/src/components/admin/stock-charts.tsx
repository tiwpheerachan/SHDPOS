"use client";
// กราฟเข้า-ออก + ยอดคงเหลือสิ้นวัน — แยก 2 กราฟคนละแกน (เลื่อนเมาส์พร้อมกัน) ใช้ทั้งแดชบอร์ด แผงสินค้า และสมุด
import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { VIOLET, ORANGE } from "@/components/admin/stock-ui";

export type FlowRow = { day: string; in: number; out: number; closing: number };
const short = (v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v));

export function FlowCharts({ rows, th, compact, only }: { rows: FlowRow[]; th: boolean; compact?: boolean; /** แสดงกราฟเดียว ไม่มีหัว (แดชบอร์ดมีหัวของตัวเอง) */ only?: "flow" | "level" }) {
  const { L } = useI18n(), sync = useId(), gid = `lv${sync.replace(/:/g, "")}`;
  const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(th ? "th-TH" : "en-GB", { day: "numeric", month: "short" });
  const grid = "rgb(var(--c-line))", tick = { fontSize: 10.5, fill: "rgb(var(--c-muted))" };
  const tip = { borderRadius: 12, fontSize: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", color: "rgb(var(--c-ink))" };
  const tin = rows.reduce((s, r) => s + r.in, 0), tout = rows.reduce((s, r) => s - r.out, 0), last = rows[rows.length - 1]?.closing ?? 0, first = rows[0]?.closing ?? 0;
  const x = { dataKey: "day", tickFormatter: fmt, tick, tickLine: false, axisLine: false, interval: "preserveStartEnd" as const, minTickGap: 28 };
  return (
    <div className="space-y-3">
      {only !== "flow" ? <div>
        {only ? null : <p className="text-[12px] text-muted">{L("คงเหลือสิ้นวัน", "Closing on hand", "日末库存")} <b className="text-ink tnum">{formatInt(last)}</b>{last !== first ? <span className="tnum"> ({last > first ? "+" : "−"}{formatInt(Math.abs(last - first))} {L("จากต้นช่วง", "since start", "较期初")})</span> : null}</p>}
        <div style={{ height: only ? 260 : compact ? 110 : 150 }}><ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} syncId={sync} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={VIOLET} stopOpacity={0.28} /><stop offset="100%" stopColor={VIOLET} stopOpacity={0.03} /></linearGradient></defs><CartesianGrid stroke={grid} vertical={false} /><XAxis {...x} hide={!only} /><YAxis tick={tick} width={40} tickFormatter={short} tickLine={false} axisLine={false} domain={[(m: number) => Math.min(0, m), "auto"]} />
            <Tooltip labelFormatter={(d) => fmt(String(d))} formatter={(v: number) => [formatInt(Number(v)), L("คงเหลือ", "On hand", "库存")]} contentStyle={tip} />
            <Area type="stepAfter" dataKey="closing" stroke={VIOLET} strokeWidth={2} fill={`url(#${gid})`} dot={false} isAnimationActive={false} />
          </AreaChart></ResponsiveContainer></div>
      </div> : null}
      {only !== "level" ? <div>
        {only ? null : <p className="text-[12px] text-muted flex flex-wrap gap-x-4"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: VIOLET }} />{L("เข้า", "In", "入")} <b className="text-ink tnum">{formatInt(tin)}</b></span><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: ORANGE }} />{L("ออก", "Out", "出")} <b className="text-ink tnum">{formatInt(tout)}</b></span></p>}
        <div style={{ height: only ? 260 : compact ? 110 : 170 }}><ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} syncId={sync} stackOffset="sign" margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={grid} vertical={false} /><XAxis {...x} /><YAxis tick={tick} width={40} tickFormatter={(v: number) => short(Math.abs(v))} tickLine={false} axisLine={false} allowDecimals={false} /><ReferenceLine y={0} stroke="rgb(var(--c-muted))" />
            <Tooltip labelFormatter={(d) => fmt(String(d))} formatter={(v: number, n: string) => [formatInt(Math.abs(Number(v))), n]} contentStyle={tip} cursor={{ fill: "rgb(var(--c-surface-2))" }} />
            <Bar dataKey="in" name={L("เข้า", "In", "入")} fill={VIOLET} stackId="s" radius={[4, 4, 0, 0]} maxBarSize={only ? 22 : 18} isAnimationActive={false} /><Bar dataKey="out" name={L("ออก", "Out", "出")} fill={ORANGE} stackId="s" radius={[4, 4, 0, 0]} maxBarSize={only ? 22 : 18} isAnimationActive={false} />
          </BarChart></ResponsiveContainer></div>
      </div> : null}
    </div>
  );
}
