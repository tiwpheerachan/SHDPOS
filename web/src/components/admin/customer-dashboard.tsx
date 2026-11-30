"use client";
// =====================================================================
// ลูกค้า → แท็บ "ภาพรวม" (แดชบอร์ด CRM)
//   สรุปลูกค้าทุกคนจากเซิร์ฟเวอร์ (pos_customer_summary — ตามแบรนด์/สาขาที่เลือกบนแถบบน) · ตัวเลขนับขึ้น/กราฟค่อย ๆ วาด
//   + สรุปงานติดตามจาก /api/admin/tasks · คลิกส่วนต่าง ๆ = ไปแท็บรายชื่อพร้อมตัวกรอง / เปิดโปรไฟล์
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ArrowUpRight, ArrowRight, FileDown, AlertTriangle } from "lucide-react";
import { CountUp, useArmed, EASE } from "@/components/admin/motion";
import type { DrillStart } from "@/components/admin/customer-drill";
import { downloadExcel } from "@/lib/export";
import { Avatar } from "@/components/ui";
import { formatTHB, formatCompact } from "@/lib/money";

export type CustSegment = "new" | "returning" | "vip" | "lost";
export interface CustRow {
  id: string; name: string; phone: string | null; member_code: string | null;
  points: number; store_credit: number; tier: string | null;
  orders: number; spend: number; last: string | null; recencyDays: number | null; segment: CustSegment;
}
type L3 = (th: string, en: string, zh: string) => string;

const SEG_META: Record<CustSegment, { th: string; en: string; zh: string; color: string }> = {
  new: { th: "ลูกค้าใหม่", en: "New", zh: "新客户", color: "#22B8A7" },
  returning: { th: "ซื้อซ้ำ", en: "Returning", zh: "回头客", color: "#3B82F6" },
  vip: { th: "VIP", en: "VIP", zh: "VIP", color: "rgb(var(--c-brand))" },
  lost: { th: "หายไป", en: "Lost", zh: "流失", color: "#94A3B8" },
};

/** ภาพรวมลูกค้า (pos_crm_overview — ฐานเดียวกับวิเคราะห์ CRM/เจาะข้อมูล) */
type Row = { id: string; name: string; orders: number; spend: number; recency: number | null; segment: CustSegment };
type PeriodV = { new: number; active: number; returning: number; spend: number; bills: number; linked: number };
export type CustOverview = {
  days: number; total: number; buyers: number; repeat: number; spend: number; avg_orders: number; points: number; credit: number; top20_share: number | null;
  segments: Record<string, number> | null; recency: number[]; spend_bands: { n: number; sum: number }[];
  top: Row[]; at_risk: Row[]; period: { cur: PeriodV; prev: PeriodV }; fresh: { lark: string | null; pos: string | null };
};
/** @deprecated เดิมใช้ pos_customer_summary — คงชนิดไว้ให้ที่อื่นที่ import */
export type CustSummary = CustOverview;

