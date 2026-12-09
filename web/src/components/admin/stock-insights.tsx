"use client";
// =====================================================================
// สต๊อก › ภาพรวม · รายสาขา · สมุดเข้า-ออก (ข้อมูลเซิร์ฟเวอร์ · สมุดครบทุกทาง 0133/0134)
//   ภาพรวม: ความตรงของสมุด · KPI · กราฟยอดคงเหลือ + เข้า/ออกรายวัน · แยกประเภท · ออก/เข้ามากสุด
//   รายสาขา: สรุปต่อสาขา (กดเพื่อดูภาพรวมสาขานั้น)
//   สมุดเข้า-ออก: ทุกรายการ เวลา/สาขา/สินค้า/ประเภท/จำนวน/ยอดหลังรายการ/เอกสาร/ผู้ทำ — กรองวันที่/ประเภท/ค้นหา · สินค้าเดียว = กราฟยอดคงเหลือ
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bar, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend, ReferenceLine } from "recharts";
import { ShieldCheck, ShieldAlert, Loader2, Download, Search, ArrowUpRight, ArrowDownRight, Package, Store, BookOpen, X, RefreshCw, Lightbulb, Calculator } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt, formatTHB } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { StockTraceDrawer, type TraceTarget } from "@/components/admin/stock-trace-drawer";
import { DocLink } from "@/components/admin/doc-link";
import { StockAdvice } from "@/components/admin/stock-advice";
import { StockSerials } from "@/components/admin/stock-serials";
import { CostImportDrawer } from "@/components/admin/cost-import-drawer";
import { PageViews } from "@/components/admin/page-views";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type Daily = { day: string; qty_in: number; qty_out: number; by_type: Record<string, number>; closing_qty: number; closing_value: number | null };
type Overview = { cost: boolean; days: number; kpi: Record<string, number>; daily: Daily[]; byType: Record<string, number>; topOut: Top[]; topIn: Top[]; integrity: { rows: number; mismatch: number; unknown: number } };
type Top = { product_id: string; sku: string; name: string; qty: number; on_hand: number };
type BrRow = { id: string; code: string; name: string; skus: number; on_hand: number; available: number; value: number | null; low: number; out: number; qty_in: number; qty_out: number; sold: number; last_move: string | null; mismatch: number; rows: number };
type LRow = { id: string; occurred_at: string; branch_id: string; product_id: string; sku: string; name: string; type: string; qty_delta: number; balance_after: number; ref_table: string | null; ref_no: string | null; employee_id: string | null; note: string | null; backfill: boolean };

/** ประเภทการเคลื่อนไหว → ชื่อ + สี (ใช้ทุกจุด) */
export function useMoveTypes() {
  const { L } = useI18n();
  return useMemo(() => ({
    sale: { label: L("ขาย", "Sale", "销售"), color: "#E26D5A" },
    return: { label: L("รับคืน", "Return", "退货"), color: "#2FA27B" },
    exchange_in: { label: L("เปลี่ยน (เข้า)", "Exchange in", "换货入"), color: "#3BB89A" },
    exchange_out: { label: L("เปลี่ยน (ออก)", "Exchange out", "换货出"), color: "#E89A6B" },
    receive: { label: L("รับเข้า", "Receive", "入库"), color: "#1F9D72" },
    transfer_in: { label: L("รับโอน", "Transfer in", "调入"), color: "#3A86C8" },
    transfer_out: { label: L("โอนออก", "Transfer out", "调出"), color: "#8E7CC3" },
    count_adjust: { label: L("ปรับตามนับ / JST", "Count / JST adjust", "盘点/JST调整"), color: "#D9A53B" },
    manual_adjust: { label: L("ปรับยอด", "Manual adjust", "手动调整"), color: "#B5843A" },
    damage: { label: L("ชำรุด / ตัดจำหน่าย", "Damage / write-off", "损坏"), color: "#C2410C" },
    claim_out: { label: L("ส่งเคลม", "Claim out", "送修"), color: "#9A6FB0" },
    claim_in: { label: L("รับเคลมคืน", "Claim in", "修回"), color: "#5B9BD5" },
    opening: { label: L("ยอดยกมา", "Opening", "期初"), color: "#94A3B8" },
  } as Record<string, { label: string; color: string }>), [L]);
}

const card = "rounded-2xl border border-line bg-surface";
const fmtDay = (d: string, th: boolean) => new Date(d + "T00:00:00").toLocaleDateString(th ? "th-TH" : "en-GB", { day: "numeric", month: "short" });

