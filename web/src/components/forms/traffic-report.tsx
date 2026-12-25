"use client";
// รายงานลูกค้าเข้าร้าน × ยอดขาย (0181) — นิยามตัวเลขอยู่ที่ lib/traffic.ts ที่เดียว
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button, Drawer, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { PageViews } from "@/components/admin/page-views";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { RankedBars, StackedBars } from "@/components/charts-rich";
import { useL } from "@/lib/i18n/provider";
import { formatTHB } from "@/lib/money";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { countBy, dayCells, hourly, outcomeText, reasonText, sourceText, sumCells, type SalesCell, type Sum, type TrafficRow } from "@/lib/traffic";
import { hm } from "@/components/work/count-shared";
import { NotReady, api, dayText, errText } from "./form-text";
import { DailyReports, type BrandRef } from "./daily-reports";
import Link from "next/link";
import { useSession } from "@/lib/store/session";
import { canAnyBrand } from "@/lib/permissions";
import { SalesTargets } from "./sales-targets";
import { GlassTabs } from "@/components/work/count-shared";

type Payload = { ready: boolean; today: string; from: string; to: string; prev_from: string; rows: TrafficRow[]; closed: { branch_id: string; day: string }[]; sales: SalesCell[]; branches: { id: string; name: string; brands: string[] }[]; brands: { id: string; name: string }[] };
type BranchRow = { id: string; name: string; s: Sum; p: Sum };
const pct = (v: number | null) => (v === null ? "–" : `${(v * 100).toFixed(1)}%`), num = (n: number) => n.toLocaleString("th-TH");

