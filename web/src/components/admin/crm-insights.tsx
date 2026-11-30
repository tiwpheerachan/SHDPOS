"use client";
// =====================================================================
// วิเคราะห์ CRM (แท็บในหน้าลูกค้า) — จากบิลทั้งหมด POS + Lark (pos_crm_insights)
//   1) ตัวเลขหลัก · 2) กลุ่มลูกค้า RFM 7 กลุ่ม + สิ่งที่ควรทำ + ดูรายชื่อ/สร้างงานติดตามทั้งกลุ่ม
//   3) การกลับมาซื้อตามเดือนที่ซื้อครั้งแรก · 4) ระยะเวลาถึงการซื้อครั้งที่ 2 · 5) ซื้อข้ามแบรนด์ · 6) ลูกค้าใหม่รายเดือน
//   7) อัตราเก็บข้อมูลลูกค้า รายสาขา/พนักงาน (90 วัน) · 8) รายชื่อพร้อมโทร: ดึงกลับ / ชวนซื้อครั้งที่ 2 / นิติบุคคล
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Users, Repeat, Database, Building2, Layers, Crown, HeartPulse, Gem, Moon, AlertOctagon, Ghost, UserPlus, X, Loader2, ListPlus, FileDown, Phone, Check } from "lucide-react";
import { Card, SectionTitle, EmptyState } from "@/components/ui";
import { formatCompact, formatInt, formatTHB } from "@/lib/money";
import { downloadExcel } from "@/lib/export";
import { useToast } from "@/components/toast-host";

type L3 = (th: string, en: string, zh: string) => string;
type Person = { id: string; name: string; phone: string | null; spend: number; bills: number; rec: number; corp?: boolean };
type Crm = {
  kpi: { customers: number; bills: number; linked_bills: number; capture_90d: number | null; repeat: number; spend: number; corp: number; corp_spend: number; multi_brand: number };
  rfm: { segment: SegKey; n: number; spend: number; avg_rec: number; avg_bills: number; avg_spend: number }[];
  cohort: { m: string; size: number; ret: number[] }[];
  second: number[];
  brands: { id: string; name: string; customers: number }[];
  overlap: { a: string; b: string; n: number }[];
  new_monthly: { m: string; n: number; corp: number }[];
  capture_branch: { label: string; bills: number; linked: number; rate: number }[];
  capture_staff: { label: string; bills: number; linked: number; rate: number }[];
  winback: Person[]; nudge2: Person[]; corp_top: Person[];
};
type SegKey = "champions" | "new_recent" | "need_care" | "big_once" | "dormant" | "cant_lose" | "lost";