// คำขอ GET เดียวกัน (url + รอบรีเฟรช) ภายใน 5 วิ ใช้ผลเดียวกัน — แท็บภาพรวมกับภาพนิ่งสำหรับแชร์เคยยิง overview ซ้ำ 2 ครั้ง
const RECENT = new Map<string, { at: number; p: Promise<unknown> }>();
function getJsonShared(url: string, tick: number): Promise<unknown> {
  const key = `${url}#${tick}`, now = Date.now();
  for (const [k, v] of RECENT) if (now - v.at > 5000) RECENT.delete(k);
  const hit = RECENT.get(key);
  if (hit) return hit.p;
  const p = fetch(url, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error || r.statusText); return j; });
  RECENT.set(key, { at: now, p });
  p.catch(() => RECENT.delete(key));
  return p;
}

function useJson<T>(url: string | null, tick: number) {
  const [d, setD] = useState<T | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!url) return; let alive = true; setBusy(true); setErr("");
    void getJsonShared(url, tick).then((j) => { if (alive) setD(j as T); })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [url, tick]);
  return { d, err, busy };
}

export function IntegrityBanner({ i }: { i: Overview["integrity"] }) {
  const { L } = useI18n();
  const ok = i.mismatch === 0;
  return (
    <div data-guide="stock-integrity" className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center gap-3 ${ok ? "border-ok/30 bg-ok/8" : "border-danger/40 bg-danger/8"}`}>
      {ok ? <ShieldCheck size={20} className="text-ok" /> : <ShieldAlert size={20} className="text-danger" />}
      <div className="min-w-0">
        <p className={`text-[13.5px] font-semibold ${ok ? "text-ok" : "text-danger"}`}>{ok ? L(`สมุดเข้า-ออกตรงกับยอดคงเหลือทุกรายการ (${formatInt(i.rows)}/${formatInt(i.rows)})`, `Ledger matches on-hand for every row (${formatInt(i.rows)}/${formatInt(i.rows)})`, `流水与库存全部一致`)
          : L(`สมุดไม่ตรงยอดคงเหลือ ${formatInt(i.mismatch)} จาก ${formatInt(i.rows)} รายการ`, `${formatInt(i.mismatch)} of ${formatInt(i.rows)} rows don't match the ledger`, `${formatInt(i.mismatch)} 行不一致`)}</p>
        <p className="text-[11.5px] text-muted">{L("ทุกการเปลี่ยนยอด (ขาย · คืน · รับ/ส่งโอน · ปรับตาม JST · นับ · ปรับยอด) ถูกบันทึกพร้อมเวลา เอกสาร และผู้ทำ — สืบย้อนได้ทุกชิ้น", "Every change (sale, return, transfers, JST sync, counts, adjustments) is recorded with time, document and person", "每次变动都有记录")}
          {i.unknown ? <b className="text-warn ml-1">{L(`· มี ${i.unknown} รายการไม่ระบุที่มา ควรตรวจ`, `· ${i.unknown} entries without a source — review`, `· ${i.unknown} 条无来源`)}</b> : null}</p>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, tone = "" }: { label: string; value: string; sub?: string; tone?: string }) {
  return <div className={`${card} px-4 py-3`}><p className="text-[11.5px] text-muted">{label}</p><p className={`text-[20px] font-bold tnum leading-tight ${tone}`}>{value}</p>{sub ? <p className="text-[11px] text-muted">{sub}</p> : null}</div>;
}