function TrafficOverview() {
  const L = useL(), [span, setSpan] = useState(30), [custom, setCustom] = useState<{ from: string; to: string } | null>(null), [brand, setBrand] = useState<string[]>([]), [branch, setBranch] = useState<string[]>([]);
  const [d, setD] = useState<Payload | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [at, setAt] = useState<Date | null>(null), [open, setOpen] = useState<string | null>(null);
  const today = bkkToday(), from = custom?.from ?? dayStr(dayNum(today) - span + 1), to = custom?.to ?? today;
  const load = useCallback(async () => { setBusy(true); try { setD(await api<Payload>(`/api/traffic?from=${from}&to=${to}`)); setErr(""); setAt(new Date()); } catch (e) { setErr(errText(e)); } finally { setBusy(false); } }, [from, to]);
  useEffect(() => { void load(); }, [load]);
  const v = useMemo(() => {
    if (!d?.ready) return null;
    const list = d.branches.filter((b) => (!brand.length || b.brands.some((x) => brand.includes(x))) && (!branch.length || branch.includes(b.id))), ok = new Set(list.map((b) => b.id)), cur = (x: { day: string }) => x.day >= d.from;
    const rows = d.rows.filter((r) => ok.has(r.branch_id)), sales = d.sales.filter((r) => ok.has(r.branch_id)), cells = dayCells(rows, sales, d.closed.filter((c) => ok.has(c.branch_id))), now = cells.filter(cur), prev = cells.filter((c) => !cur(c)), nowRows = rows.filter((r) => cur(r) && !r.form);
    const days = new Map<string, { buyers: number; others: number }>(); for (const c of now) if (c.logged) { const x = days.get(c.day) ?? { buyers: 0, others: 0 }; x.buyers += c.buyers; x.others += c.looking + c.interested; days.set(c.day, x); }
    const table: BranchRow[] = list.map((b) => ({ id: b.id, name: b.name, s: sumCells(now.filter((c) => c.branch_id === b.id)), p: sumCells(prev.filter((c) => c.branch_id === b.id)) })).filter((x) => x.s.days || x.s.unlogged).sort((a, b) => b.s.chances - a.s.chances);
    const lost = nowRows.filter((r) => r.reason === "no_stock" || r.reason === "no_model");
    return { s: sumCells(now), p: sumCells(prev), days: [...days.entries()].sort(), hours: hourly(nowRows, sales.filter(cur), now), reasons: countBy(nowRows.filter((r) => r.outcome === "looking" || r.outcome === "interested"), "reason"), sources: countBy(nowRows, "source"), wants: countBy(lost.concat(nowRows.filter((r) => r.outcome === "interested")), "interest").filter((x) => x.key).slice(0, 8), lost: lost.reduce((a, r) => a + r.groups, 0), table, now, nowRows };
  }, [d, brand, branch]);
  if (err && !d) return <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-[13.5px]"><p>{err}</p><Button size="sm" className="mt-3" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>;
  if (!d) return <Skeleton className="h-72" />;
  if (!d.ready || !v) return <NotReady />;
  const { s, p } = v, st = { span, custom, brand, branch }, series = [{ key: "buyers", label: L("ซื้อ", "Bought", "购买") }, { key: "others", label: L("ไม่ได้ซื้อ", "Didn't buy", "未购买") }];
  const known = (x: { key: string }) => x.key !== "", noReason = v.reasons.find((x) => !x.key)?.n ?? 0, noSource = v.sources.find((x) => !x.key)?.n ?? 0;
  const cols: StoreCol<BranchRow>[] = [
    { key: "name", label: L("สาขา", "Branch", "门店"), w: 210, text: (r) => r.name },
    { key: "chances", label: L("ลูกค้าเข้า (กลุ่ม)", "Visitor groups", "客流（组）"), w: 130, type: "number", right: true, text: (r) => String(r.s.chances) },
    { key: "buyers", label: L("ซื้อ", "Bought", "购买"), w: 90, type: "number", right: true, text: (r) => String(r.s.buyers) },
    { key: "rate", label: L("อัตราซื้อ %", "Conversion %", "成交率 %"), w: 110, type: "number", right: true, text: (r) => (r.s.rate === null ? "" : (r.s.rate * 100).toFixed(1)) },
    { key: "prev", label: L("ช่วงก่อน %", "Previous %", "上期 %"), w: 110, type: "number", right: true, text: (r) => (r.p.rate === null ? "" : (r.p.rate * 100).toFixed(1)) },
    { key: "amount", label: L("ยอดขาย", "Sales", "销售额"), w: 130, type: "number", right: true, text: (r) => String(Math.round(r.s.amount)), render: (r) => formatTHB(r.s.amount) },
    { key: "per", label: L("ยอดต่อลูกค้า 1 กลุ่ม", "Sales per group", "每组销售额"), w: 150, type: "number", right: true, text: (r) => (r.s.perVisit === null ? "" : String(Math.round(r.s.perVisit))), render: (r) => (r.s.perVisit === null ? "" : formatTHB(r.s.perVisit)) },
    { key: "days", label: L("วันที่บันทึก", "Days logged", "登记天数"), w: 110, type: "number", right: true, text: (r) => String(r.s.days) },
    { key: "un", label: L("วันที่ขาด", "Days missing", "缺登记天数"), w: 110, type: "number", right: true, text: (r) => (r.s.unlogged ? String(r.s.unlogged) : ""), render: (r) => (r.s.unlogged ? <span className="text-warn">{r.s.unlogged}</span> : "") },
  ];
  const fig = (t: string, now: string, a: number | null, b: number | null, points = false) => { const diff = a === null || b === null || (!points && !b) ? null : points ? (a - b) * 100 : ((a - b) / b) * 100; return <div className="min-w-[120px]"><p className="text-[12.5px] text-muted">{t}</p><p className="text-[22px] font-semibold tnum leading-tight mt-0.5">{now}</p><p className={`text-[12px] tnum ${diff === null ? "text-muted" : diff >= 0 ? "text-ok" : "text-danger"}`}>{diff === null ? L("ไม่มีช่วงก่อนให้เทียบ", "No previous period", "无上期数据") : `${diff >= 0 ? "+" : "−"}${Math.abs(diff).toFixed(1)}${points ? L(" จุด", " pts", " 点") : "%"} ${L("จากช่วงก่อน", "vs previous", "较上期")}`}</p></div>; };
  const panel = (t: string, sub: string, body: React.ReactNode) => <section className="rounded-2xl border border-line bg-surface p-4 min-w-0"><h3 className="text-[14px] font-semibold">{t}</h3><p className="text-[12px] text-muted mb-2">{sub}</p>{body}</section>;
  const none = <p className="py-10 text-center text-[13px] text-muted">{L("ยังไม่มีข้อมูล", "No data yet", "暂无数据")}</p>, bo = v.table.find((x) => x.id === open);
  return (
    <div className="space-y-4" data-guide="traffic-report">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line p-0.5">{[7, 30, 90].map((n) => <button key={n} type="button" aria-pressed={!custom && span === n} onClick={() => { setCustom(null); setSpan(n); }} className={`h-8 px-3 rounded-lg text-[12.5px] ${!custom && span === n ? "bg-brand text-brandInk" : "text-muted"}`}>{L(`${n} วัน`, `${n} days`, `${n} 天`)}</button>)}</div>
        <span className="inline-flex items-center gap-1 text-[12.5px] text-muted"><input type="date" aria-label={L("ตั้งแต่", "From", "从")} value={from} max={to} onChange={(e) => e.target.value && setCustom({ from: e.target.value, to })} className="h-9 rounded-xl border border-line bg-surface px-2 text-ink" />–<input type="date" aria-label={L("ถึง", "To", "至")} value={to} min={from} max={today} onChange={(e) => e.target.value && setCustom({ from, to: e.target.value })} className="h-9 rounded-xl border border-line bg-surface px-2 text-ink" /></span>
        <DropdownFilter label={L("แบรนด์ของสาขา", "Branch brand", "门店品牌")} options={d.brands.map((b) => ({ value: b.id, label: b.name }))} selected={brand} onChange={setBrand} />
        <DropdownFilter label={L("สาขา", "Branch", "门店")} options={d.branches.map((b) => ({ value: b.id, label: b.name }))} selected={branch} onChange={setBranch} />
        <PageViews<typeof st> param="saved" report="store-traffic" state={st} onApply={(x) => { setSpan(x.span ?? 30); setCustom(x.custom ?? null); setBrand(x.brand ?? []); setBranch(x.branch ?? []); }} normalize={(x) => ({ ...x })} />
        <button type="button" onClick={() => void load()} className="ml-auto h-9 px-2 inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-ink"><RefreshCw size={13} className={busy ? "animate-spin" : ""} />{at ? L(`ข้อมูล ${at.toTimeString().slice(0, 5)} น.`, `As of ${at.toTimeString().slice(0, 5)}`, `数据截至 ${at.toTimeString().slice(0, 5)}`) : ""}</button>
      </div>
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}
      <section data-guide="traffic-kpis" className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          {fig(L("อัตราซื้อ", "Conversion", "成交率"), pct(s.rate), s.rate, p.rate, true)}{fig(L("ลูกค้าเข้าร้าน (กลุ่ม)", "Visitor groups", "进店客流（组）"), num(s.chances), s.chances, p.chances)}{fig(L("ซื้อ", "Bought", "购买"), num(s.buyers), s.buyers, p.buyers)}{fig(L("ยอดขายต่อลูกค้า 1 กลุ่ม", "Sales per visitor group", "每组客流销售额"), s.perVisit === null ? "–" : formatTHB(s.perVisit), s.perVisit, p.perVisit)}{fig(L("ยอดเฉลี่ยต่อบิล", "Average bill", "客单价"), s.avg === null ? "–" : formatTHB(s.avg), s.avg, p.avg)}
        </div>
        <div className="mt-4 pt-3 border-t border-line text-[12.5px] text-muted space-y-1">
          {s.unlogged ? <p><b className="text-warn">{L(`มี ${num(s.unlogged)} วัน-สาขาที่ขายได้แต่ไม่ได้บันทึกคนเข้า`, `${num(s.unlogged)} branch-days had sales but no visitors logged`, `${num(s.unlogged)} 个门店日有销售但未登记客流`)}</b> {L("ไม่นำมาคิดในตัวเลขด้านบน เพราะอัตราซื้อจะสูงเกินจริง", "They are left out above because they would inflate conversion.", "未计入以上数字，否则成交率会虚高。")}</p> : null}
          {v.lost && s.avg ? <p>{L(`กลับไปเพราะของหมดหรือไม่มีรุ่น ${num(v.lost)} กลุ่ม ถ้าขายได้ทุกกลุ่มที่ยอดเฉลี่ยต่อบิล จะได้เพิ่มไม่เกิน ${formatTHB(v.lost * s.avg)} (ค่าประมาณ)`, `${num(v.lost)} groups left because of stock or model. At the average bill that is at most ${formatTHB(v.lost * s.avg)} (estimate).`, `因缺货或无型号离开 ${num(v.lost)} 组；按客单价估算最多可增加 ${formatTHB(v.lost * s.avg)}（估算值）。`)}</p> : null}
          <p>{L("ซื้อ = จำนวนบิลหรือกลุ่มที่พนักงานกดว่าซื้อ ใช้ค่าที่มากกว่า · ไม่รวมคนมารับของหรือใช้บริการ", "Bought = bills or groups marked as bought, whichever is higher. Pickups and service visits are excluded.", "购买 = 单据数与登记购买组数取较大值；不含取货或服务。")}</p>
        </div>
      </section>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {panel(L("ลูกค้าเข้าร้านรายวัน", "Visitors by day", "每日客流"), L("กลุ่ม เฉพาะวันที่มีการบันทึก", "Groups, logged days only", "组数，仅含已登记日期"), v.days.length ? <StackedBars data={v.days.map(([k, x]) => ({ label: `${Number(k.slice(8))}/${Number(k.slice(5, 7))}`, ...x }))} series={series} valueFormat={num} /> : none)}
        {panel(L("ช่วงเวลาที่ลูกค้าเข้า", "Visitors by hour", "客流时段"), L("ใช้จัดเวรพนักงานให้พอดีช่วงคนแน่น", "Use it to staff the busy hours", "用于安排高峰时段人手"), v.hours.length ? <StackedBars data={v.hours.map((x) => ({ label: x.hr === null ? L("ไม่ทราบเวลา", "No time", "未知") : `${x.hr}:00`, buyers: x.buyers, others: x.others }))} series={series} valueFormat={num} /> : none)}
        <div data-guide="traffic-reasons" className="min-w-0">{panel(L("ทำไมยังไม่ซื้อ", "Why they didn't buy", "未购买原因"), noReason ? L(`กลุ่ม · อีก ${num(noReason)} กลุ่มไม่ได้ระบุ`, `Groups · ${num(noReason)} more not specified`, `组数 · 另有 ${num(noReason)} 组未填写`) : L("กลุ่ม", "Groups", "组数"), v.reasons.some(known) ? <RankedBars data={v.reasons.filter(known).map((x) => ({ label: reasonText(x.key, L), value: x.n }))} valueFormat={num} /> : none)}</div>
        {panel(L("ลูกค้ามาแบบไหน", "How they came", "进店方式"), noSource ? L(`กลุ่ม · อีก ${num(noSource)} กลุ่มไม่ได้ระบุ`, `Groups · ${num(noSource)} more not specified`, `组数 · 另有 ${num(noSource)} 组未填写`) : L("กลุ่ม", "Groups", "组数"), v.sources.some(known) ? <RankedBars data={v.sources.filter(known).map((x) => ({ label: sourceText(x.key, L), value: x.n }))} valueFormat={num} /> : none)}
      </div>
      {v.wants.length ? panel(L("รุ่นที่ลูกค้าถามหาแต่ยังไม่ได้ซื้อ", "Models asked for but not bought", "被询问但未购买的型号"), L("ตามที่พนักงานพิมพ์ไว้", "As typed by staff", "按员工录入"), <ul className="flex flex-wrap gap-2 text-[13px]">{v.wants.map((x) => <li key={x.key} className="rounded-full border border-line px-3 py-1.5">{x.key} <b className="tnum">{x.n}</b></li>)}</ul>) : null}
      <StoreGrid<BranchRow> data-guide="traffic-branches" id="store-traffic" cols={cols} rows={v.table} rowKey={(r) => r.id} onRowClick={(r) => setOpen(r.id)} exportName="store-traffic" exportTitle={L("ลูกค้าเข้าร้าน × ยอดขาย", "Traffic vs sales", "客流与销售")} empty={L("ช่วงนี้ยังไม่มีข้อมูล", "No data in this period", "此期间暂无数据")} />
      <Drawer open={!!bo} onClose={() => setOpen(null)} title={bo?.name ?? ""} subtitle={bo ? `${L("อัตราซื้อ", "Conversion", "成交率")} ${pct(bo.s.rate)} · ${num(bo.s.chances)} ${L("กลุ่ม", "groups", "组")}` : ""}>{bo ? <ul className="p-5 divide-y divide-line">{v.now.filter((c) => c.branch_id === bo.id).sort((a, b) => b.day.localeCompare(a.day)).map((c) => <li key={c.day} className="py-3"><div className="flex flex-wrap items-baseline gap-x-3 text-[13.5px]"><b>{dayText(c.day, L)}</b>{c.logged ? <span className="tnum">{L(`ซื้อ ${c.buyers} จาก ${c.chances}`, `${c.buyers} of ${c.chances} bought`, `${c.chances} 组中 ${c.buyers} 组购买`)}{c.chances ? ` · ${pct(c.buyers / c.chances)}` : ""}</span> : <span className="text-warn">{L("ไม่ได้บันทึกคนเข้า", "Visitors not logged", "未登记客流")}</span>}<span className="ml-auto tnum text-muted">{L(`${c.bills} บิล`, `${c.bills} bills`, `${c.bills} 单`)} · {formatTHB(c.amount)}</span></div>
        <ul className="mt-1 text-[12.5px] text-muted space-y-0.5">{v.nowRows.filter((r) => r.branch_id === bo.id && r.day === c.day).map((r) => <li key={r.id}>{hm(r.at)} {outcomeText(r.outcome, L)}{r.groups > 1 ? ` ×${r.groups}` : ""}{r.source ? ` · ${sourceText(r.source, L)}` : ""}{r.reason ? ` · ${reasonText(r.reason, L)}` : ""}{r.interest ? ` · ${r.interest}` : ""}{r.by ? ` · ${r.by}` : ""}</li>)}</ul></li>)}</ul> : null}</Drawer>
    </div>
  );
}