const SEGS: Record<SegKey, { icon: typeof Crown; tone: string; th: string; desc: string; act: string; task: string; due: number }> = {
  champions: { icon: Crown, tone: "#7950D8", th: "ลูกค้าชั้นดี", desc: "ซื้อซ้ำ และเพิ่งซื้อใน 90 วัน", act: "ให้สิทธิ์พิเศษ ชวนรีวิว/แนะนำเพื่อน แจ้งสินค้าใหม่ก่อนใคร", task: "ขอบคุณลูกค้าชั้นดี + แจ้งสิทธิ์พิเศษ", due: 7 },
  new_recent: { icon: UserPlus, tone: "#2EA88A", th: "ลูกค้าใหม่ล่าสุด", desc: "ซื้อครั้งแรกใน 90 วัน", act: "ขอบคุณ สอนใช้งาน แนะนำอุปกรณ์เสริม/บริการ ชวนซื้อครั้งที่ 2", task: "โทรติดตามการใช้งาน + แนะนำอุปกรณ์เสริม", due: 7 },
  need_care: { icon: HeartPulse, tone: "#E0894F", th: "ต้องดูแล", desc: "เคยซื้อซ้ำ แต่ห่างไป 3–12 เดือน", act: "โทรถามการใช้งาน เสนอโปรเฉพาะคน ก่อนหายไป", task: "โทรดูแลลูกค้าประจำที่ห่างหาย", due: 5 },
  big_once: { icon: Gem, tone: "#2F80ED", th: "ซื้อครั้งเดียวยอดสูง", desc: "ซื้อ ≥ ฿20,000 ครั้งเดียว ไม่กลับมา >90 วัน", act: "ดูแลหลังการขาย บริการ/ประกัน อุปกรณ์เสริมที่เข้ากับของที่ซื้อ", task: "ดูแลหลังการขาย + เสนออุปกรณ์เสริม", due: 7 },
  dormant: { icon: Moon, tone: "#8F959E", th: "กำลังห่างหาย", desc: "ซื้อครั้งเดียว 3–12 เดือนก่อน", act: "แคมเปญดึงกลับ (คูปอง/ของแถม) ผ่าน LINE/SMS", task: "ส่งข้อเสนอดึงกลับ", due: 14 },
  cant_lose: { icon: AlertOctagon, tone: "#D6454A", th: "ห้ามเสีย", desc: "เคยซื้อซ้ำ แต่หายไปเกิน 1 ปี", act: "โทรหาด้วยตัวเอง ถามเหตุผล ข้อเสนอพิเศษ", task: "โทรหาลูกค้าประจำที่หายไป + ข้อเสนอพิเศษ", due: 3 },
  lost: { icon: Ghost, tone: "#B0B5BC", th: "หายไปแล้ว", desc: "ซื้อครั้งเดียว เกิน 1 ปี", act: "แคมเปญวงกว้างต้นทุนต่ำ ไม่ต้องโทรรายคน", task: "แคมเปญวงกว้าง", due: 30 },
};
const ORDER: SegKey[] = ["champions", "new_recent", "need_care", "big_once", "cant_lose", "dormant", "lost"];
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const mLabel = (m: string) => `${TH_M[+m.slice(5) - 1]} ${m.slice(2, 4)}`;
const due = (days: number) => new Date(Date.now() + 7 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

export function CrmInsights({ L, brandId, branchId, onOpen }: { L: L3; brandId?: string | null; branchId?: string | null; onOpen: (id: string) => void }) {
  const toast = useToast();
  const [d, setD] = useState<Crm | null>(null), [err, setErr] = useState("");
  const [seg, setSeg] = useState<SegKey | null>(null);
  const [made, setMade] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true; setD(null); setErr("");
    const p = new URLSearchParams({ crm: "1" }); if (brandId) p.set("brand_id", brandId); if (branchId) p.set("branch_id", branchId);
    void fetch(`/api/admin/customers?${p}`).then(async (r) => { const j = await r.json(); if (!alive) return; if (r.ok) setD(j.crm); else setErr(j.error ?? "โหลดไม่สำเร็จ"); }).catch(() => alive && setErr("โหลดไม่สำเร็จ"));
    return () => { alive = false; };
  }, [brandId, branchId]);

  const quickTask = async (p: Person, title: string, days: number) => {
    const r = await fetch("/api/admin/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bulk", customer_ids: [p.id], title, due_date: due(days) }) });
    const j = await r.json(); if (r.ok) { setMade((s) => new Set(s).add(p.id)); toast.push({ tone: "ok", title: j.created ? L("เพิ่มงานติดตามแล้ว", "Task added", "已添加任务") : L("มีงานนี้อยู่แล้ว", "Already has this task", "已有任务") }); }
    else toast.push({ tone: "danger", title: j.error ?? "error" });
  };

  const brandName = useMemo(() => new Map((d?.brands ?? []).map((b) => [b.id, b.name])), [d]);
  if (err) return <Card className="p-6 text-sm text-danger">{err}</Card>;
  if (!d) return <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{Array.from({ length: 10 }, (_, i) => <div key={i} className="h-28 rounded-[22px] bg-surface2/60 animate-pulse" />)}</div>;

  const k = d.kpi;
  const segTotal = d.rfm.reduce((s, x) => s + x.n, 0) || 1, spendTotal = d.rfm.reduce((s, x) => s + Number(x.spend), 0) || 1;
  const secondTotal = d.second.reduce((a, b) => a + b, 0) || 1;
  const secLabels = [L("≤ 30 วัน", "≤30d", "≤30天"), L("31–90 วัน", "31–90d", "31–90天"), L("91–180 วัน", "91–180d", "91–180天"), L("181–365 วัน", "181–365d", "181–365天"), L("เกิน 1 ปี", ">1y", ">1年")];
  const peakSecond = d.second.indexOf(Math.max(...d.second));
  const ov = (a: string, b: string) => d.overlap.find((o) => o.a === a && o.b === b)?.n ?? 0;
  const ovMax = Math.max(1, ...d.overlap.map((o) => o.n));
  const nmMax = Math.max(1, ...d.new_monthly.map((x) => x.n));
  const rateTone = (r: number) => (r >= 70 ? "rgb(var(--c-ok))" : r >= 40 ? "rgb(var(--c-warn))" : "rgb(var(--c-danger))");

  return (
    <div className="space-y-4">
      {/* 1) ตัวเลขหลัก */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { icon: Users, l: L("ลูกค้าที่ซื้อแล้ว", "Customers who bought", "已购客户"), v: formatInt(k.customers), h: L(`ยอดรวม ${formatCompact(Number(k.spend))}`, `Spend ${formatCompact(Number(k.spend))}`, "") },
          { icon: Repeat, l: L("อัตราซื้อซ้ำ", "Repeat rate", "复购率"), v: `${k.customers ? ((k.repeat / k.customers) * 100).toFixed(1) : 0}%`, h: L(`${formatInt(k.repeat)} คนซื้อ ≥ 2 บิล`, `${k.repeat} with ≥2 bills`, "") },
          { icon: Database, l: L("เก็บข้อมูลลูกค้าได้ (90 วัน)", "Customer capture (90d)", "客户信息采集率"), v: k.capture_90d == null ? "—" : `${k.capture_90d}%`, h: L("บิลที่รู้ว่าใครซื้อ — ยิ่งสูงยิ่งทำ CRM ได้", "Bills with a known customer", "") },
          { icon: Building2, l: L("ลูกค้านิติบุคคล", "Corporate customers", "企业客户"), v: formatInt(k.corp), h: L(`${((Number(k.corp_spend) / Math.max(1, Number(k.spend))) * 100).toFixed(0)}% ของยอดลูกค้า`, `${((Number(k.corp_spend) / Math.max(1, Number(k.spend))) * 100).toFixed(0)}% of spend`, "") },
          { icon: Layers, l: L("ซื้อหลายแบรนด์", "Multi-brand customers", "跨品牌客户"), v: formatInt(k.multi_brand), h: L("โอกาสขายข้ามแบรนด์", "Cross-sell opportunity", "交叉销售机会") },
        ].map((x) => (
          <Card key={x.l} className="p-4"><p className="text-[11px] text-muted flex items-center gap-1.5"><x.icon size={13} />{x.l}</p><p className="text-2xl font-semibold tnum mt-1">{x.v}</p><p className="text-[11px] text-muted mt-0.5">{x.h}</p></Card>
        ))}
      </div>

      {/* 2) กลุ่มลูกค้า RFM */}
      <Card className="p-5">
        <SectionTitle right={<span className="text-[11px] text-muted">{L("กดการ์ดเพื่อดูรายชื่อ / สร้างงานติดตามทั้งกลุ่ม", "Click a card to see members / create tasks", "点击查看名单/批量建任务")}</span>}>{L("กลุ่มลูกค้า และสิ่งที่ควรทำ", "Segments & next actions", "客户分群与行动")}</SectionTitle>
        <ShareBar parts={ORDER.flatMap((s) => { const x = d.rfm.find((r) => r.segment === s); return x ? [{ key: s, label: SEGS[s].th, n: x.n, tone: SEGS[s].tone }] : []; })} total={segTotal} />
        <div className="stagger grid sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-4">
          {ORDER.map((s, i) => {
            const x = d.rfm.find((r) => r.segment === s); if (!x) return null;
            return <SegmentCard key={s} seg={s} x={x} share={x.n / segTotal} spendShare={Number(x.spend) / spendTotal} delay={i * 70} L={L} onClick={() => setSeg(s)} />;
          })}
        </div>
      </Card>

      <div className="grid grid-cols-12 gap-3">
        {/* 3) cohort */}
        <Card className="col-span-12 xl:col-span-7 p-5">
          <SectionTitle>{L("ลูกค้ากลับมาซื้อซ้ำ (ตามเดือนที่ซื้อครั้งแรก)", "Return rate by first-purchase month", "按首购月复购率")}</SectionTitle>
          <div className="overflow-auto mt-3">
            <table className="w-full text-xs">
              <thead><tr className="text-muted"><th className="text-left font-medium py-1.5">{L("ซื้อครั้งแรก", "First buy", "首购")}</th><th className="text-right font-medium px-2">{L("ลูกค้า", "Customers", "客户")}</th>
                {[1, 2, 3, 4, 5, 6].map((m) => <th key={m} className="font-medium px-1 text-center">{L(`เดือน ${m}`, `M${m}`, `第${m}月`)}</th>)}</tr></thead>
              <tbody>{d.cohort.map((c) => (
                <tr key={c.m} className="border-t border-line/50">
                  <td className="py-1.5 whitespace-nowrap">{mLabel(c.m)}</td><td className="px-2 text-right tnum">{formatInt(c.size)}</td>
                  {c.ret.map((v, i) => { const future = new Date(`${c.m}-01T00:00:00+07:00`).getTime() + (i + 1) * 31 * 86400_000 > Date.now();
                    return <td key={i} className="px-1 py-1 text-center tnum text-[11px]" style={{ background: future ? undefined : `rgb(var(--c-brand) / ${Math.min(0.6, 0.05 + v / 12)})` }}>{future ? <span className="text-muted">·</span> : `${v}%`}</td>; })}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted mt-2">{L("% ของลูกค้าแต่ละเดือนที่กลับมาซื้ออีกครั้งในเดือนที่ 1–6 หลังซื้อครั้งแรก · ยอด Lark ล่าสุดอาจช้ากว่าจริงไม่กี่วัน", "% returning in months 1–6 after first purchase", "")}</p>
        </Card>
        {/* 4) time to 2nd */}
        <Card className="col-span-12 xl:col-span-5 p-5">
          <SectionTitle>{L("ซื้อครั้งที่ 2 หลังครั้งแรกนานแค่ไหน", "Time to second purchase", "到第二次购买的时间")}</SectionTitle>
          <div className="mt-3 space-y-2">{d.second.map((n, i) => (
            <div key={i}><div className="flex justify-between text-xs mb-1"><span>{secLabels[i]}</span><span className="tnum"><b>{formatInt(n)}</b> <span className="text-muted">{((n / secondTotal) * 100).toFixed(0)}%</span></span></div>
              <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(n / Math.max(...d.second, 1)) * 100}%`, background: i === peakSecond ? "rgb(var(--c-brand))" : "rgb(var(--chart-1) / 0.5)" }} /></div></div>
          ))}</div>
          <p className="text-[12px] mt-3 rounded-lg bg-brand/[0.06] px-3 py-2">{L(`ลูกค้าที่กลับมาซื้อ ส่วนใหญ่กลับมาใน ${secLabels[peakSecond]} — ตั้งงานติดตามลูกค้าใหม่ก่อนช่วงนี้`, `Most repeat buyers return within ${secLabels[peakSecond]}`, "")}</p>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-3">
        {/* 5) cross-brand */}
        <Card className="col-span-12 xl:col-span-6 p-5">
          <SectionTitle>{L("ลูกค้าซื้อข้ามแบรนด์", "Cross-brand customers", "跨品牌客户")}</SectionTitle>
          {d.brands.length > 1 ? (
            <div className="overflow-auto mt-3">
              <table className="text-xs border-separate border-spacing-1">
                <thead><tr><th /><th className="text-muted font-normal text-left px-1">{L("ลูกค้า", "Customers", "客户")}</th>{d.brands.map((b) => <th key={b.id} className="font-medium px-1">{b.name}</th>)}</tr></thead>
                <tbody>{d.brands.map((a) => (
                  <tr key={a.id}><td className="font-medium pr-2 whitespace-nowrap">{a.name}</td><td className="tnum text-muted px-1">{formatInt(a.customers)}</td>
                    {d.brands.map((b) => { const n = a.id === b.id ? 0 : ov(a.id, b.id); return <td key={b.id} title={a.id === b.id ? "" : L(`ลูกค้า ${a.name} ที่ซื้อ ${b.name} ด้วย ${n} คน (${a.customers ? ((n / a.customers) * 100).toFixed(1) : 0}%)`, `${n} ${a.name} customers also bought ${b.name}`, "")}
                      className="w-14 h-9 rounded-md text-center tnum" style={{ background: a.id === b.id ? "rgb(var(--c-line) / 0.4)" : `rgb(var(--c-brand) / ${0.04 + (n / ovMax) * 0.5})` }}>{a.id === b.id ? "" : n}</td>; })}</tr>
                ))}</tbody>
              </table>
            </div>
          ) : <EmptyState title={L("ข้อมูลแบรนด์ไม่พอ", "Not enough brand data", "")} />}
          <p className="text-[11px] text-muted mt-2">{L("จำนวนลูกค้าของแบรนด์ในแถว ที่ซื้อแบรนด์ในคอลัมน์ด้วย — ใช้เลือกแบรนด์ที่ควรแนะนำต่อ", "Row-brand customers who also bought column-brand", "")}</p>
        </Card>
        {/* 6) new customers */}
        <Card className="col-span-12 xl:col-span-6 p-5">
          <SectionTitle>{L("ลูกค้าใหม่รายเดือน", "New customers per month", "每月新客")}</SectionTitle>
          <div className="mt-4 flex items-end gap-1.5 h-40">{d.new_monthly.map((x) => (
            <div key={x.m} className="flex-1 flex flex-col items-center gap-1" title={`${mLabel(x.m)}: ${x.n} (${L("นิติบุคคล", "corp", "企业")} ${x.corp})`}>
              <span className="text-[9.5px] tnum text-muted">{formatInt(x.n)}</span>
              <div className="w-full rounded-t-md overflow-hidden flex flex-col justify-end" style={{ height: `${(x.n / nmMax) * 120}px` }}>
                <div style={{ height: `${x.n ? (x.corp / x.n) * 100 : 0}%`, background: "#2F80ED" }} /><div className="flex-1" style={{ background: "rgb(var(--c-brand) / 0.7)" }} />
              </div>
              <span className="text-[10px] text-muted">{mLabel(x.m)}</span>
            </div>
          ))}</div>
          <p className="text-[10.5px] text-muted mt-2 flex gap-3"><span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: "rgb(var(--c-brand) / 0.7)" }} />{L("บุคคล", "Individual", "个人")}</span><span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: "#2F80ED" }} />{L("นิติบุคคล", "Corporate", "企业")}</span></p>
        </Card>
      </div>

      {/* 7) capture rate */}
      <div className="grid grid-cols-12 gap-3">
        {([[L("เก็บข้อมูลลูกค้า รายสาขา (90 วัน)", "Capture by branch (90d)", "按门店采集率"), d.capture_branch], [L("เก็บข้อมูลลูกค้า รายพนักงานขาย (90 วัน)", "Capture by salesperson (90d)", "按销售员采集率"), d.capture_staff]] as const).map(([title, rows]) => (
          <Card key={title} className="col-span-12 xl:col-span-6 p-5">
            <SectionTitle>{title}</SectionTitle>
            <div className="mt-3 space-y-1.5 max-h-[360px] overflow-auto pr-1">{rows.map((r) => (
              <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_120px_70px] gap-2 items-center text-xs">
                <span className="truncate" title={r.label}>{r.label}</span>
                <span className="h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${r.rate}%`, background: rateTone(r.rate) }} /></span>
                <span className="text-right tnum"><b>{r.rate}%</b> <span className="text-muted text-[10.5px]">{formatInt(r.linked)}/{formatInt(r.bills)}</span></span>
              </div>
            ))}{!rows.length ? <EmptyState title={L("ไม่มีข้อมูล", "No data", "无数据")} /> : null}</div>
            <p className="text-[11px] text-muted mt-2">{L("% บิลที่มีเบอร์/อีเมลลูกค้า · เขียว ≥ 70% · เหลือง 40–69% · แดง < 40% — ยิ่งเก็บได้มาก ยิ่งติดตามลูกค้าได้", "% of bills with customer contact", "")}</p>
          </Card>
        ))}
      </div>

      {/* 8) ready-to-call lists */}
      <div className="grid grid-cols-12 gap-3">
        {([
          ["winback", L("ดึงกลับ: ลูกค้ามูลค่าสูงที่หายไป 6–24 เดือน", "Win back: high-value, gone 6–24 months", "挽回"), d.winback, "โทรดึงลูกค้ามูลค่าสูงกลับ", 3],
          ["nudge2", L("ชวนซื้อครั้งที่ 2: ซื้อครั้งเดียว 1–4 เดือนก่อน", "Nudge 2nd purchase: bought once 1–4 months ago", "促二购"), d.nudge2, "ชวนซื้อครั้งที่ 2 / แนะนำอุปกรณ์เสริม", 5],
          ["corp", L("ลูกค้านิติบุคคลยอดสูง", "Top corporate customers", "企业大客户"), d.corp_top, "ดูแลลูกค้าองค์กร / เสนอราคาโครงการ", 7],
        ] as const).map(([key, title, rows, task, days]) => (
          <Card key={key} className="col-span-12 xl:col-span-4 p-5">
            <SectionTitle>{title}</SectionTitle>
            <ul className="mt-3 divide-y divide-line/60">{rows.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <button onClick={() => onOpen(p.id)} className="flex-1 min-w-0 text-left">
                  <p className="text-[12.5px] font-medium truncate">{p.name}</p>
                  <p className="text-[10.5px] text-muted tnum">{formatTHB(p.spend, false)} · {p.bills} {L("บิล", "bills", "单")} · {L(`ล่าสุด ${p.rec} วันก่อน`, `${p.rec}d ago`, `${p.rec}天前`)}</p>
                </button>
                {p.phone ? <a href={`tel:${p.phone}`} className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-ink" title={p.phone}><Phone size={12} /></a> : null}
                <button onClick={() => void quickTask(p, task, days)} disabled={made.has(p.id)} title={L("เพิ่มงานติดตาม", "Add follow-up", "添加跟进")} className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-brand disabled:text-ok">{made.has(p.id) ? <Check size={12} /> : <ListPlus size={12} />}</button>
              </li>
            ))}{!rows.length ? <li className="py-6"><EmptyState title={L("ไม่มีรายชื่อ", "None", "无")} /></li> : null}</ul>
          </Card>
        ))}
      </div>

      {seg ? <SegmentDrawer seg={seg} L={L} onClose={() => setSeg(null)} onOpen={onOpen} filtered={!!(brandId || branchId)} /> : null}
    </div>
  );
}

