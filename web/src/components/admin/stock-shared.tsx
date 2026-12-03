"use client";
// ลิงก์สาธารณะของหน้าสต๊อก — ภาพรวม + รายสาขา (ไม่มีมูลค่า/ต้นทุน) · ข้อมูลสดหรือภาพนิ่ง · ดาวน์โหลด Excel
import { Bar, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend, ReferenceLine } from "recharts";
import { Boxes, Download, RefreshCw, Loader2, ShieldCheck } from "lucide-react";
import { useL } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { IntegrityBanner, useMoveTypes } from "@/components/admin/stock-insights";

type Ov = { kpi: Record<string, number>; daily: { day: string; qty_in: number; qty_out: number; closing_qty: number }[]; byType: Record<string, number>; topOut: { sku: string; name: string; qty: number; on_hand: number }[]; integrity: { rows: number; mismatch: number; unknown: number } };
type Br = { code: string; name: string; skus: number; on_hand: number; available: number; qty_in: number; qty_out: number; sold: number; out: number; low: number; last_move: string | null; mismatch: number };

export function StockShared({ name, mode, at, overview, branches, onRefresh, busy }: { name: string; mode: string; at?: string | null; overview: Ov | null; branches: { rows: Br[] } | null; onRefresh: () => void; busy: boolean }) {
  const L = useL(); const T = useMoveTypes();
  const k = overview?.kpi ?? {};
  const chart = (overview?.daily ?? []).map((d) => ({ day: new Date(d.day + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short" }), in: Number(d.qty_in), out: -Number(d.qty_out), closing: Number(d.closing_qty) }));
  const xls = () => downloadExcel(stampFilename("stock-branches"), [{ key: "code", label: L("สาขา", "Branch", "门店") }, { key: "name", label: L("ชื่อ", "Name", "名称") }, { key: "skus", label: "SKU" }, { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "available", label: L("พร้อมขาย", "Available", "可售") }, { key: "qty_in", label: L("เข้า", "In", "入") }, { key: "qty_out", label: L("ออก", "Out", "出") }, { key: "sold", label: L("ขาย", "Sold", "售") }, { key: "out", label: L("หมด", "Out of stock", "缺货") }, { key: "low", label: L("ใกล้หมด", "Low", "低") }], branches?.rows ?? []);
  return (
    <div className="min-h-screen bg-bg"><div className="max-w-[1400px] mx-auto p-4 sm:p-6 space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <span className="h-11 w-11 rounded-2xl bg-brand/10 text-brand grid place-items-center"><Boxes size={20} /></span>
        <div className="min-w-0 mr-auto"><h1 className="text-lg font-semibold truncate">{name}</h1>
          <p className="text-[12px] text-muted">{L("สต๊อกสินค้า", "Stock", "库存")} · {mode === "snapshot" ? L(`ภาพนิ่ง ณ ${at ? new Date(at).toLocaleString("th-TH") : ""}`, `Snapshot ${at ?? ""}`, `快照`) : L("ข้อมูลสด", "Live", "实时")}</p></div>
        {mode !== "snapshot" ? <button onClick={onRefresh} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}{L("รีเฟรช", "Refresh", "刷新")}</button> : null}
        <button onClick={xls} disabled={!branches?.rows?.length} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={14} />.xlsx</button>
      </header>
      {overview ? <>
        <IntegrityBanner i={overview.integrity} />
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[[L("คงเหลือ", "On hand", "在库"), k.on_hand], [L("พร้อมขาย", "Available", "可售"), k.available], [L("จอง", "Reserved", "预留"), k.reserved], [L("ระหว่างทาง", "In transit", "在途"), k.transit], [L("พักตรวจ", "Quarantine", "待检"), k.quarantine], [L("กันไว้", "Held", "锁定"), k.held], [L("หมด / ใกล้หมด", "Out / low", "缺/低"), `${formatInt(k.out ?? 0)} / ${formatInt(k.low ?? 0)}`]].map(([a, b]) =>
            <div key={String(a)} className="rounded-2xl border border-line bg-surface px-4 py-3"><p className="text-[11.5px] text-muted">{a}</p><p className="text-[20px] font-bold tnum">{typeof b === "number" ? formatInt(b) : b}</p></div>)}
        </div>
        <section className="rounded-2xl border border-line bg-surface p-4"><p className="text-[14px] font-semibold mb-2">{L("ยอดคงเหลือ และเข้า-ออกรายวัน", "On-hand & daily in/out", "库存与每日进出")}</p>
          <div className="h-[280px]"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={chart} stackOffset="sign">
            <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis yAxisId="q" tick={{ fontSize: 11 }} width={44} /><YAxis yAxisId="c" orientation="right" tick={{ fontSize: 11 }} width={56} /><ReferenceLine yAxisId="q" y={0} stroke="#94A3B8" />
            <Tooltip formatter={(v: number, n: string) => [formatInt(Math.abs(Number(v))), n]} contentStyle={{ borderRadius: 12, fontSize: 12 }} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar yAxisId="q" dataKey="in" name={L("เข้า", "In", "入")} fill="#2FA27B" stackId="s" /><Bar yAxisId="q" dataKey="out" name={L("ออก", "Out", "出")} fill="#E26D5A" stackId="s" />
            <Line yAxisId="c" type="monotone" dataKey="closing" name={L("คงเหลือสิ้นวัน", "Closing", "日末")} stroke="#132436" strokeWidth={2.2} dot={false} /></ComposedChart></ResponsiveContainer></div></section>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-4"><p className="text-[14px] font-semibold mb-2">{L("แยกตามประเภท", "By type", "按类型")}</p>
            {Object.entries(overview.byType).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([t, q]) => <p key={t} className="flex items-center gap-2 text-[12.5px] py-0.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: T[t]?.color ?? "#999" }} /><span className="mr-auto">{T[t]?.label ?? t}</span><b className={`tnum ${q < 0 ? "text-danger" : "text-ok"}`}>{q > 0 ? "+" : ""}{formatInt(q)}</b></p>)}</section>
          <section className="rounded-2xl border border-line bg-surface p-4"><p className="text-[14px] font-semibold mb-2">{L("ออกมากที่สุด", "Most out", "出库最多")}</p>
            {overview.topOut.map((x) => <p key={x.sku} className="flex items-center gap-2 text-[12.5px] py-0.5"><span className="truncate mr-auto" translate="no">{x.name} <span className="text-muted font-mono text-[11px]">{x.sku}</span></span><b className="tnum">{formatInt(x.qty)}</b></p>)}</section>
        </div>
      </> : null}
      {branches?.rows?.length ? <section className="rounded-2xl border border-line bg-surface overflow-x-auto"><table className="w-full min-w-[760px] text-[12.5px]">
        <thead className="bg-brand text-white text-[11.5px]"><tr>{[L("สาขา", "Branch", "门店"), "SKU", L("คงเหลือ", "On hand", "在库"), L("พร้อมขาย", "Available", "可售"), L("เข้า", "In", "入"), L("ออก", "Out", "出"), L("ขาย", "Sold", "售"), L("หมด/ใกล้หมด", "Out/low", "缺/低"), L("สมุด", "Ledger", "流水")].map((h, i) => <th key={i} className={`px-3 py-2 ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line/70">{branches.rows.map((r) => <tr key={r.code}><td className="px-3 py-2"><b>{r.code}</b> <span className="text-muted">{r.name}</span></td><td className="px-3 py-2 text-right tnum">{formatInt(r.skus)}</td><td className="px-3 py-2 text-right tnum">{formatInt(r.on_hand)}</td><td className="px-3 py-2 text-right tnum text-ok">{formatInt(r.available)}</td><td className="px-3 py-2 text-right tnum">+{formatInt(r.qty_in)}</td><td className="px-3 py-2 text-right tnum">−{formatInt(r.qty_out)}</td><td className="px-3 py-2 text-right tnum">{formatInt(r.sold)}</td><td className="px-3 py-2 text-right tnum">{r.out}/{r.low}</td><td className="px-3 py-2 text-right">{r.mismatch ? "⚠" : "✓"}</td></tr>)}</tbody></table></section> : null}
      <p className="text-[11.5px] text-muted flex items-center gap-1.5"><ShieldCheck size={12} />{L("ลิงก์อ่านอย่างเดียว · ไม่มีมูลค่า/ต้นทุน · เห็นเฉพาะสาขาตามสิทธิ์ผู้แชร์ · ผู้แชร์ปิดลิงก์ได้", "Read-only · no cost data · limited to the sharer's branches", "只读链接")}</p>
    </div></div>
  );
}