type Tab = "overview" | "daily";
type Meta = { ready: boolean; branches: { id: string; name: string; brands: string[] }[]; brands: BrandRef[] };
function useMeta(on: boolean) {
  const [meta, setMeta] = useState<Meta | null>(null), [err, setErr] = useState("");
  useEffect(() => { if (on && !meta) api<Meta>("/api/traffic?part=meta").then((x) => { setMeta(x); setErr(""); }).catch((e) => setErr(errText(e))); }, [on, meta]);
  return { meta, err };
}
/** ลูกค้าเข้าร้าน × ยอดขาย · รายงานขายประจำวัน (0183) — แท็บย่อยของหน้ายอดขาย (/admin/sales?tab=traffic) */
export function TrafficReport({ day, overview = true }: { day?: string; overview?: boolean }) {
  const L = useL(), [tab, setTab] = useState<Tab>(day || !overview ? "daily" : "overview"), { meta, err } = useMeta(tab === "daily");
  return (
    <div className="space-y-4">
      <GlassTabs size="sm" value={tab} onChange={setTab} items={[...(overview ? [{ key: "overview" as const, label: L("ลูกค้าเทียบยอดขาย", "Traffic vs sales", "客流与销售"), "data-guide": "traffic-tab-overview" }] : []), { key: "daily" as const, label: L("รายงานขายประจำวัน", "Daily sales report", "每日销售报告"), "data-guide": "traffic-tab-daily" }]} />
      {tab === "overview" ? <TrafficOverview /> : err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : !meta ? <Skeleton className="h-72" /> : !meta.ready ? <NotReady /> : <DailyReports day0={day} branches={meta.branches} brands={meta.brands} />}
    </div>
  );
}
/** เป้ายอดขายรายสาขา × เดือน — แท็บย่อยของหน้ายอดขาย (/admin/sales?tab=targets) */
export function StoreTargets() {
  const L = useL(), { employee } = useSession(), { meta, err } = useMeta(true), money = canAnyBrand(employee, "commission.manage") || canAnyBrand(employee, "commission.view");
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted" data-guide="targets-commission">{L("เป้านี้ใช้ดูความคืบหน้าและออกรายงานขายประจำวัน ไม่มีผลกับค่าคอม จนกว่าจะเลือก “ใช้คิดค่าคอม” ในแผนค่าคอม", "Targets track progress and feed the daily sales report. They don't affect commission unless a commission plan is set to use them.", "目标用于查看进度和每日报告；除非佣金计划选择使用，否则不影响佣金。")}{money ? <> <Link href="/admin/commission" className="font-medium text-brand hover:underline">{L("ไปหน้าค่าคอม", "Open commission", "前往佣金")}</Link></> : null}</p>
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : !meta ? <Skeleton className="h-72" /> : !meta.ready ? <NotReady /> : <SalesTargets brands={meta.brands} />}
    </div>
  );
}