export function CustomerDashboard({
  L, brandId, branchId, days, onDays, onDrill, onOpen, onFollowups,
}: {
  L: L3; brandId?: string | null; branchId?: string | null; days: number; onDays: (d: number) => void;
  onDrill: (s: DrillStart) => void; onOpen: (id: string) => void; onFollowups: () => void;
}) {
  const [summary, setSummary] = useState<CustOverview | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    let alive = true; setSummary(null); setErr("");
    const p = new URLSearchParams({ overview: "1", days: String(days) }); if (brandId) p.set("brand_id", brandId); if (branchId) p.set("branch_id", branchId);
    void fetch(`/api/admin/customers?${p}`).then(async (r) => { const j = await r.json(); if (!alive) return; if (r.ok) setSummary(j.overview); else setErr(j.error ?? "โหลดไม่สำเร็จ"); }).catch(() => alive && setErr("โหลดไม่สำเร็จ"));
    return () => { alive = false; };
  }, [brandId, branchId, days]);
  const [tasks, setTasks] = useState<{ open: number; overdue: number; today: number } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/tasks?status=open").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!alive || !j) return;
      const t = (j.tasks ?? []) as { status: string; due_date: string | null }[];
      const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
      setTasks({ open: t.length, overdue: t.filter((x) => x.due_date && x.due_date < today).length, today: t.filter((x) => x.due_date === today).length });
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const loading = !summary;
  const recLabels = [L("≤ 30 วัน", "≤ 30 d", "≤30天"), L("31–90 วัน", "31–90 d", "31–90天"), L("91–180 วัน", "91–180 d", "91–180天"), L("181–365 วัน", "181–365 d", "181–365天"), L("เกิน 1 ปี", "> 1 yr", ">1年")];
  const bandLabels = ["< ฿1k", "฿1k–5k", "฿5k–20k", "฿20k–50k", "฿50k+"];
  const d = useMemo(() => {
    const S = summary;
    if (!S) return null;
    const asRow = (r: Row) => ({ ...r, recencyDays: r.recency });
    return {
      total: S.total, buyers: S.buyers, repeatRate: S.buyers ? S.repeat / S.buyers : 0,
      avgSpend: S.buyers ? Number(S.spend) / S.buyers : 0, avgOrders: Number(S.avg_orders), points: Number(S.points), credit: Number(S.credit),
      seg: (Object.keys(SEG_META) as CustSegment[]).map((k) => ({ k, n: S.segments?.[k] ?? 0 })),
      recency: recLabels.map((label, i) => ({ label, n: Number(S.recency?.[i] ?? 0) })),
      spendBands: bandLabels.map((label, i) => ({ label, n: Number(S.spend_bands?.[i]?.n ?? 0), sum: Number(S.spend_bands?.[i]?.sum ?? 0) })),
      top: (S.top ?? []).map(asRow), atRisk: (S.at_risk ?? []).map(asRow), top20Share: Number(S.top20_share ?? 0), spend: Number(S.spend),
    };
  }, [summary]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <div className="rounded-[22px] border border-line/70 bg-surface p-6 text-sm text-danger">{err}</div>;
  if (loading || !d || !summary) return <div className="grid grid-cols-12 gap-4">{[12, 5, 7, 7, 5].map((c, i) => <div key={i} className="h-44 rounded-[22px] bg-surface2/60 animate-pulse" style={{ gridColumn: `span ${c} / span ${c}` }} />)}</div>;

  const segTotal = Math.max(1, d.seg.reduce((s, x) => s + x.n, 0));
  const recBuy = d.recency.slice(0, 5); const recTotal = Math.max(1, recBuy.reduce((s, b) => s + b.n, 0));
  const active = (recBuy[0].n + recBuy[1].n) / recTotal;
  const bandN = Math.max(1, d.spendBands.reduce((s, b) => s + b.n, 0)), bandS = Math.max(1, d.spendBands.reduce((s, b) => s + b.sum, 0));
  const topMax = Math.max(1, ...d.top.map((r) => r.spend));
  const pairMax = Math.max(0.01, ...d.spendBands.flatMap((b) => [b.n / bandN, b.sum / bandS]));
  const thb0 = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

  const P = summary.period, nd = summary.days;
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const lag = (x: string | null) => (x ? Math.round((+new Date(today) - +new Date(x)) / 86400_000) : null);
  const larkLag = lag(summary.fresh.lark), posLag = lag(summary.fresh.pos);
  const capCur = P.cur.bills ? (P.cur.linked / P.cur.bills) * 100 : 0, capPrev = P.prev.bills ? (P.prev.linked / P.prev.bills) * 100 : 0;
  const per = (t: string) => L(`${t} (${nd} วัน)`, `${t} (${nd}d)`, `${t} (${nd}天)`);
  const exportXls = () => downloadExcel(`customers-overview.xls`, [{ key: "k", label: L("หัวข้อ", "Metric", "指标") }, { key: "v", label: L("ค่า", "Value", "值") }, { key: "p", label: L("ช่วงก่อนหน้า", "Previous", "上期") }], [
    { k: L("ลูกค้าทั้งหมด", "Customers", "客户"), v: d.total, p: "" }, { k: L("ซื้อแล้ว", "Buyers", "已购"), v: d.buyers, p: "" },
    { k: L("อัตราซื้อซ้ำ %", "Repeat %", "复购%"), v: +(d.repeatRate * 100).toFixed(1), p: "" }, { k: L("ยอดเฉลี่ย/คน", "Avg spend", "人均"), v: Math.round(d.avgSpend), p: "" },
    { k: L("ยอดรวมลูกค้า", "Customer spend", "总消费"), v: Math.round(d.spend), p: "" },
    { k: per(L("ลูกค้าใหม่", "New customers", "新客")), v: P.cur.new, p: P.prev.new }, { k: per(L("ลูกค้าที่ซื้อ", "Active customers", "活跃")), v: P.cur.active, p: P.prev.active },
    { k: per(L("ลูกค้าเก่ากลับมาซื้อ", "Returning", "回购")), v: P.cur.returning, p: P.prev.returning }, { k: per(L("ยอดจากลูกค้าที่รู้ตัว", "Spend (known)", "已知客户消费")), v: Math.round(P.cur.spend), p: Math.round(P.prev.spend) },
    { k: per(L("อัตราเก็บข้อมูลลูกค้า %", "Capture %", "采集率%")), v: +capCur.toFixed(1), p: +capPrev.toFixed(1) },
    ...d.seg.map((x) => ({ k: `${L("กลุ่ม", "Segment", "分组")}: ${L(SEG_META[x.k].th, SEG_META[x.k].en, SEG_META[x.k].zh)}`, v: x.n, p: "" })),
    ...d.recency.map((x) => ({ k: `${L("ซื้อล่าสุด", "Last purchase", "最近")}: ${x.label}`, v: x.n, p: "" })),
    ...d.spendBands.map((x) => ({ k: `${L("ระดับยอด", "Spend band", "消费段")}: ${x.label}`, v: x.n, p: Math.round(x.sum) })),
  ], L("ภาพรวมลูกค้า", "Customer overview", "客户概览"));

  return (
    <div className="space-y-4">
      {/* ── แถบบน: ช่วงเวลาเทียบ · ความสดข้อมูล · Excel ── */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl bg-surface2 p-0.5 text-[12.5px]">
          {[30, 90, 365].map((x) => <button key={x} onClick={() => onDays(x)} className={`h-8 px-3 rounded-[10px] transition ${nd === x ? "bg-surface shadow-sm font-medium" : "text-muted hover:text-ink"}`}>{x === 365 ? L("1 ปี", "1 yr", "1年") : L(`${x} วัน`, `${x}d`, `${x}天`)}</button>)}
        </div>
        <span className="text-[11.5px] text-muted">{L("เทียบกับช่วงก่อนหน้ายาวเท่ากัน", "vs previous period of equal length", "对比上一同长周期")}</span>
        <span className="flex-1" />
        <span title={L("ข้อมูลบิลล่าสุดที่ใช้คำนวณหน้านี้ (คำนวณใหม่ทุกครั้งที่เปิด)", "Latest bill dates used", "")} className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1.5 text-[11.5px] ${larkLag !== null && larkLag > 2 ? "border-[rgb(var(--chart-2))]/40 bg-[rgb(var(--chart-2))]/10" : "border-line bg-surface"}`}>
          {larkLag !== null && larkLag > 2 ? <AlertTriangle size={12} className="text-[rgb(var(--chart-2))]" /> : <span className="h-1.5 w-1.5 rounded-full bg-ok" />}
          {L("ข้อมูลถึง", "Data thru", "数据至")} Lark {thDate(summary.fresh.lark)} · POS {thDate(summary.fresh.pos)}
        </span>
        <button onClick={exportXls} className="h-8 px-3 rounded-lg border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5"><FileDown size={13} />Excel</button>
      </div>
      {larkLag !== null && larkLag > 2 ? <p className="text-[11.5px] text-[rgb(var(--chart-2))] -mt-2">{L(`ยอด Lark มาถึง ${thDate(summary.fresh.lark)} (ขาด ${larkLag} วัน) — ตัวเลขช่วงล่าสุดยังไม่ครบ`, `Lark data only through ${thDate(summary.fresh.lark)}`, "")}</p> : null}

      {/* ── 0) ช่วงนี้ vs ช่วงก่อน ── */}
      <section className="page-enter grid grid-cols-2 md:grid-cols-5 gap-px rounded-[22px] overflow-hidden border border-line/70 bg-line/60">
        <PeriodTile label={L("ลูกค้าใหม่", "New customers", "新客户")} cur={P.cur.new} prev={P.prev.new} onClick={() => onDrill({ title: per(L("ลูกค้าใหม่", "New customers", "新客户")), f: { new_days: String(nd) }, by: "branch", task: L("ขอบคุณลูกค้าใหม่ + แนะนำอุปกรณ์เสริม", "Welcome new customers", "") })} L={L} />
        <PeriodTile label={L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")} cur={P.cur.active} prev={P.prev.active} delay={60} onClick={() => onDrill({ title: per(L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")), f: { active_days: String(nd) }, by: "seg4" })} L={L} />
        <PeriodTile label={L("ลูกค้าเก่ากลับมาซื้อ", "Returning customers", "老客回购")} cur={P.cur.returning} prev={P.prev.returning} delay={120} onClick={() => onDrill({ title: per(L("ลูกค้าเก่ากลับมาซื้อ", "Returning customers", "老客回购")), f: { returning_days: String(nd) }, by: "brand" })} L={L} />
        <PeriodTile label={L("ยอดจากลูกค้าที่รู้ตัว", "Spend from known customers", "已知客户消费")} cur={P.cur.spend} prev={P.prev.spend} money delay={180} onClick={() => onDrill({ title: per(L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")), f: { active_days: String(nd) }, by: "brand" })} L={L} />
        <PeriodTile label={L("บิลที่รู้ว่าใครซื้อ", "Bills with known customer", "可识别客户的单")} cur={capCur} prev={capPrev} pct delay={240} onClick={() => onDrill({ title: per(L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")), f: { active_days: String(nd) }, by: "branch" })} L={L} />
      </section>

      {/* ── 1) ตัวเลขหลัก (แถบเดียว) ── */}
      <section className="page-enter rounded-[22px] border border-line/70 bg-surface">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-line/60 lg:divide-x [&>*]:p-5">
          <Metric onClick={() => onDrill({ title: L("ลูกค้าที่ซื้อแล้วทั้งหมด", "All buyers", "全部已购客户"), f: {}, by: "rfm" })} label={L("ลูกค้าทั้งหมด", "Customers", "客户总数")} value={d.total} sub={L(`ซื้อแล้ว ${d.buyers.toLocaleString("th-TH")} คน`, `${d.buyers.toLocaleString()} purchased`, `已购 ${d.buyers}`)} />
          <Metric onClick={() => onDrill({ title: L("ลูกค้าที่ซื้อซ้ำ", "Repeat customers", "复购客户"), f: { repeat: "1" }, by: "bills_band" })} label={L("อัตราซื้อซ้ำ", "Repeat rate", "复购率")} value={d.repeatRate * 100} fmt={(n) => `${n.toFixed(1)}%`} delay={80} sub={L(`เฉลี่ย ${d.avgOrders.toFixed(2)} บิล/คน`, `${d.avgOrders.toFixed(2)} bills/customer`, `人均 ${d.avgOrders.toFixed(2)} 单`)} />
          <Metric onClick={() => onDrill({ title: L("ลูกค้าตามระดับยอดสะสม", "Customers by spend band", "按消费段"), f: {}, by: "spend_band" })} label={L("ยอดซื้อเฉลี่ย/คน", "Avg spend / customer", "人均消费")} value={d.avgSpend} fmt={thb0} delay={160} sub={L("ตลอดอายุลูกค้า", "Lifetime", "终身")} />
          <Metric onClick={() => onDrill({ title: L("ยอดซื้อของลูกค้า แยกแบรนด์", "Customer spend by brand", "按品牌"), f: {}, by: "brand" })} label={L("ยอดซื้อรวมของลูกค้า", "Total customer spend", "客户总消费")} value={d.spend} fmt={(n) => `฿${formatCompact(n)}`} delay={240}
            sub={d.points || d.credit ? L(`แต้มค้าง ${formatCompact(d.points)} · เครดิต ${formatTHB(d.credit)}`, `Points ${formatCompact(d.points)} · credit ${formatTHB(d.credit)}`, "") : L("ทุกช่องทาง POS + Lark", "All channels", "全渠道")} />
        </div>
        <Concentration share={d.top20Share} L={L} onClick={() => onDrill({ title: L("ลูกค้ายอดสะสม ฿50k ขึ้นไป", "Customers ฿50k+", "累计5万以上"), f: { spend_band: "4" }, by: "brand" })} />
      </section>

      <div className="grid grid-cols-12 gap-4">
        {/* ── 2) กลุ่มลูกค้า (โดนัท) ── */}
        <Panel className="col-span-12 lg:col-span-5" title={L("กลุ่มลูกค้า", "Segments", "客户分组")} hint={L("กดเพื่อดูรายชื่อ", "Click to view list", "点击查看")} delay={60}>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <Donut onPick={(k) => onDrill({ title: L(SEG_META[k as CustSegment].th, SEG_META[k as CustSegment].en, SEG_META[k as CustSegment].zh), f: { seg4: k }, by: "brand" })} parts={d.seg.map((s) => ({ key: s.k, n: s.n, color: SEG_META[s.k].color }))} total={segTotal} center={d.buyers} label={L("คนที่ซื้อแล้ว", "buyers", "已购")} />
            <div className="flex-1 w-full space-y-0.5">
              {d.seg.map((s) => (
                <button key={s.k} onClick={() => onDrill({ title: L(SEG_META[s.k].th, SEG_META[s.k].en, SEG_META[s.k].zh), f: { seg4: s.k }, by: "brand" })} className="group w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-surface2/70 transition-colors text-left">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ background: SEG_META[s.k].color }} />
                  <span className="text-[13px] flex-1">{L(SEG_META[s.k].th, SEG_META[s.k].en, SEG_META[s.k].zh)}</span>
                  <span className="text-[13px] font-semibold tnum"><CountUp value={s.n} /></span>
                  <span className="text-[11px] text-muted tnum w-9 text-right">{Math.round((s.n / segTotal) * 100)}%</span>
                  <ArrowRight size={12} className="text-muted opacity-0 -translate-x-1 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-0" />
                </button>
              ))}
            </div>
          </div>
        </Panel>

        {/* ── 3) ซื้อล่าสุดเมื่อไร ── */}
        <Panel className="col-span-12 lg:col-span-7" title={L("ลูกค้ายังเคลื่อนไหวอยู่ไหม", "Are customers still active?", "客户活跃度")} hint={L("นับจากวันที่ซื้อล่าสุด", "By last purchase", "按最近购买")} delay={120}>
          <p className="text-[13px] text-muted">{L("ซื้อภายใน 90 วัน", "Bought within 90 days", "90天内购买")} <span className="text-ink font-semibold text-xl tnum ml-1"><CountUp value={active * 100} format={(n) => `${n.toFixed(0)}%`} /></span> <span className="text-[11px]">{L("ของลูกค้าที่ซื้อแล้ว", "of buyers", "的已购客户")}</span></p>
          <div className="mt-4 space-y-2.5">
            {recBuy.map((b, i) => <HBar key={b.label} onClick={() => onDrill({ title: L(`ซื้อล่าสุด ${b.label}`, `Last purchase ${b.label}`, `最近购买 ${b.label}`), f: { rec_band: String(i) }, by: "rfm" })} label={b.label} n={b.n} max={Math.max(...recBuy.map((x) => x.n), 1)} pct={b.n / recTotal} tone={i < 2 ? "rgb(var(--c-brand))" : i === 2 ? "rgb(var(--c-brand) / .55)" : "rgb(var(--c-muted) / .35)"} delay={150 + i * 70} />)}
          </div>
        </Panel>

        {/* ── 4) ระดับยอดซื้อสะสม: คน vs ยอด ── */}
        <Panel className="col-span-12 lg:col-span-7" title={L("ใครสร้างยอดขาย", "Who drives revenue", "谁贡献营收")} hint={L("สัดส่วนคน เทียบสัดส่วนยอด ตามยอดซื้อสะสม", "Share of people vs share of spend", "人数占比 vs 消费占比")} delay={180}>
          <div className="grid grid-cols-5 gap-3 items-end h-44 mt-1">
            {d.spendBands.map((b, i) => <PairBar key={b.label} onClick={() => onDrill({ title: L(`ยอดสะสม ${b.label}`, `Spend ${b.label}`, `累计 ${b.label}`), f: { spend_band: String(i) }, by: "brand" })} max={pairMax} people={b.n / bandN} spend={b.sum / bandS} n={b.n} sum={b.sum} delay={200 + i * 80} L={L} />)}
          </div>
          <div className="grid grid-cols-5 gap-3 mt-2">{d.spendBands.map((b) => <span key={b.label} className="text-center text-[10.5px] text-muted">{b.label}</span>)}</div>
          <div className="flex gap-4 mt-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-line" />{L("% คน", "% people", "人数%")}</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-brand" />{L("% ยอดซื้อ", "% spend", "消费%")}</span>
          </div>
        </Panel>

        {/* ── 5) งานติดตาม + เสี่ยงหาย ── */}
        <div className="col-span-12 lg:col-span-5 space-y-4">
          <button onClick={onFollowups} className="page-enter group w-full text-left rounded-[22px] border border-line/70 bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card" style={{ animationDelay: "240ms" }}>
            <div className="flex items-center justify-between">
              <p className="text-[12px] text-muted flex items-center gap-1.5"><CalendarClock size={13} />{L("งานติดตามลูกค้าที่ค้างอยู่", "Open follow-ups", "待办跟进")}</p>
              <ArrowUpRight size={15} className="text-muted transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <div className="flex items-end gap-6 mt-2">
              <p className="text-[34px] leading-none font-semibold tnum">{tasks ? <CountUp value={tasks.open} /> : "—"}</p>
              {tasks ? (
                <div className="flex gap-5 text-[12px] pb-0.5">
                  <span><span className="text-muted">{L("วันนี้", "Today", "今天")}</span> <b className="tnum">{tasks.today}</b></span>
                  <span className={tasks.overdue ? "text-danger" : ""}><span className={tasks.overdue ? "" : "text-muted"}>{L("เกินกำหนด", "Overdue", "逾期")}</span> <b className="tnum">{tasks.overdue}</b></span>
                </div>
              ) : null}
            </div>
          </button>

          <Panel title={L("ลูกค้าประจำที่เริ่มห่างหาย", "Regulars going quiet", "流失风险")} hint={L("เคยซื้อซ้ำ/VIP ไม่กลับมา 60–180 วัน", "Repeat/VIP, 60–180 days inactive", "60–180天未回购")} delay={300}
            action={<button onClick={() => onDrill({ title: L("ลูกค้าประจำที่เริ่มห่างหาย", "Regulars going quiet", "流失风险"), f: { at_risk: "1" }, by: "brand", task: L("โทรดูแลลูกค้าประจำที่เริ่มห่าง", "Call regulars going quiet", "") })} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-0.5">{L("ดูทั้งหมด", "View all", "查看全部")}<ArrowRight size={12} /></button>}>
            {d.atRisk.length ? (
              <ul className="-mx-1">
                {d.atRisk.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => onOpen(r.id)} className="group w-full flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-surface2/70 transition-colors text-left">
                      <Avatar name={r.name} size={26} />
                      <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{r.name}</span><span className="block text-[10.5px] text-muted tnum">{r.orders} {L("บิล", "bills", "单")} · {thb0(r.spend)}</span></span>
                      <span className="text-[11px] text-warn tnum">{r.recencyDays} {L("วัน", "d", "天")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-muted py-3">{L("ยังไม่มีลูกค้าในกลุ่มนี้", "None right now", "暂无")}</p>}
          </Panel>
        </div>

        {/* ── 6) ลูกค้ายอดซื้อสูงสุด ── */}
        <Panel className="col-span-12" title={L("ลูกค้ายอดซื้อสูงสุด", "Top customers", "高价值客户")} delay={340}
          action={<button onClick={() => onDrill({ title: L("ลูกค้ายอดสะสม ฿50k ขึ้นไป", "Customers ฿50k+", "累计5万以上"), f: { spend_band: "4" }, by: "brand" })} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-0.5">{L("ดูทั้งหมด", "View all", "查看全部")}<ArrowRight size={12} /></button>}>
          {d.top.length ? (
            <ol className="grid md:grid-cols-2 gap-x-8">
              {d.top.map((r, i) => (
                <li key={r.id} className="border-b border-line/50 last:border-0 md:[&:nth-last-child(2)]:border-0">
                  <button onClick={() => onOpen(r.id)} className="group w-full flex items-center gap-3 py-2.5 text-left">
                    <span className="text-[11px] text-muted tnum w-5">{String(i + 1).padStart(2, "0")}</span>
                    <Avatar name={r.name} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2"><p className="text-[13px] font-medium truncate flex-1 group-hover:underline underline-offset-2">{r.name}</p><span className="text-[13px] font-semibold tnum">{thb0(r.spend)}</span></div>
                      <div className="flex items-center gap-2 mt-1">
                        <Grow pct={r.spend / topMax} delay={380 + i * 50} />
                        <span className="text-[10.5px] text-muted whitespace-nowrap tnum">{r.orders} {L("บิล", "bills", "单")} · {r.recencyDays === null ? "—" : L(`${r.recencyDays} วันก่อน`, `${r.recencyDays}d ago`, `${r.recencyDays}天前`)}</span>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ol>
          ) : <Empty L={L} />}
        </Panel>
      </div>
    </div>
  );
}

function Metric({ label, value, sub, fmt, delay = 0, onClick }: { label: string; value: number; sub: string; fmt?: (n: number) => string; delay?: number; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="group text-left min-w-0 border-line/60 [&:nth-child(-n+2)]:border-b lg:[&:nth-child(-n+2)]:border-b-0 hover:bg-surface2/50 transition-colors first:rounded-tl-[22px] lg:last:rounded-tr-[22px]">
      <p className="text-[12px] text-muted">{label}</p>
      <p className="text-[28px] font-semibold tracking-tight tnum mt-1.5 leading-none"><CountUp value={value} delay={delay} format={fmt} /></p>
      <p className="text-[11px] text-muted mt-2 truncate">{sub}</p>
    </button>
  );
}

function PeriodTile({ label, cur, prev, money, pct, delay = 0, onClick, L }: { label: string; cur: number; prev: number; money?: boolean; pct?: boolean; delay?: number; onClick: () => void; L: L3 }) {
  const fmt = (n: number) => (money ? `฿${formatCompact(n)}` : pct ? `${n.toFixed(1)}%` : Math.round(n).toLocaleString("th-TH"));
  const diff = pct ? cur - prev : prev ? ((cur - prev) / prev) * 100 : null;
  const up = diff !== null && diff >= 0;
  return (
    <button onClick={onClick} className="group bg-surface p-4 text-left hover:bg-surface2/50 transition-colors">
      <p className="text-[11.5px] text-muted flex items-center justify-between gap-1">{label}<ArrowUpRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" /></p>
      <p className="text-[22px] font-semibold tnum mt-1 leading-none"><CountUp value={cur} delay={delay} format={fmt} /></p>
      <p className="text-[11px] mt-1.5 tnum">
        {diff === null ? <span className="text-muted">—</span> : <span className={up ? "text-ok" : "text-danger"}>{up ? "▲" : "▼"} {Math.abs(diff).toFixed(1)}{pct ? L(" จุด", " pt", " 点") : "%"}</span>}
        <span className="text-muted"> · {L("ก่อนหน้า", "prev", "上期")} {fmt(prev)}</span>
      </p>
    </button>
  );
}

function thDate(x: string | null) {
  if (!x) return "—";
  const d = new Date(`${x}T00:00:00+07:00`);
  return `${d.getDate()} ${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][d.getMonth()]}`;
}

function Concentration({ share, L, onClick }: { share: number; L: L3; onClick: () => void }) {
  const on = useArmed(300);
  return (
    <div onClick={onClick} role="button" className="cursor-pointer hover:bg-surface2/40 rounded-b-[22px] transition-colors border-t border-line/60 px-5 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-[12px] text-muted">{L("ลูกค้า 20% แรก สร้างยอด", "Top 20% of customers drive", "前20%客户贡献")} <b className="text-ink tnum">{(share * 100).toFixed(0)}%</b> {L("ของยอดทั้งหมด", "of spend", "的消费")}</p>
      <div className="flex-1 min-w-[160px] h-1.5 rounded-full bg-surface2 overflow-hidden">
        <div className="h-full rounded-full bg-brand" style={{ width: on ? `${share * 100}%` : 0, transition: `width 1.2s ${EASE}` }} />
      </div>
    </div>
  );
}

function Panel({ title, hint, className = "", delay = 0, action, children }: { title: string; hint?: string; className?: string; delay?: number; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`page-enter rounded-[22px] border border-line/70 bg-surface p-5 min-w-0 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h3 className="text-[14px] font-semibold">{title}</h3>
        <span className="flex items-baseline gap-3">{hint ? <span className="text-[11px] text-muted text-right">{hint}</span> : null}{action}</span>
      </div>
      {children}
    </section>
  );
}