export function StockOverview({ branch, days, onOpenLedger, onTrace, tick }: { branch: string; days: number; onOpenLedger: (f: { product?: { id: string; label: string }; type?: string }) => void; onTrace: (t: TraceTarget) => void; tick: number }) {
  const { L, locale } = useI18n();
  const T = useMoveTypes();
  const [noAdj, setNoAdj] = useState(true);
  const { d, err, busy } = useJson<Overview>(`/api/admin/stock-report?kind=overview&days=${days}${branch ? `&branch=${branch}` : ""}`, tick);
  if (err) return <p className="text-sm text-danger">{err}</p>;
  if (!d) return <div className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /> {L("กำลังโหลด…", "Loading…", "加载中…")}</div>;
  const k = d.kpi;
  const adjTypes = new Set(["count_adjust", "opening"]);
  const chart = d.daily.map((x) => {
    const bt = x.by_type ?? {}; let inn = 0, out = 0;
    for (const [t, q] of Object.entries(bt)) { if (noAdj && adjTypes.has(t)) continue; if (q > 0) inn += q; else out += -q; }
    return { day: fmtDay(x.day, locale === "th"), in: inn, out: -out, closing: Number(x.closing_qty), raw: bt };
  });
  const types = Object.entries(d.byType).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const xlsDaily = () => downloadExcel(stampFilename("stock-daily"), [{ key: "day", label: L("วันที่", "Date", "日期") }, { key: "qty_in", label: L("เข้า", "In", "入") }, { key: "qty_out", label: L("ออก", "Out", "出") }, { key: "closing_qty", label: L("คงเหลือสิ้นวัน", "Closing on-hand", "日末库存") }, ...(d.cost ? [{ key: "closing_value", label: L("มูลค่าสิ้นวัน", "Closing value", "日末价值") }] : []), { key: "t", label: L("แยกประเภท", "By type", "按类型"), map: (r: Daily) => Object.entries(r.by_type ?? {}).map(([t, q]) => `${T[t]?.label ?? t} ${q}`).join(" · ") }], d.daily);
  return (
    <div className="space-y-4">
      <IntegrityBanner i={d.integrity} />
      <div data-guide="stock-kpis" className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
        <Kpi label={L("คงเหลือ (ชิ้น)", "On hand", "在库")} value={formatInt(k.on_hand)} sub={L(`${formatInt(k.skus)} SKU`, `${formatInt(k.skus)} SKUs`, `${formatInt(k.skus)} SKU`)} />
        <Kpi label={L("พร้อมขาย", "Available", "可售")} value={formatInt(k.available)} tone="text-ok" />
        {d.cost ? <Kpi label={L("มูลค่าตามทุน", "Value at cost", "成本价值")} value={formatTHB(k.value, false)} /> : null}
        <Kpi label={L("จอง (โอน/ออเดอร์)", "Reserved", "预留")} value={formatInt(k.reserved)} />
        <Kpi label={L("ระหว่างทาง", "In transit", "在途")} value={formatInt(k.transit)} />
        <Kpi label={L("พักตรวจ", "Quarantine", "待检")} value={formatInt(k.quarantine)} tone={k.quarantine ? "text-warn" : ""} />
        <Kpi label={L("กันไว้", "Held", "锁定")} value={formatInt(k.held)} />
        <Kpi label={L("หมด / ใกล้หมด", "Out / low", "缺货/低")} value={`${formatInt(k.out)} / ${formatInt(k.low)}`} tone={k.out ? "text-danger" : ""} />
      </div>

      <section data-guide="stock-chart" className={`${card} p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <p className="text-[14px] font-semibold mr-auto">{L(`ยอดคงเหลือ และเข้า-ออกรายวัน (${days} วัน)`, `On-hand & daily in/out (${days} days)`, `库存与每日进出（${days}天）`)}</p>
          {busy ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
          <button onClick={xlsDaily}
            className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Download size={12} />Excel</button>
          <OpenInSheetButton size="xs" from={xlsDaily} disabled={!d.daily.length} title={L("สต๊อกรายวัน", "Stock by day", "每日库存")} />
          <label className="text-[12px] text-muted inline-flex items-center gap-1.5"><input type="checkbox" checked={noAdj} onChange={(e) => setNoAdj(e.target.checked)} className="accent-[#132436]" />{L("ไม่รวมการปรับยอด (ดูเฉพาะเข้า-ออกจริง)", "Hide adjustments (real flow only)", "隐藏调整")}</label>
        </div>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} stackOffset="sign">
              <CartesianGrid stroke="var(--c-line, #e5e7eb)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis yAxisId="q" tick={{ fontSize: 11 }} width={44} />
              <YAxis yAxisId="c" orientation="right" tick={{ fontSize: 11 }} width={56} />
              <ReferenceLine yAxisId="q" y={0} stroke="#94A3B8" />
              <Tooltip formatter={(v: number, n: string) => [formatInt(Math.abs(Number(v))), n]} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="q" dataKey="in" name={L("เข้า", "In", "入")} fill="#2FA27B" radius={[4, 4, 0, 0]} stackId="s" />
              <Bar yAxisId="q" dataKey="out" name={L("ออก", "Out", "出")} fill="#E26D5A" radius={[0, 0, 4, 4]} stackId="s" />
              <Line yAxisId="c" type="monotone" dataKey="closing" name={L("คงเหลือสิ้นวัน", "Closing on-hand", "日末库存")} stroke="#132436" strokeWidth={2.2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div data-guide="stock-movers" className="grid gap-4 lg:grid-cols-3">
        <section className={`${card} p-4`}>
          <p className="text-[14px] font-semibold mb-2">{L("แยกตามประเภท (ช่วงที่เลือก)", "By movement type (period)", "按类型")}</p>
          <div className="space-y-1.5">{types.map(([t, q]) => (
            <button key={t} onClick={() => onOpenLedger({ type: t })} className="w-full flex items-center gap-2 text-[12.5px] hover:bg-surface2 rounded-lg px-2 py-1">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: T[t]?.color ?? "#999" }} /><span className="mr-auto">{T[t]?.label ?? t}</span>
              <b className={`tnum ${q < 0 ? "text-danger" : "text-ok"}`}>{q > 0 ? "+" : ""}{formatInt(q)}</b></button>))}
            {!types.length ? <p className="text-[12px] text-muted">{L("ไม่มีการเคลื่อนไหว", "No movements", "无变动")}</p> : null}</div>
        </section>
        {([[d.topOut, L("ออกมากที่สุด", "Most out", "出库最多"), <ArrowDownRight key="o" size={15} className="text-danger" />], [d.topIn, L("เข้ามากที่สุด", "Most in", "入库最多"), <ArrowUpRight key="i" size={15} className="text-ok" />]] as const).map(([list, title, icon]) => (
          <section key={title} className={`${card} p-4`}>
            <p className="text-[14px] font-semibold mb-2 flex items-center gap-1.5">{icon}{title}</p>
            <div className="space-y-1">{list.map((x) => (
              <button key={x.product_id} onClick={() => onTrace({ kind: "product", id: x.product_id, label: x.sku })} className="w-full flex items-center gap-2 hover:bg-surface2 rounded-lg px-1.5 py-1 text-left">
                <span className="h-8 w-8 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={x.sku} className="h-full w-full" iconSize={12} /></span>
                <span className="min-w-0 flex-1"><span className="block text-[12.5px] truncate" translate="no">{x.name}</span><span className="block text-[10.5px] text-muted font-mono truncate">{x.sku} · {L("คงเหลือ", "on hand", "在库")} {formatInt(x.on_hand)}</span></span>
                <b className="tnum text-[12.5px]">{formatInt(x.qty)}</b></button>))}
              {!list.length ? <p className="text-[12px] text-muted">{L("ไม่มีข้อมูล", "No data", "无数据")}</p> : null}</div>
          </section>))}
      </div>
    </div>
  );
}

export function StockBranches({ days, onPick, tick }: { days: number; onPick: (id: string) => void; tick: number }) {
  const { L, locale } = useI18n();
  const { d, err } = useJson<{ rows: BrRow[]; cost: boolean }>(`/api/admin/stock-report?kind=branches&days=${days}`, tick);
  if (err) return <p className="text-sm text-danger">{err}</p>;
  if (!d) return <div className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></div>;
  const ago = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const max = Math.max(1, ...d.rows.map((r) => r.on_hand));
  const th = "px-3 py-2 text-[11.5px] font-semibold text-left whitespace-nowrap";
  const xlsBranches = () => downloadExcel(stampFilename("stock-branches"), [{ key: "code", label: L("สาขา", "Branch", "门店") }, { key: "name", label: L("ชื่อ", "Name", "名称") }, { key: "skus", label: "SKU" }, { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "available", label: L("พร้อมขาย", "Available", "可售") }, ...(d.cost ? [{ key: "value", label: L("มูลค่า", "Value", "价值") }] : []), { key: "qty_in", label: L("เข้า", "In", "入") }, { key: "qty_out", label: L("ออก", "Out", "出") }, { key: "sold", label: L("ขาย", "Sold", "售") }, { key: "out", label: L("หมด", "Out", "缺货") }, { key: "low", label: L("ใกล้หมด", "Low", "低") }, { key: "last_move", label: L("เคลื่อนไหวล่าสุด", "Last movement", "最近变动") }, { key: "mismatch", label: L("สมุดไม่ตรง", "Ledger mismatches", "不符") }], d.rows);
  return (
    <div className="space-y-2">
    <div className="flex justify-end"><button onClick={xlsBranches}
      className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Download size={12} />Excel</button><OpenInSheetButton size="xs" className="ml-2 h-8 px-2.5 rounded-lg border border-line bg-surface text-[12px] inline-flex items-center gap-1 hover:bg-surface2 disabled:opacity-40" from={xlsBranches} disabled={!d.rows.length} title={L("สต๊อกรายสาขา", "Stock by branch", "门店库存")} /></div>
    <div data-guide="stock-branch-table" className={`${card} overflow-auto`}>
      <table className="w-full text-[12.5px]">
        <thead className="bg-brand text-white"><tr>
          <th className={th}>{L("สาขา", "Branch", "门店")}</th><th className={`${th} text-right`}>SKU</th><th className={`${th} w-[220px]`}>{L("คงเหลือ (ชิ้น)", "On hand", "在库")}</th>
          <th className={`${th} text-right`}>{L("พร้อมขาย", "Available", "可售")}</th>{d.cost ? <th className={`${th} text-right`}>{L("มูลค่าตามทุน", "Value", "价值")}</th> : null}
          <th className={`${th} text-right`}>{L(`เข้า ${days} วัน`, `In ${days}d`, `入${days}天`)}</th><th className={`${th} text-right`}>{L(`ออก ${days} วัน`, `Out ${days}d`, `出${days}天`)}</th><th className={`${th} text-right`}>{L("ขาย", "Sold", "售出")}</th>
          <th className={`${th} text-right`}>{L("หมด / ใกล้หมด", "Out / low", "缺/低")}</th><th className={th}>{L("เคลื่อนไหวล่าสุด", "Last movement", "最近变动")}</th><th className={th}>{L("สมุด", "Ledger", "流水")}</th>
        </tr></thead>
        <tbody className="divide-y divide-line/70">{d.rows.map((r) => (
          <tr key={r.id} onClick={() => onPick(r.id)} className="hover:bg-surface2/60 cursor-pointer">
            <td className="px-3 py-2"><span className="font-semibold">{r.code}</span> <span className="text-muted">{r.name}</span></td>
            <td className="px-3 py-2 text-right tnum">{formatInt(r.skus)}</td>
            <td className="px-3 py-2"><div className="flex items-center gap-2"><div className="h-2 flex-1 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.on_hand / max) * 100}%` }} /></div><span className="tnum w-16 text-right">{formatInt(r.on_hand)}</span></div></td>
            <td className="px-3 py-2 text-right tnum text-ok">{formatInt(r.available)}</td>{d.cost ? <td className="px-3 py-2 text-right tnum">{formatTHB(r.value ?? 0, false)}</td> : null}
            <td className="px-3 py-2 text-right tnum text-ok">+{formatInt(r.qty_in)}</td><td className="px-3 py-2 text-right tnum text-danger">−{formatInt(r.qty_out)}</td><td className="px-3 py-2 text-right tnum">{formatInt(r.sold)}</td>
            <td className="px-3 py-2 text-right tnum"><span className={r.out ? "text-danger" : ""}>{r.out}</span> / <span className={r.low ? "text-warn" : ""}>{r.low}</span></td>
            <td className="px-3 py-2 text-muted whitespace-nowrap">{ago(r.last_move)}</td>
            <td className="px-3 py-2">{r.mismatch ? <span className="text-danger text-[11.5px]">⚠ {L(`ไม่ตรง ${r.mismatch}`, `${r.mismatch} off`, `${r.mismatch} 不符`)}</span> : <span className="text-ok text-[11.5px]">✓ {L("ตรง", "OK", "一致")}</span>}</td>
          </tr>))}</tbody>
      </table>
      {!d.rows.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มีสาขาที่มีสต๊อก", "No branches with stock", "无")}</p> : null}
    </div>
    </div>
  );
}