function SegmentDrawer({ seg, L, onClose, onOpen, filtered }: { seg: SegKey; L: L3; onClose: () => void; onOpen: (id: string) => void; filtered: boolean }) {
  const toast = useToast();
  const M = SEGS[seg];
  const [d, setD] = useState<{ total: number; rows: (Person & { branch_id: string | null })[] } | null>(null);
  const [title, setTitle] = useState(M.task), [dueDate, setDueDate] = useState(due(M.due)), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false);
  useEffect(() => { void fetch(`/api/admin/customers?segment=${seg}&limit=2000`).then((r) => r.json()).then(setD).catch(() => setD({ total: 0, rows: [] })); }, [seg]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const create = async () => {
    if (!d?.rows.length) return; setBusy(true);
    const r = await fetch("/api/admin/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bulk", customer_ids: d.rows.map((x) => x.id), title, due_date: dueDate, note: `${M.th}: ${M.act}` }) });
    const j = await r.json(); setBusy(false); setConfirm(false);
    if (r.ok) toast.push({ tone: "ok", title: L(`สร้างงานติดตาม ${j.created} งาน`, `Created ${j.created} tasks`, `已建 ${j.created} 个任务`), body: j.skipped ? L(`ข้าม ${j.skipped} คนที่มีงานนี้อยู่แล้ว`, `Skipped ${j.skipped} existing`, "") : undefined });
    else toast.push({ tone: "danger", title: j.error ?? "error" });
  };
  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-[640px] h-full bg-surface border-l border-line shadow-pop flex flex-col">
        <div className="px-5 py-4 border-b border-line" >
          <div className="flex items-start gap-2">
            <div className="flex-1"><p className="text-base font-semibold">{M.th} <span className="text-muted font-normal tnum">{d ? formatInt(d.total) : ""}</span></p><p className="text-xs text-muted">{M.desc}</p></div>
            <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
          </div>
          <p className="text-[12px] mt-2 rounded-lg bg-surface2 px-3 py-2">{M.act}</p>
          {filtered ? <p className="text-[11px] text-warn mt-2">{L("รายชื่อนี้นับจากทุกแบรนด์/สาขาที่คุณเห็นได้ (ไม่ใช้ตัวกรองแบรนด์/สาขาด้านบน)", "List ignores the brand/branch filter above", "")}</p> : null}
          <div className="flex flex-wrap items-end gap-2 mt-3">
            <label className="flex-1 min-w-[200px] text-[11px] text-muted">{L("ชื่องานติดตาม", "Task title", "任务名")}<input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-sm text-ink" /></label>
            <label className="text-[11px] text-muted">{L("กำหนด", "Due", "到期")}<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 block h-9 px-2 rounded-lg border border-line bg-surface text-sm text-ink" /></label>
            {confirm ? (
              <span className="flex items-center gap-1.5"><button onClick={() => void create()} disabled={busy} className="h-9 px-3 rounded-lg bg-brand text-brandInk text-sm inline-flex items-center gap-1.5">{busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}{L(`ยืนยัน ${formatInt(d?.rows.length ?? 0)} งาน`, `Confirm ${d?.rows.length ?? 0}`, "确认")}</button><button onClick={() => setConfirm(false)} className="h-9 px-2 text-sm text-muted">{L("ยกเลิก", "Cancel", "取消")}</button></span>
            ) : <button onClick={() => setConfirm(true)} disabled={!d?.rows.length || !title.trim()} className="h-9 px-3 rounded-lg bg-ink text-surface text-sm inline-flex items-center gap-1.5 disabled:opacity-40"><ListPlus size={13} />{L("สร้างงานติดตามทั้งกลุ่ม", "Create tasks for all", "批量建任务")}</button>}
            <button onClick={() => d && downloadExcel(`crm-${seg}.xls`, [{ key: "name", label: "ชื่อ" }, { key: "phone", label: "เบอร์" }, { key: "spend", label: "ยอดสะสม" }, { key: "bills", label: "บิล" }, { key: "rec", label: "ซื้อล่าสุด (วันก่อน)" }], d.rows, M.th)} disabled={!d?.rows.length} className="h-9 px-3 rounded-lg border border-line text-sm inline-flex items-center gap-1.5 disabled:opacity-40"><FileDown size={13} />Excel</button>
          </div>
          {d && d.total > d.rows.length ? <p className="text-[11px] text-muted mt-2">{L(`แสดงและสร้างงานให้ ${formatInt(d.rows.length)} คนยอดสูงสุด จาก ${formatInt(d.total)} คน`, `Top ${d.rows.length} of ${d.total}`, "")}</p> : null}
        </div>
        <div className="flex-1 overflow-auto">
          {!d ? <div className="py-16 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : (
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface2"><tr className="text-muted"><th className="text-left font-medium px-4 py-2">{L("ลูกค้า", "Customer", "客户")}</th><th className="text-right font-medium px-2">{L("ยอดสะสม", "Spend", "累计")}</th><th className="text-right font-medium px-2">{L("บิล", "Bills", "单")}</th><th className="text-right font-medium px-4">{L("ซื้อล่าสุด", "Last", "最近")}</th></tr></thead>
              <tbody>{d.rows.slice(0, 500).map((p) => (
                <tr key={p.id} onClick={() => onOpen(p.id)} className="border-t border-line/60 cursor-pointer hover:bg-surface2">
                  <td className="px-4 py-2"><p className="font-medium truncate max-w-[260px]">{p.name}</p><p className="text-[10.5px] text-muted">{p.phone ?? "—"}</p></td>
                  <td className="px-2 text-right tnum">{formatTHB(p.spend, false)}</td><td className="px-2 text-right tnum">{p.bills}</td><td className="px-4 text-right tnum">{L(`${p.rec} วัน`, `${p.rec}d`, `${p.rec}天`)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ── การ์ดกลุ่มลูกค้า: ตัวเลขนับขึ้น + วงสัดส่วนค่อย ๆ วาด + ยกขึ้นเมื่อชี้ ──
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function useCountUp(target: number, delay = 0, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reduced()) { setV(target); return; }
    let raf = 0; const t0 = performance.now() + delay;
    const tick = (t: number) => { const p = Math.min(1, Math.max(0, (t - t0) / ms)); setV(target * (1 - Math.pow(1 - p, 4))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target, delay, ms]);
  return v;
}
function useArmed(delay = 0) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), reduced() ? 0 : 60 + delay); return () => clearTimeout(t); }, [delay]);
  return on;
}

