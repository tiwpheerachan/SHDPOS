"use client";
// =====================================================================
// ลูกค้า → แท็บ "ภาพรวม" (แดชบอร์ด CRM)
//   สรุปลูกค้าทุกคนจากเซิร์ฟเวอร์ (pos_customer_summary — ตามแบรนด์/สาขาที่เลือกบนแถบบน) · ตัวเลขนับขึ้น/กราฟค่อย ๆ วาด
//   + สรุปงานติดตามจาก /api/admin/tasks · คลิกส่วนต่าง ๆ = ไปแท็บรายชื่อพร้อมตัวกรอง / เปิดโปรไฟล์
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ArrowUpRight, ArrowRight, FileDown, AlertTriangle } from "lucide-react";
import { CountUp, useArmed, EASE } from "@/components/admin/motion";
import { tip, HowToRead, type TipContent } from "@/components/admin/chart-tip";
import { adminSrc, type DrillStart, type CustSrc } from "@/components/admin/customer-drill";
import { downloadExcel } from "@/lib/export";
import { Avatar } from "@/components/ui";
import { formatTHB, formatCompact } from "@/lib/money";
import { tr } from "@/lib/i18n/tr";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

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
  L, brandId, branchId, days, onDays, onDrill, onOpen, onFollowups, src, preset, publicView, onData,
}: {
  L: L3; brandId?: string | null; branchId?: string | null; days: number; onDays: (d: number) => void;
  onDrill: (s: DrillStart) => void; onOpen?: (id: string) => void; onFollowups?: () => void;
  /** หน้าแชร์สาธารณะ: ที่มาข้อมูล / ข้อมูลภาพนิ่ง / ซ่อนส่วนที่มีข้อมูลส่วนตัว */ src?: CustSrc; preset?: CustOverview | null; publicView?: boolean; onData?: (d: CustOverview) => void;
}) {
  const [summary, setSummary] = useState<CustOverview | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    if (preset) { setSummary(preset); return; }
    let alive = true; setSummary(null); setErr("");
    void fetch((src ?? adminSrc(brandId, branchId))("overview", { days: String(days) })).then(async (r) => { const j = await r.json(); if (!alive) return; if (r.ok) { setSummary(j.overview); onData?.(j.overview); } else setErr(j.error ?? L("โหลดไม่สำเร็จ", "Failed to load", "加载失败")); }).catch(() => alive && setErr(L("โหลดไม่สำเร็จ", "Failed to load", "加载失败")));
    return () => { alive = false; };
  }, [brandId, branchId, days, preset, src]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tasks, setTasks] = useState<{ open: number; overdue: number; today: number } | null>(null);
  useEffect(() => {
    if (publicView) return;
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
  const SEG_DEF: Record<CustSegment, string> = {
    new: L("ซื้อ 1 บิล และยังซื้อภายใน 180 วัน", "1 bill, bought within 180 days", "1单且180天内"),
    returning: L("ซื้อ 2–4 บิล ยอดสะสมต่ำกว่า ฿50k และยังซื้อภายใน 180 วัน", "2–4 bills, < ฿50k, active ≤180d", "2–4单，累计 < ฿50k，180天内有购买"),
    vip: L("ยอดสะสม ≥ ฿50,000 หรือ ≥ 5 บิล และยังซื้อภายใน 180 วัน", "≥ ฿50k or ≥ 5 bills, active ≤180d", "累计 ≥ ฿50k 或 ≥ 5单，180天内有购买"),
    lost: L("ไม่ได้ซื้อเกิน 180 วัน (ไม่ว่าเคยซื้อเท่าไร)", "No purchase for 180+ days", "超过180天未购"),
  };
  const segTip = (k: string): TipContent => { const x = d.seg.find((z) => z.k === k)!; const M = SEG_META[k as CustSegment];
    return { title: L(M.th, M.en, M.zh), color: M.color, rows: [{ label: L("จำนวนลูกค้า", "Customers", "客户"), value: x.n.toLocaleString("th-TH"), strong: true }, { label: L("สัดส่วน", "Share", "占比"), value: `${((x.n / segTotal) * 100).toFixed(1)}%` }], note: SEG_DEF[k as CustSegment], action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") }; };
  const LIFE_DEF = [
    L("ซื้อภายใน 30 วัน — ช่วงทองขอบคุณ/แนะนำอุปกรณ์เสริม", "Bought ≤30 days — thank & cross-sell", "30 天内购买 — 黄金期：致谢/推荐配件"),
    L("ซื้อ 31–90 วันก่อน — ยังจำแบรนด์ได้ ชวนซื้อครั้งที่ 2", "31–90 days — nudge 2nd purchase", "31–90 天前购买 — 仍记得品牌，促成第 2 次购买"),
    L("ซื้อ 91–180 วันก่อน — เริ่มห่าง ควรส่งข้อเสนอ", "91–180 days — send an offer", "91–180 天前购买 — 开始流失，应发送优惠"),
    L("ซื้อ 181–365 วันก่อน — ใกล้หาย ควรโทร/ข้อเสนอพิเศษ", "181–365 days — call / special offer", "181–365 天前购买 — 即将流失，应致电/特别优惠"),
    L("ไม่ได้ซื้อเกิน 1 ปี — แคมเปญวงกว้างต้นทุนต่ำ", "Over 1 year — low-cost broad campaign", "超过 1 年未购买 — 低成本广泛活动"),
  ];
  const lifeTip = (i: number): TipContent => ({ title: `${L(LIFE[i].th, LIFE[i].en, LIFE[i].zh)} · ${recBuy[i].label}`, color: LIFE[i].color,
    rows: [{ label: L("จำนวนลูกค้า", "Customers", "客户"), value: recBuy[i].n.toLocaleString("th-TH"), strong: true }, { label: L("สัดส่วน", "Share", "占比"), value: `${((recBuy[i].n / recTotal) * 100).toFixed(1)}%` }],
    note: LIFE_DEF[i], action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") });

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
        <span title={L("ข้อมูลบิลล่าสุดที่ใช้คำนวณหน้านี้ (คำนวณใหม่ทุกครั้งที่เปิด)", "Latest bill dates used", "本页计算所用的最新单据日期（每次打开重新计算）")} className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1.5 text-[11.5px] ${larkLag !== null && larkLag > 2 ? "border-[rgb(var(--chart-2))]/40 bg-[rgb(var(--chart-2))]/10" : "border-line bg-surface"}`}>
          {larkLag !== null && larkLag > 2 ? <AlertTriangle size={12} className="text-[rgb(var(--chart-2))]" /> : <span className="h-1.5 w-1.5 rounded-full bg-ok" />}
          {L("ข้อมูลถึง", "Data thru", "数据至")} Lark {thDate(summary.fresh.lark)} · POS {thDate(summary.fresh.pos)}
        </span>
        <button onClick={exportXls} className="h-8 px-3 rounded-lg border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5"><FileDown size={13} />Excel</button>
        <OpenInSheetButton size="xs" from={exportXls} title={L("ภาพรวมลูกค้า", "Customer overview", "客户概览")} />
      </div>
      {larkLag !== null && larkLag > 2 ? <p className="text-[11.5px] text-[rgb(var(--chart-2))] -mt-2">{L(`ยอด Lark มาถึง ${thDate(summary.fresh.lark)} (ขาด ${larkLag} วัน) — ตัวเลขช่วงล่าสุดยังไม่ครบ`, `Lark data only through ${thDate(summary.fresh.lark)}`, `Lark 数据只到 ${thDate(summary.fresh.lark)}（缺 ${larkLag} 天）— 最近数字尚不完整`)}</p> : null}

      {/* ── 0) ช่วงนี้ vs ช่วงก่อน ── */}
      <section className="page-enter grid grid-cols-2 md:grid-cols-5 gap-px rounded-[22px] overflow-hidden border border-line/70 bg-line/60">
        <PeriodTile def={L(`ลูกค้าที่ซื้อครั้งแรกใน ${nd} วันล่าสุด เทียบกับ ${nd} วันก่อนหน้านั้น`, `First purchase in the last ${nd} days vs the ${nd} days before`, `近 ${nd} 天首次购买的客户，对比再前 ${nd} 天`)} label={L("ลูกค้าใหม่", "New customers", "新客户")} cur={P.cur.new} prev={P.prev.new} onClick={() => onDrill({ title: per(L("ลูกค้าใหม่", "New customers", "新客户")), f: { new_days: String(nd) }, by: "branch", task: L("ขอบคุณลูกค้าใหม่ + แนะนำอุปกรณ์เสริม", "Welcome new customers", "感谢新客户 + 推荐配件") })} L={L} />
        <PeriodTile def={L(`ลูกค้า (ที่รู้ตัวตน) ที่มีบิลใน ${nd} วันล่าสุด ทั้งใหม่และเก่า`, `Known customers with a bill in the last ${nd} days`, `近 ${nd} 天有单据的已知客户（新老都含）`)} label={L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")} cur={P.cur.active} prev={P.prev.active} delay={60} onClick={() => onDrill({ title: per(L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")), f: { active_days: String(nd) }, by: "seg4" })} L={L} />
        <PeriodTile def={L(`เคยซื้อก่อนช่วงนี้ และกลับมาซื้ออีกใน ${nd} วันล่าสุด — ตัวชี้วัดความภักดี`, `Bought before and came back in the last ${nd} days`, `此前购买过，并在近 ${nd} 天再次购买 — 忠诚度指标`)} label={L("ลูกค้าเก่ากลับมาซื้อ", "Returning customers", "老客回购")} cur={P.cur.returning} prev={P.prev.returning} delay={120} onClick={() => onDrill({ title: per(L("ลูกค้าเก่ากลับมาซื้อ", "Returning customers", "老客回购")), f: { returning_days: String(nd) }, by: "brand" })} L={L} />
        <PeriodTile def={L("ยอดบิลที่รู้ว่าลูกค้าคือใคร (มีเบอร์/อีเมล) — ไม่รวมบิลที่ไม่ได้เก็บข้อมูลลูกค้า", "Spend on bills with an identified customer", "已识别客户（有电话/邮箱）的单据金额 — 不含未采集客户信息的单据")} label={L("ยอดจากลูกค้าที่รู้ตัว", "Spend from known customers", "已知客户消费")} cur={P.cur.spend} prev={P.prev.spend} money delay={180} onClick={() => onDrill({ title: per(L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")), f: { active_days: String(nd) }, by: "brand" })} L={L} />
        <PeriodTile def={L("% ของบิลทั้งหมดที่เก็บเบอร์/อีเมลลูกค้าได้ — ยิ่งสูง ยิ่งติดตามลูกค้าได้ (เป้า ≥ 70%)", "% of bills with customer contact (target ≥70%)", "留有客户电话/邮箱的单据占比 — 越高越便于跟进（目标 ≥70%）")} label={L("บิลที่รู้ว่าใครซื้อ", "Bills with known customer", "可识别客户的单")} cur={capCur} prev={capPrev} pct delay={240} onClick={() => onDrill({ title: per(L("ลูกค้าที่ซื้อ", "Customers who bought", "购买客户")), f: { active_days: String(nd) }, by: "branch" })} L={L} />
      </section>

      {/* ── 1) ตัวเลขหลัก (แถบเดียว) ── */}
      <section className="page-enter rounded-[22px] border border-line/70 bg-surface">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-line/60 lg:divide-x [&>*]:p-5">
          <Metric onClick={() => onDrill({ title: L("ลูกค้าที่ซื้อแล้วทั้งหมด", "All buyers", "全部已购客户"), f: {}, by: "rfm" })} t={{ title: L("ลูกค้าทั้งหมด", "Customers", "客户总数"), rows: [{ label: L("ในฐานข้อมูล", "In database", "数据库"), value: d.total.toLocaleString("th-TH"), strong: true }, { label: L("ซื้อแล้ว", "Purchased", "已购"), value: d.buyers.toLocaleString("th-TH") }], note: L("รวมลูกค้า POS + Lark (จับคู่ด้วยเบอร์/อีเมล/ชื่อ) · กดดูแยกกลุ่ม RFM", "POS + Lark customers", "POS + Lark 客户（按电话/邮箱/姓名匹配）· 点击查看 RFM 分组"), action: L("ดูแยกกลุ่ม", "View breakdown", "查看分组") }} label={L("ลูกค้าทั้งหมด", "Customers", "客户总数")} value={d.total} sub={L(`ซื้อแล้ว ${d.buyers.toLocaleString("th-TH")} คน`, `${d.buyers.toLocaleString()} purchased`, `已购 ${d.buyers}`)} />
          <Metric onClick={() => onDrill({ title: L("ลูกค้าที่ซื้อซ้ำ", "Repeat customers", "复购客户"), f: { repeat: "1" }, by: "bills_band" })} t={{ title: L("อัตราซื้อซ้ำ", "Repeat rate", "复购率"), rows: [{ label: L("ซื้อ ≥ 2 บิล", "≥ 2 bills", "≥2单"), value: `${Math.round(d.repeatRate * d.buyers).toLocaleString("th-TH")} ${L("คน", "people", "人")}`, strong: true }, { label: L("บิลเฉลี่ย/คน", "Bills/customer", "人均单"), value: d.avgOrders.toFixed(2) }], note: L("% ของลูกค้าที่ซื้อแล้ว ที่กลับมาซื้อตั้งแต่ 2 บิลขึ้นไป", "% of buyers with 2+ bills", "已购客户中购买 2 单以上的比例"), action: L("ดูลูกค้าซื้อซ้ำ", "View repeat customers", "查看回购客户") }} label={L("อัตราซื้อซ้ำ", "Repeat rate", "复购率")} value={d.repeatRate * 100} fmt={(n) => `${n.toFixed(1)}%`} delay={80} sub={L(`เฉลี่ย ${d.avgOrders.toFixed(2)} บิล/คน`, `${d.avgOrders.toFixed(2)} bills/customer`, `人均 ${d.avgOrders.toFixed(2)} 单`)} />
          <Metric onClick={() => onDrill({ title: L("ลูกค้าตามระดับยอดสะสม", "Customers by spend band", "按消费段"), f: {}, by: "spend_band" })} t={{ title: L("ยอดซื้อเฉลี่ย/คน", "Avg spend / customer", "人均消费"), rows: [{ label: L("เฉลี่ย", "Average", "平均"), value: thb0(d.avgSpend), strong: true }], note: L("ยอดซื้อสะสมทั้งหมด ÷ จำนวนลูกค้าที่ซื้อแล้ว (ตลอดอายุลูกค้า) · กดดูแยกตามระดับยอด", "Lifetime spend ÷ buyers", "累计消费 ÷ 已购客户数（终身）· 点击按消费段查看"), action: L("ดูแยกระดับยอด", "By spend band", "按消费段") }} label={L("ยอดซื้อเฉลี่ย/คน", "Avg spend / customer", "人均消费")} value={d.avgSpend} fmt={thb0} delay={160} sub={L("ตลอดอายุลูกค้า", "Lifetime", "终身")} />
          <Metric onClick={() => onDrill({ title: L("ยอดซื้อของลูกค้า แยกแบรนด์", "Customer spend by brand", "按品牌"), f: {}, by: "brand" })} t={{ title: L("ยอดซื้อรวมของลูกค้า", "Total customer spend", "客户总消费"), rows: [{ label: L("รวม", "Total", "合计"), value: thb0(d.spend), strong: true }], note: L("ยอดบิลทั้งหมดของลูกค้าที่รู้ตัวตน ทุกช่องทาง POS + Lark (ไม่รวมบิลคืน) · กดดูแยกแบรนด์", "All identified-customer bills", "所有已识别客户的单据，POS + Lark 全渠道（不含退货）· 点击按品牌查看"), action: L("ดูแยกแบรนด์", "By brand", "按品牌") }} label={L("ยอดซื้อรวมของลูกค้า", "Total customer spend", "客户总消费")} value={d.spend} fmt={(n) => `฿${formatCompact(n)}`} delay={240}
            sub={d.points || d.credit ? L(`แต้มค้าง ${formatCompact(d.points)} · เครดิต ${formatTHB(d.credit)}`, `Points ${formatCompact(d.points)} · credit ${formatTHB(d.credit)}`, `积分 ${formatCompact(d.points)} · 储值 ${formatTHB(d.credit)}`) : L("ทุกช่องทาง POS + Lark", "All channels", "全渠道")} />
        </div>
        <Concentration share={d.top20Share} L={L} onClick={() => onDrill({ title: L("ลูกค้ายอดสะสม ฿50k ขึ้นไป", "Customers ฿50k+", "累计 ฿50k 以上客户"), f: { spend_band: "4" }, by: "brand" })} />
      </section>

      <div className="grid grid-cols-12 gap-4">
        {/* ── 2) กลุ่มลูกค้า (โดนัท) ── */}
        <Panel className="col-span-12 lg:col-span-5" info={<HowToRead id="seg" title={L("กลุ่มลูกค้า — สีหมายถึง", "Segments — colours", "客户分组 — 颜色")} note={L("ทุกคนอยู่ได้กลุ่มเดียว · ชี้/แตะที่วงหรือรายการเพื่อดูตัวเลข · กดเพื่อเจาะดูรายชื่อ", "Each customer is in one group", "每位客户只属一组 · 悬停/点按圆环或列表查看数字 · 点击查看名单")} legend={(Object.keys(SEG_META) as CustSegment[]).map((k) => ({ color: SEG_META[k].color, label: L(SEG_META[k].th, SEG_META[k].en, SEG_META[k].zh), meaning: SEG_DEF[k] }))} />} title={L("กลุ่มลูกค้า", "Segments", "客户分组")} hint={L("กดเพื่อดูรายชื่อ", "Click to view list", "点击查看")} delay={60}>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <Donut tipOf={segTip} onPick={(k) => onDrill({ title: L(SEG_META[k as CustSegment].th, SEG_META[k as CustSegment].en, SEG_META[k as CustSegment].zh), f: { seg4: k }, by: "brand" })} parts={d.seg.map((s) => ({ key: s.k, n: s.n, color: SEG_META[s.k].color }))} total={segTotal} center={d.buyers} label={L("คนที่ซื้อแล้ว", "buyers", "已购")} />
            <div className="flex-1 w-full space-y-0.5">
              {d.seg.map((s) => (
                <button key={s.k} {...tip(`sg-${s.k}`, segTip(s.k), () => onDrill({ title: L(SEG_META[s.k].th, SEG_META[s.k].en, SEG_META[s.k].zh), f: { seg4: s.k }, by: "brand" }))} onClick={() => onDrill({ title: L(SEG_META[s.k].th, SEG_META[s.k].en, SEG_META[s.k].zh), f: { seg4: s.k }, by: "brand" })} className="group w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-surface2/70 transition-colors text-left">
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

        {/* ── 3) ลูกค้ายังเคลื่อนไหวอยู่ไหม: การ์ดสถานะ 5 ใบ ── */}
        <Panel className="col-span-12 lg:col-span-7" info={<HowToRead id="life" title={L("สีหมายถึงอะไร", "What the colours mean", "颜色含义")} note={L("นับจากวันที่ลูกค้าซื้อครั้งล่าสุดถึงวันนี้ · เขียว = ยังซื้ออยู่ → เทา = หายไปแล้ว", "Days since last purchase · green = active → grey = gone", "从最近一次购买到今天的天数 · 绿 = 仍在购买 → 灰 = 已流失")} legend={LIFE.map((x, i) => ({ color: x.color, label: L(x.th, x.en, x.zh), meaning: recLabels[i] }))} />} title={L("ลูกค้ายังเคลื่อนไหวอยู่ไหม", "Are customers still active?", "客户活跃度")} hint={L("กดการ์ดเพื่อดูรายชื่อและแยกย่อย", "Click a card for people & breakdown", "点击卡片查看名单与细分")} delay={120}>
          <p className="text-[13px]">
            <span className="text-[26px] font-semibold tnum align-[-3px]"><CountUp value={active * 100} format={(n) => `${n.toFixed(0)}%`} /></span>
            <span className="text-muted ml-2">{L("ของลูกค้าที่ซื้อแล้ว ซื้อภายใน 90 วัน", "of buyers purchased in the last 90 days", "的已购客户在90天内购买")}</span>
          </p>
          <LifeBar tips={recBuy.map((_, i) => lifeTip(i))} parts={recBuy.map((b, i) => ({ n: b.n, color: LIFE[i].color }))} total={recTotal} />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4">
            {recBuy.map((b, i) => (
              <LifeTile t={lifeTip(i)} key={b.label} i={i} label={L(LIFE[i].th, LIFE[i].en, LIFE[i].zh)} range={b.label} n={b.n} pct={b.n / recTotal} color={LIFE[i].color}
                onClick={() => onDrill({ title: `${L(LIFE[i].th, LIFE[i].en, LIFE[i].zh)} · ${L("ซื้อล่าสุด", "last purchase", "最近购买")} ${b.label}`, f: { rec_band: String(i) }, by: "rfm", task: i >= 2 ? L("ติดต่อลูกค้าที่ห่างหาย", "Reach out to drifting customers", "联系渐流失的客户") : undefined })} L={L} />
            ))}
          </div>
        </Panel>

        {/* ── 4) ใครสร้างยอดขาย: % คน vs % ยอด รายระดับ ── */}
        <Panel className={`col-span-12 ${publicView ? "" : "lg:col-span-7"}`} info={<HowToRead id="band" title={L("วิธีอ่านกราฟนี้", "How to read", "如何阅读")} note={L("แต่ละแถว = ลูกค้าที่มียอดซื้อสะสมในช่วงนั้น · แถบบนสีเทา = % ของจำนวนลูกค้า · แถบล่างสีม่วง = % ของยอดขาย · ถ้าแถบม่วงยาวกว่าเทามาก = กลุ่มเล็กแต่สร้างยอดมาก", "Grey = % of customers, purple = % of spend", "每行 = 累计消费在该区间的客户 · 灰条 = 客户数占比 · 紫条 = 消费占比 · 紫条远长于灰条 = 少数人贡献大量销售")} legend={[{ color: "rgb(var(--c-muted) / .5)", label: L("แถบเทา", "Grey bar", "灰色"), meaning: L("% ของลูกค้า", "% of customers", "客户%") }, { color: "rgb(var(--c-brand))", label: L("แถบม่วง", "Purple bar", "紫色"), meaning: L("% ของยอดขาย", "% of spend", "消费%") }]} />} title={L("ใครสร้างยอดขาย", "Who drives revenue", "谁贡献营收")} hint={L("กดแถวเพื่อดูรายชื่อและแยกย่อย", "Click a row for people & breakdown", "点击行查看详情")} delay={180}>
          {(() => {
            const hiN = d.spendBands.slice(3).reduce((a, b) => a + b.n, 0), hiS = d.spendBands.slice(3).reduce((a, b) => a + b.sum, 0);
            return <p className="text-[13px] mb-4">{L("ลูกค้ายอดสะสม ฿20k ขึ้นไป มีแค่", "Customers with ฿20k+ lifetime spend are only", "累计 ฿20k 以上的客户仅占")} <b className="tnum">{((hiN / bandN) * 100).toFixed(1)}%</b> {L("ของลูกค้า แต่สร้างยอด", "of customers but drive", "却贡献")} <b className="tnum text-brand">{((hiS / bandS) * 100).toFixed(0)}%</b> {L("ของยอดทั้งหมด", "of spend", "的消费")}</p>;
          })()}
          <div className="grid grid-cols-[88px_minmax(0,1fr)_auto] gap-x-3 text-[10.5px] text-muted px-2 pb-1.5">
            <span>{L("ยอดสะสม", "Lifetime spend", "累计")}</span>
            <span className="flex gap-4"><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-[rgb(var(--c-muted))]/35" />{L("% ของลูกค้า", "% of customers", "客户%")}</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-brand" />{L("% ของยอดขาย", "% of spend", "消费%")}</span></span>
            <span className="text-right">{L("ลูกค้า · ยอด", "People · spend", "人数 · 金额")}</span>
          </div>
          <div className="space-y-1">
            {d.spendBands.map((b, i) => <BandRow color={BAND_COLORS[i]} key={b.label} label={b.label} n={b.n} sum={b.sum} people={b.n / bandN} spend={b.sum / bandS} max={pairMax} delay={200 + i * 80} L={L}
              onClick={() => onDrill({ title: L(`ลูกค้ายอดสะสม ${b.label}`, `Customers ${b.label}`, `累计 ${b.label}`), f: { spend_band: String(i) }, by: "brand" })} />)}
          </div>
        </Panel>

        {/* ── 5) งานติดตาม + เสี่ยงหาย (ไม่แสดงในลิงก์สาธารณะ) ── */}
        {publicView ? null : <div className="col-span-12 lg:col-span-5 space-y-4">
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
            action={<button onClick={() => onDrill({ title: L("ลูกค้าประจำที่เริ่มห่างหาย", "Regulars going quiet", "流失风险"), f: { at_risk: "1" }, by: "brand", task: L("โทรดูแลลูกค้าประจำที่เริ่มห่าง", "Call regulars going quiet", "致电渐流失的老客户") })} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-0.5">{L("ดูทั้งหมด", "View all", "查看全部")}<ArrowRight size={12} /></button>}>
            {d.atRisk.length ? (
              <ul className="-mx-1">
                {d.atRisk.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => onOpen?.(r.id)} className="group w-full flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-surface2/70 transition-colors text-left">
                      <Avatar name={r.name} size={26} />
                      <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{r.name}</span><span className="block text-[10.5px] text-muted tnum">{r.orders} {L("บิล", "bills", "单")} · {thb0(r.spend)}</span></span>
                      <span className="text-[11px] text-warn tnum">{r.recencyDays} {L("วัน", "d", "天")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-muted py-3">{L("ยังไม่มีลูกค้าในกลุ่มนี้", "None right now", "暂无")}</p>}
          </Panel>
        </div>}

        {/* ── 6) ลูกค้ายอดซื้อสูงสุด ── */}
        <Panel className="col-span-12" title={L("ลูกค้ายอดซื้อสูงสุด", "Top customers", "高价值客户")} delay={340}
          action={<button onClick={() => onDrill({ title: L("ลูกค้ายอดสะสม ฿50k ขึ้นไป", "Customers ฿50k+", "累计 ฿50k 以上客户"), f: { spend_band: "4" }, by: "brand" })} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-0.5">{L("ดูทั้งหมด", "View all", "查看全部")}<ArrowRight size={12} /></button>}>
          {d.top.length ? (
            <ol className="grid md:grid-cols-2 gap-x-8">
              {d.top.map((r, i) => (
                <li key={r.id} className="border-b border-line/50 last:border-0 md:[&:nth-last-child(2)]:border-0">
                  <button onClick={() => onOpen?.(r.id)} className="group w-full flex items-center gap-3 py-2.5 text-left">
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

function Metric({ label, value, sub, fmt, delay = 0, onClick, t }: { label: string; value: number; sub: string; fmt?: (n: number) => string; delay?: number; onClick?: () => void; t?: TipContent }) {
  return (
    <button onClick={onClick} {...(t ? tip(`m-${label}`, t, onClick) : {})} className="group text-left min-w-0 border-line/60 [&:nth-child(-n+2)]:border-b lg:[&:nth-child(-n+2)]:border-b-0 hover:bg-surface2/50 transition-colors first:rounded-tl-[22px] lg:last:rounded-tr-[22px]">
      <p className="text-[12px] text-muted">{label}</p>
      <p className="text-[28px] font-semibold tracking-tight tnum mt-1.5 leading-none"><CountUp value={value} delay={delay} format={fmt} /></p>
      <p className="text-[11px] text-muted mt-2 truncate">{sub}</p>
    </button>
  );
}

function PeriodTile({ label, cur, prev, money, pct, delay = 0, onClick, L, def }: { label: string; cur: number; prev: number; money?: boolean; pct?: boolean; delay?: number; onClick: () => void; L: L3; def: string }) {
  const fmt = (n: number) => (money ? `฿${formatCompact(n)}` : pct ? `${n.toFixed(1)}%` : Math.round(n).toLocaleString("th-TH"));
  const diff = pct ? cur - prev : prev ? ((cur - prev) / prev) * 100 : null;
  const up = diff !== null && diff >= 0;
  return (
    <button onClick={onClick} {...tip(`p-${label}`, { title: label, rows: [{ label: L("ช่วงนี้", "This period", "本期"), value: fmt(cur), strong: true }, { label: L("ช่วงก่อนหน้า", "Previous", "上期"), value: fmt(prev) }, { label: L("เปลี่ยนแปลง", "Change", "变化"), value: diff === null ? "—" : `${up ? "+" : "−"}${Math.abs(diff).toFixed(1)}${pct ? L(" จุด", " pt", " 点") : "%"}`, color: diff === null ? undefined : up ? "rgb(var(--c-ok))" : "rgb(var(--c-danger))" }], note: def, action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") }, onClick)} className="group bg-surface p-4 text-left hover:bg-surface2/50 transition-colors">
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
  const m = d.getMonth();
  return tr(`${d.getDate()} ${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][m]}`, `${d.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m]}`, `${m + 1}月${d.getDate()}日`);
}

function Concentration({ share, L, onClick }: { share: number; L: L3; onClick: () => void }) {
  const on = useArmed(300);
  return (
    <div onClick={onClick} role="button" {...tip("conc", { title: L("ยอดกระจุกตัวแค่ไหน", "Revenue concentration", "收入集中度"), color: "rgb(var(--c-brand))", rows: [{ label: L("ลูกค้า 20% ที่ซื้อมากสุด", "Top 20% of customers", "前20%客户"), value: `${(share * 100).toFixed(0)}% ${L("ของยอด", "of spend", "的消费")}`, strong: true }, { label: L("ลูกค้าอีก 80%", "Other 80%", "其余80%"), value: `${(100 - share * 100).toFixed(0)}%` }], note: L("ยิ่งสูง = ยอดขึ้นกับลูกค้ากลุ่มเล็ก ควรดูแลกลุ่มนี้ใกล้ชิด · กดดูลูกค้ายอดสะสม ฿50k ขึ้นไป", "Higher = revenue depends on a small group", "越高 = 收入越依赖少数客户，应重点维护 · 点击查看累计 ฿50k 以上客户"), action: L("ดูลูกค้ายอดสูง", "View top spenders", "查看高消费客户") }, onClick)} className="cursor-pointer hover:bg-surface2/40 rounded-b-[22px] transition-colors border-t border-line/60 px-5 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-[12px] text-muted">{L("ลูกค้า 20% แรก สร้างยอด", "Top 20% of customers drive", "前20%客户贡献")} <b className="text-ink tnum">{(share * 100).toFixed(0)}%</b> {L("ของยอดทั้งหมด", "of spend", "的消费")}</p>
      <div className="flex-1 min-w-[160px] h-1.5 rounded-full bg-surface2 overflow-hidden">
        <div className="h-full rounded-full bg-brand" style={{ width: on ? `${share * 100}%` : 0, transition: `width 1.2s ${EASE}` }} />
      </div>
    </div>
  );
}

function Panel({ title, hint, className = "", delay = 0, action, info, children }: { title: string; hint?: string; className?: string; delay?: number; action?: React.ReactNode; info?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`page-enter rounded-[22px] border border-line/70 bg-surface p-5 min-w-0 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h3 className="text-[14px] font-semibold inline-flex items-center gap-1">{title}{info}</h3>
        <span className="flex items-baseline gap-3">{hint ? <span className="text-[11px] text-muted text-right">{hint}</span> : null}{action}</span>
      </div>
      {children}
    </section>
  );
}

function Donut({ parts, total, center, label, onPick, tipOf }: { parts: { key: string; n: number; color: string }[]; total: number; center: number; label: string; onPick: (k: string) => void; tipOf: (k: string) => TipContent }) {
  const on = useArmed(150); const r = 54, c = 2 * Math.PI * r, gap = 3;
  let acc = 0;
  return (
    <div className="relative h-[148px] w-[148px] shrink-0">
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
        <circle cx="70" cy="70" r={r} fill="none" strokeWidth="14" className="stroke-surface2" />
        {parts.filter((p) => p.n > 0).map((p, i) => {
          const len = (p.n / total) * c; const off = acc; acc += len;
          const vis = Math.max(0.5, len - gap);
          return <circle key={p.key} onClick={() => onPick(p.key)} {...tip(`d-${p.key}`, tipOf(p.key), () => onPick(p.key))} className="cursor-pointer hover:opacity-80" cx="70" cy="70" r={r} fill="none" strokeWidth="14" strokeLinecap="butt" stroke={p.color}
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

const BAND_COLORS = ["#C9CED6", "#A9B3C1", "#8C7BD0", "#7950D8", "#5B35B8"];
const LIFE = [
  { th: "เพิ่งซื้อ", en: "Fresh", zh: "刚购买", color: "#2EA88A" },
  { th: "ยังอุ่นอยู่", en: "Warm", zh: "活跃", color: "#7FC4A0" },
  { th: "เริ่มห่าง", en: "Cooling", zh: "变冷", color: "#E0A35F" },
  { th: "ใกล้หาย", en: "At risk", zh: "将流失", color: "#D77B6A" },
  { th: "หายไปแล้ว", en: "Gone", zh: "已流失", color: "#B6BBC2" },
];

function LifeBar({ parts, total, tips }: { parts: { n: number; color: string }[]; total: number; tips: TipContent[] }) {
  const on = useArmed(120);
  return (
    <div className="mt-3 flex h-2.5 gap-[3px]">
      {parts.map((p, i) => <div key={i} {...tip(`lb-${i}`, tips[i])} className="h-full rounded-full cursor-help" style={{ background: p.color, flexBasis: 0, flexGrow: on ? Math.max(p.n, total * 0.004) : 0.0001, transition: `flex-grow 1s ${EASE} ${i * 70}ms` }} />)}
    </div>
  );
}

function LifeTile({ i, label, range, n, pct, color, onClick, L, t }: { i: number; label: string; range: string; n: number; pct: number; color: string; onClick: () => void; L: L3; t: TipContent }) {
  const on = useArmed(200 + i * 80);
  return (
    <button onClick={onClick} {...tip(`lt-${i}`, t, onClick)} className="group relative text-left rounded-2xl border border-line/70 bg-surface p-3 overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card hover:border-line">
      <span className="absolute inset-x-0 bottom-0 transition-[height] duration-1000" style={{ height: on ? `${Math.max(4, pct * 100)}%` : 0, background: color, opacity: 0.12, transitionTimingFunction: EASE }} />
      <span className="relative flex items-center gap-1.5 text-[12px] font-medium"><i className="h-2 w-2 rounded-full" style={{ background: color }} />{label}</span>
      <span className="relative block text-[10.5px] text-muted mt-0.5">{range}</span>
      <span className="relative block text-[20px] font-semibold tnum mt-2 leading-none"><CountUp value={n} delay={200 + i * 80} /></span>
      <span className="relative flex items-center justify-between mt-1 text-[11px]">
        <span className="tnum text-muted">{Math.round(pct * 100)}%</span>
        <span className="inline-flex items-center gap-0.5 text-muted group-hover:text-ink transition-colors">{L("ดู", "View", "查看")}<ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" /></span>
      </span>
    </button>
  );
}

function BandRow({ label, n, sum, people, spend, max, delay, onClick, L, color }: { color: string; label: string; n: number; sum: number; people: number; spend: number; max: number; delay: number; onClick: () => void; L: L3 }) {
  const on = useArmed(delay);
  const w = (v: number) => (on ? `${Math.max(1.5, (v / max) * 100)}%` : "0%");
  const lever = spend > people * 1.5;
  const ratio = people ? spend / people : 0;
  const t: TipContent = { title: L(`ลูกค้ายอดสะสม ${label}`, `Lifetime spend ${label}`, `累计 ${label}`), color,
    rows: [{ label: L("จำนวนลูกค้า", "Customers", "客户"), value: `${n.toLocaleString("th-TH")} (${(people * 100).toFixed(1)}%)`, color: "rgb(var(--c-muted) / .5)" },
      { label: L("ยอดขายรวม", "Total spend", "总消费"), value: `฿${formatCompact(sum)} (${(spend * 100).toFixed(1)}%)`, color: "rgb(var(--c-brand))", strong: true },
      { label: L("เฉลี่ยต่อคน", "Per customer", "人均"), value: `฿${Math.round(n ? sum / n : 0).toLocaleString("th-TH")}` }],
    note: ratio >= 1.5 ? L(`กลุ่มนี้สร้างยอด ${ratio.toFixed(1)} เท่าของสัดส่วนคน — ควรรักษาไว้`, `Drives ${ratio.toFixed(1)}× its share of people`, `该组贡献的消费是人数占比的 ${ratio.toFixed(1)} 倍 — 应重点维护`) : ratio < 0.7 ? L("กลุ่มนี้คนเยอะแต่ยอดน้อย — โอกาสขายเพิ่ม (อุปกรณ์เสริม/อัปเกรด)", "Many people, little spend — upsell opportunity", "人多但消费少 — 加购机会（配件/升级）") : L("สัดส่วนยอดใกล้เคียงสัดส่วนคน", "Spend share ≈ people share", "消费占比与人数占比接近"),
    action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") };
  return (
    <button onClick={onClick} {...tip(`br-${label}`, t, onClick)} className="group w-full grid grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2 text-left hover:bg-surface2/70 transition-colors">
      <span className="text-[12.5px] font-medium">{label}</span>
      <span className="space-y-1">
        <span className="flex items-center gap-2"><span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-[rgb(var(--c-muted))]/35" style={{ width: w(people), transition: `width .9s ${EASE}` }} /></span><span className="w-9 text-right text-[11px] tnum text-muted">{Math.round(people * 100)}%</span></span>
        <span className="flex items-center gap-2"><span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-brand" style={{ width: w(spend), transition: `width .9s ${EASE} 120ms` }} /></span><span className={`w-9 text-right text-[11px] tnum ${lever ? "font-semibold text-brand" : ""}`}>{Math.round(spend * 100)}%</span></span>
      </span>
      <span className="flex items-center gap-1.5 text-right">
        <span className="text-[11px] tnum leading-tight"><b className="block font-semibold text-[12px]">{n.toLocaleString("th-TH")} {L("คน", "ppl", "人")}</b><span className="text-muted">฿{formatCompact(sum)}</span></span>
        <ArrowRight size={13} className="text-muted opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
      </span>
    </button>
  );
}

function Grow({ pct, delay }: { pct: number; delay: number }) {
  const on = useArmed(delay);
  return <div className="flex-1 h-1 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand/70" style={{ width: on ? `${pct * 100}%` : 0, transition: `width 1s ${EASE}` }} /></div>;
}

function Empty({ L }: { L: L3 }) {
  return <p className="text-xs text-muted text-center py-8">{L("ยังไม่มีข้อมูลการซื้อ", "No purchase data yet", "暂无购买数据")}</p>;
}