export function StockLedger({ branch, branchesById, initial, tick }: { branch: string; branchesById: Map<string, string>; initial?: { product?: { id: string; label: string }; type?: string }; tick: number }) {
  const { L, locale } = useI18n();
  const T = useMoveTypes();
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(new Date(Date.now() + 7 * 3600_000 - 29 * 86400_000).toISOString().slice(0, 10)), [to, setTo] = useState(today);
  const [types, setTypes] = useState<string[]>(initial?.type ? [initial.type] : []), [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [product, setProduct] = useState(initial?.product ?? null);
  const [page, setPage] = useState(0); const SIZE = 300;
  useEffect(() => { const t = setTimeout(() => { setQd(q); setPage(0); }, 300); return () => clearTimeout(t); }, [q]);
  const url = `/api/admin/stock-report?kind=ledger&limit=${SIZE}&offset=${page * SIZE}&from=${from}&to=${to}${branch ? `&branch=${branch}` : ""}${types.length ? `&types=${types.join(",")}` : ""}${product ? `&product=${product.id}` : ""}${qd ? `&q=${encodeURIComponent(qd)}` : ""}`;
  const { d, err, busy } = useJson<{ rows: LRow[]; total: number; employees: { id: string; first_name: string | null; last_name: string | null; nickname: string | null }[]; branches: { id: string; code: string }[] }>(url, tick);
  const daily = useJson<{ daily: Daily[] }>(product ? `/api/admin/stock-report?kind=daily&days=60&product=${product.id}${branch ? `&branch=${branch}` : ""}` : null, tick);
  const who = useCallback((id: string | null) => { const e = d?.employees.find((x) => x.id === id); return e ? e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ") : ""; }, [d]);
  const brCode = (id: string) => d?.branches.find((b) => b.id === id)?.code ?? branchesById.get(id) ?? "";
  const dt = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const exportXls = () => d && downloadExcel(stampFilename("stock-ledger"), [
    { key: "t", label: L("เวลา", "Time", "时间"), map: (r: LRow) => dt(r.occurred_at) }, { key: "b", label: L("สาขา", "Branch", "门店"), map: (r: LRow) => brCode(r.branch_id) },
    { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "type", label: L("ประเภท", "Type", "类型"), map: (r: LRow) => T[r.type]?.label ?? r.type },
    { key: "qty_delta", label: L("จำนวน", "Qty", "数量") }, { key: "balance_after", label: L("คงเหลือหลังรายการ", "Balance after", "结余") },
    { key: "ref_no", label: L("เอกสาร", "Document", "单据") }, { key: "who", label: L("ผู้ทำ", "By", "操作人"), map: (r: LRow) => who(r.employee_id) }, { key: "note", label: L("หมายเหตุ", "Note", "备注") }], d.rows);
  const pages = d ? Math.max(1, Math.ceil(Number(d.total) / SIZE)) : 1;
  const inp = "h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]";
  return (
    <div className="space-y-3">
      <div data-guide="stock-ledger-filters" className="flex flex-wrap items-center gap-2">
        <div className="relative w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ / เลขเอกสาร", "Search SKU / name / document", "搜索")} className={`${inp} w-full pl-8`} /></div>
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} className={inp} /><span className="text-muted">–</span><input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} className={inp} />
        {product ? <span className="h-8 px-3 rounded-full bg-brand text-white text-[12px] inline-flex items-center gap-1.5"><Package size={12} /><span className="max-w-[260px] truncate">{product.label}</span><button onClick={() => setProduct(null)}><X size={12} /></button></span> : null}
        <span className="ml-auto inline-flex items-center gap-2 text-[12px] text-muted">{busy ? <Loader2 size={13} className="animate-spin" /> : null}{d ? L(`${formatInt(Number(d.total))} รายการ`, `${formatInt(Number(d.total))} entries`, `${formatInt(Number(d.total))} 条`) : ""}
          <button onClick={exportXls} disabled={!d?.rows.length} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
          <OpenInSheetButton size="sm" from={exportXls} disabled={!d?.rows.length} title={L("สมุดสต๊อก", "Stock ledger", "库存台账")} /></span>
      </div>
      <div data-guide="stock-ledger-types" className="flex flex-wrap gap-1.5">
        {Object.entries(T).map(([k, v]) => { const on = types.includes(k); return (
          <button key={k} onClick={() => { setTypes((x) => (on ? x.filter((y) => y !== k) : [...x, k])); setPage(0); }} className={`h-7 px-2.5 rounded-full text-[11.5px] border inline-flex items-center gap-1.5 ${on ? "text-white border-transparent" : "border-line text-muted hover:text-ink"}`} style={on ? { background: v.color } : undefined}>
            <span className="h-2 w-2 rounded-full" style={{ background: on ? "#fff" : v.color }} />{v.label}</button>); })}
        {types.length ? <button onClick={() => setTypes([])} className="h-7 px-2 text-[11.5px] text-muted hover:text-ink">{L("ล้าง", "Clear", "清除")}</button> : null}
      </div>
      {product && daily.d ? (
        <section className={`${card} p-4`}>
          <p className="text-[13px] font-semibold mb-1">{L("ยอดคงเหลือสิ้นวัน 60 วัน", "Closing on-hand, 60 days", "60天日末库存")} · <span translate="no">{product.label}</span></p>
          <div className="h-[180px]"><ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={daily.d.daily.map((x) => ({ day: fmtDay(x.day, locale === "th"), closing: Number(x.closing_qty), in: Number(x.qty_in), out: -Number(x.qty_out) }))} stackOffset="sign">
              <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis yAxisId="q" tick={{ fontSize: 10 }} width={36} /><YAxis yAxisId="c" orientation="right" tick={{ fontSize: 10 }} width={44} />
              <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} formatter={(v: number, n: string) => [formatInt(Math.abs(Number(v))), n]} />
              <Bar yAxisId="q" dataKey="in" name={L("เข้า", "In", "入")} fill="#2FA27B" stackId="s" /><Bar yAxisId="q" dataKey="out" name={L("ออก", "Out", "出")} fill="#E26D5A" stackId="s" />
              <Line yAxisId="c" type="stepAfter" dataKey="closing" name={L("คงเหลือ", "On hand", "库存")} stroke="#132436" strokeWidth={2} dot={false} />
            </ComposedChart></ResponsiveContainer></div>
        </section>) : null}
      {err ? <p className="text-sm text-danger">{err}</p> : null}
      <div data-guide="stock-ledger-table" className={`${card} overflow-auto max-h-[64vh]`}>
        <table className="w-full text-[12.5px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-brand text-white"><tr>
            {[L("เวลา", "Time", "时间"), L("สาขา", "Branch", "门店"), L("สินค้า", "Product", "商品"), L("ประเภท", "Type", "类型"), L("จำนวน", "Qty", "数量"), L("คงเหลือหลังรายการ", "Balance after", "结余"), L("เอกสาร", "Document", "单据"), L("ผู้ทำ", "By", "操作人"), L("หมายเหตุ", "Note", "备注")].map((h, i) =>
              <th key={h} className={`px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap ${i === 4 || i === 5 ? "text-right" : "text-left"}`}>{h}</th>)}
          </tr></thead>
          <tbody>{(d?.rows ?? []).map((r) => (
            <tr key={r.id} className="hover:bg-surface2/60">
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap tnum text-muted">{dt(r.occurred_at)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap">{brCode(r.branch_id)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 max-w-[260px]"><button onClick={() => setProduct({ id: r.product_id, label: `${r.sku} · ${r.name}` })} className="text-left hover:text-brand" title={L("ดูสมุดเฉพาะสินค้านี้", "Show only this product", "仅看此商品")}>
                <span className="block truncate" translate="no">{r.name}</span><span className="block text-[10.5px] font-mono text-muted truncate">{r.sku}</span></button></td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap"><span className="px-2 py-0.5 rounded-full text-[11px] text-white" style={{ background: T[r.type]?.color ?? "#999" }}>{T[r.type]?.label ?? r.type}</span></td>
              <td className={`px-3 py-1.5 border-b border-line/60 text-right tnum font-semibold ${r.qty_delta < 0 ? "text-danger" : "text-ok"}`}>{r.qty_delta > 0 ? "+" : ""}{formatInt(r.qty_delta)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 text-right tnum">{formatInt(r.balance_after)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap"><DocLink no={r.ref_no} table={r.ref_table} /></td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap">{who(r.employee_id) || <span className="text-muted">{L("ระบบ", "System", "系统")}</span>}</td>
              <td className="px-3 py-1.5 border-b border-line/60 text-muted max-w-[280px] truncate" title={r.note ?? ""}>{r.note ?? ""}{r.backfill ? <span className="ml-1 text-[10.5px] px-1.5 rounded-full bg-surface2">{L("จากบันทึกคลังกลาง", "from WH log", "来自仓库日志")}</span> : null}</td>
            </tr>))}</tbody>
        </table>
        {d && !d.rows.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มีรายการในช่วงนี้", "No entries in this range", "此期间无记录")}</p> : null}
      </div>
      {pages > 1 ? <div className="flex items-center justify-end gap-1 text-[12px] text-muted"><button disabled={!page} onClick={() => setPage(page - 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">‹</button><span className="tnum">{page + 1} / {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">›</button></div> : null}
      <p className="text-[11.5px] text-muted flex items-center gap-1.5"><BookOpen size={12} />{L("ยอดหลังรายการ = ยอดคงเหลือ ณ หลังรายการนั้น (สินค้า×สาขา) คำนวณจากยอดจริงปัจจุบันย้อนกลับ จึงตรงกับยอดคงเหลือเสมอ · กดชื่อสินค้าเพื่อดูประวัติทั้งหมดของชิ้นนั้น", "Balance after = on-hand for that product × branch right after the entry, derived back from today's real balance · click a product for its full history", "结余由当前库存倒推")}</p>
    </div>
  );
}

/** หน้าสต๊อก: แท็บ + ตัวกรองร่วม (สาขา/ช่วงวัน) */
export function StockTabs({ tab, setTab, branches }: { tab: string; setTab: (t: string) => void; branches: { id: string; code: string; name: string; name_th: string | null }[] }) {
  const { L, locale } = useI18n();
  const [branch, setBranch] = useState(""), [days, setDays] = useState(30), [tick, setTick] = useState(0);
  const [ledgerInit, setLedgerInit] = useState<{ product?: { id: string; label: string }; type?: string } | undefined>(undefined), [lkey, setLkey] = useState(0);
  const [trace, setTrace] = useState<TraceTarget | null>(null), [snq, setSnq] = useState("");
  // นำเข้าต้นทุน (เฉพาะผู้มีสิทธิ์ดูต้นทุน + นำเข้าต้นทุน)
  const [canCost, setCanCost] = useState(false), [costOpen, setCostOpen] = useState(false);
  useEffect(() => { void fetch("/api/admin/costs?kind=batches", { cache: "no-store" }).then((r) => setCanCost(r.ok)).catch(() => {}); }, []);
  // ภาพนิ่งสำหรับลิงก์แชร์ (ตัวเลข ณ ตอนแชร์) — เตรียมไว้ล่วงหน้าเพราะการแชร์เรียกแบบทันที
  const snap = useRef<{ overview: unknown; branches: unknown } | null>(null);
  useEffect(() => {
    let alive = true; const q = `days=${days}${branch ? `&branch=${branch}` : ""}`;
    // overview ใช้คำขอเดียวกับแท็บภาพรวม (getJsonShared) แล้วคัดลอกก่อนแก้ — ไม่กระทบข้อมูลที่แท็บแสดง
    void Promise.all([getJsonShared(`/api/admin/stock-report?kind=overview&${q}`, tick).then((x) => JSON.parse(JSON.stringify(x)) as Record<string, unknown>), getJsonShared(`/api/admin/stock-report?kind=branches&${q}`, tick) as Promise<{ rows?: unknown[] }>])
      .then(([o, b]) => { if (!alive) return; const strip = (x: Record<string, unknown>) => { const { cost: _c, ...rest } = x; void _c; return rest; };
        const ov = strip(o); if (ov.kpi) (ov.kpi as Record<string, number>).value = 0;
        snap.current = { overview: ov, branches: { rows: ((b.rows ?? []) as Record<string, unknown>[]).filter((r) => !branch || r.id === branch).map((r) => ({ ...r, value: null })) } }; }).catch(() => {});
    return () => { alive = false; };
  }, [branch, days, tick]);
  const byId = useMemo(() => new Map(branches.map((b) => [b.id, b.code])), [branches]);
  const tabBtn = (k: string, icon: React.ReactNode, t: string) => <button onClick={() => setTab(k)} className={`h-9 px-3.5 rounded-[10px] text-[12.5px] inline-flex items-center gap-1.5 ${tab === k ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{icon}{t}</button>;
  const openLedger = (f: { product?: { id: string; label: string }; type?: string; branch?: string }) => { if (f.branch !== undefined) setBranch(f.branch); setLedgerInit(f); setLkey((x) => x + 1); setTrace(null); setTab("ledger"); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <PageViews<{ tab: string; branch: string; days: number }> report="stock" state={{ tab, branch, days }} publicPath="/share/page/" shareButton
          snapshot={() => snap.current} onApply={(v) => { if (v.tab) setTab(v.tab); setBranch(v.branch ?? ""); setDays([7, 30, 90].includes(Number(v.days)) ? Number(v.days) : 30); }} />
        <div data-guide="stock-tabs" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
          {tabBtn("overview", <ShieldCheck size={14} />, L("ภาพรวม", "Overview", "概览"))}{tabBtn("branches", <Store size={14} />, L("รายสาขา", "By branch", "按门店"))}
          {tabBtn("products", <Package size={14} />, L("สินค้า & SN", "Products & serials", "商品与SN"))}{tabBtn("ledger", <BookOpen size={14} />, L("สมุดเข้า-ออก", "In/out ledger", "进出流水"))}{tabBtn("advice", <Lightbulb size={14} />, L("คำแนะนำ & แจ้งเตือน", "Advice & alerts", "建议与提醒"))}
        </div>
        {tab !== "products" ? <>
          {tab !== "branches" ? <select data-guide="stock-branch-filter" value={branch} onChange={(e) => setBranch(e.target.value)} className={`h-9 px-2.5 rounded-xl border text-[12.5px] max-w-[240px] ${branch ? "border-brand/40 bg-brand/5" : "border-line bg-surface"}`}>
            <option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.code} · {locale === "th" ? b.name_th ?? b.name : b.name}</option>)}</select> : null}
          {tab !== "ledger" && tab !== "advice" ? <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{[7, 30, 90].map((n) => <button key={n} onClick={() => setDays(n)} className={`h-8 px-3 rounded-[10px] text-[12px] ${days === n ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L(`${n} วัน`, `${n} days`, `${n}天`)}</button>)}</div> : null}
          <button onClick={() => setTick((x) => x + 1)} className="h-9 w-9 grid place-items-center rounded-xl border border-line text-muted hover:text-ink" title={L("โหลดใหม่", "Reload", "刷新")}><RefreshCw size={14} /></button>
        </> : null}
        {canCost ? <button data-guide="stock-cost-import-btn" onClick={() => setCostOpen(true)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 ml-auto"><Calculator size={14} />{L("นำเข้าต้นทุน", "Import costs", "导入成本")}</button> : null}
        <form data-guide="stock-sn-trace" onSubmit={(e) => { e.preventDefault(); if (snq.trim()) { setTrace({ kind: "serial", sn: snq.trim().toUpperCase() }); setSnq(""); } }} className={`relative ${canCost ? "" : "ml-auto"}`}>
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={snq} onChange={(e) => setSnq(e.target.value)} placeholder={L("ตามรอย SN — สแกน/พิมพ์ แล้ว Enter", "Trace a serial — scan/type + Enter", "追溯SN")} className="h-9 w-64 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" />
        </form>
      </div>
      {tab === "overview" ? <StockOverview branch={branch} days={days} onOpenLedger={openLedger} onTrace={setTrace} tick={tick} />
        : tab === "branches" ? <StockBranches days={days} tick={tick} onPick={(id) => setTrace({ kind: "branch", id, label: byId.get(id) })} />
        : tab === "ledger" ? <StockLedger key={lkey} branch={branch} branchesById={byId} initial={ledgerInit} tick={tick} />
        : tab === "advice" ? <StockAdvice branch={branch} tick={tick} onTrace={setTrace} />
        : <StockSerials branch={branch} tick={tick} onTrace={setTrace} />}
      {trace ? <StockTraceDrawer target={trace} onClose={() => setTrace(null)} onLedger={openLedger} /> : null}
      {costOpen ? <CostImportDrawer onClose={() => setCostOpen(false)} onDone={() => setTick((x) => x + 1)} /> : null}
    </div>
  );
}