function Donut({ parts, total, center, label, onPick }: { parts: { key: string; n: number; color: string }[]; total: number; center: number; label: string; onPick: (k: string) => void }) {
  const on = useArmed(150); const r = 54, c = 2 * Math.PI * r, gap = 3;
  let acc = 0;
  return (
    <div className="relative h-[148px] w-[148px] shrink-0">
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
        <circle cx="70" cy="70" r={r} fill="none" strokeWidth="14" className="stroke-surface2" />
        {parts.filter((p) => p.n > 0).map((p, i) => {
          const len = (p.n / total) * c; const off = acc; acc += len;
          const vis = Math.max(0.5, len - gap);
          return <circle key={p.key} onClick={() => onPick(p.key)} className="cursor-pointer hover:opacity-80" cx="70" cy="70" r={r} fill="none" strokeWidth="14" strokeLinecap="butt" stroke={p.color}
            strokeDasharray={`${on ? vis : 0} ${c}`} strokeDashoffset={-off}
            style={{ transition: `stroke-dasharray 1s ${EASE} ${i * 120}ms` }} />;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><p className="text-[22px] font-semibold tnum leading-none"><CountUp value={center} /></p><p className="text-[10.5px] text-muted mt-1">{label}</p></div>
      </div>
    </div>
  );
}

function HBar({ label, n, max, pct, tone, delay, onClick }: { label: string; n: number; max: number; pct: number; tone: string; delay: number; onClick: () => void }) {
  const on = useArmed(delay);
  return (
    <button onClick={onClick} className="w-full grid grid-cols-[96px_minmax(0,1fr)_92px] items-center gap-3 text-[12px] rounded-lg -mx-1 px-1 py-0.5 hover:bg-surface2/70 transition-colors text-left">
      <span className="text-muted">{label}</span>
      <div className="h-2.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full" style={{ background: tone, width: on ? `${(n / max) * 100}%` : 0, transition: `width 1s ${EASE}` }} /></div>
      <span className="text-right tnum"><b className="font-semibold">{n.toLocaleString("th-TH")}</b> <span className="text-muted text-[10.5px]">{Math.round(pct * 100)}%</span></span>
    </button>
  );
}

function PairBar({ people, spend, n, sum, delay, L, max, onClick }: { onClick: () => void; max: number; people: number; spend: number; n: number; sum: number; delay: number; L: L3 }) {
  const on = useArmed(delay);
  const h = (v: number) => (on ? `${Math.max(2, (v / max) * 88)}%` : "0%");
  return (
    <div onClick={onClick} role="button" className="h-full flex items-end justify-center gap-1.5 cursor-pointer rounded-lg hover:bg-surface2/60 transition-colors" title={`${n.toLocaleString("th-TH")} ${L("คน", "people", "人")} · ฿${formatCompact(sum)}`}>
      <div className="w-1/2 max-w-[26px] h-full flex flex-col justify-end items-center">
        <span className="text-[10px] text-muted tnum mb-1">{Math.round(people * 100)}%</span>
        <div className="w-full rounded-t-md bg-line" style={{ height: h(people), transition: `height .9s ${EASE}` }} />
      </div>
      <div className="w-1/2 max-w-[26px] h-full flex flex-col justify-end items-center">
        <span className="text-[10px] font-semibold tnum mb-1">{Math.round(spend * 100)}%</span>
        <div className="w-full rounded-t-md bg-brand" style={{ height: h(spend), transition: `height .9s ${EASE} 120ms` }} />
      </div>
    </div>
  );
}

function Grow({ pct, delay }: { pct: number; delay: number }) {
  const on = useArmed(delay);
  return <div className="flex-1 h-1 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand/70" style={{ width: on ? `${pct * 100}%` : 0, transition: `width 1s ${EASE}` }} /></div>;
}

function Empty({ L }: { L: L3 }) {
  return <p className="text-xs text-muted text-center py-8">{L("ยังไม่มีข้อมูลการซื้อ", "No purchase data yet", "暂无购买数据")}</p>;
}