function ShareBar({ parts, total }: { parts: { key: string; label: string; n: number; tone: string }[]; total: number }) {
  const on = useArmed();
  return (
    <div className="mt-3 flex h-2 gap-[3px]">
      {parts.map((p, i) => (
        <div key={p.key} title={`${p.label} ${formatInt(p.n)} (${((p.n / total) * 100).toFixed(1)}%)`} className="h-full rounded-full"
          style={{ background: p.tone, opacity: 0.85, flexBasis: 0, flexGrow: on ? p.n : 0.0001, transition: `flex-grow 1s cubic-bezier(.22,1,.36,1) ${i * 60}ms` }} />
      ))}
    </div>
  );
}

function Ring({ pct, tone, delay }: { pct: number; tone: string; delay: number }) {
  const on = useArmed(delay); const r = 17, c = 2 * Math.PI * r;
  return (
    <div className="relative h-11 w-11 shrink-0">
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-line/60" />
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" strokeLinecap="round" stroke={tone}
          strokeDasharray={c} strokeDashoffset={on ? c * (1 - Math.max(0.02, pct)) : c} style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[10px] font-semibold tnum">{Math.round(pct * 100)}%</span>
    </div>
  );
}

function SegmentCard({ seg, x, share, spendShare, delay, L, onClick }: {
  seg: SegKey; x: Crm["rfm"][number]; share: number; spendShare: number; delay: number; L: L3; onClick: () => void;
}) {
  const M = SEGS[seg]; const I = M.icon;
  const n = useCountUp(x.n, delay);
  return (
    <button onClick={onClick}
      className="group relative text-left rounded-2xl border border-line/70 bg-surface p-4 flex flex-col transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-card hover:border-line active:translate-y-0 active:scale-[.99]">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold"><I size={14} className="text-muted transition-colors duration-300 group-hover:text-ink" />{M.th}</p>
          <p className="text-[11px] text-muted mt-0.5 leading-snug">{M.desc}</p>
        </div>
        <Ring pct={share} tone={M.tone} delay={delay} />
      </div>
      <p className="mt-3 leading-none"><span className="text-[30px] font-semibold tnum tracking-tight">{formatInt(Math.round(n))}</span><span className="ml-1.5 text-xs text-muted">{L("คน", "people", "人")}</span></p>
      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-line/60 text-[11px]">
        <div><p className="text-muted">{L("ยอดสะสม", "Spend", "累计")}</p><p className="font-medium tnum mt-0.5">฿{formatCompact(Number(x.spend))} <span className="text-muted font-normal">{Math.round(spendShare * 100)}%</span></p></div>
        <div><p className="text-muted">{L("เฉลี่ย/คน", "Avg/person", "人均")}</p><p className="font-medium tnum mt-0.5">฿{formatInt(Number(x.avg_spend))}</p></div>
        <div><p className="text-muted">{L("บิล/คน", "Bills/person", "人均单")}</p><p className="font-medium tnum mt-0.5">{Number(x.avg_bills).toFixed(1)}</p></div>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-ink/75 flex-1">{M.act}</p>
      <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium text-muted transition-colors duration-300 group-hover:text-ink">
        {L("ดูรายชื่อ", "View list", "查看名单")}<ArrowRight size={13} className="transition-transform duration-300 group-hover:translate-x-1" />
      </span>
    </button>
  );
}
